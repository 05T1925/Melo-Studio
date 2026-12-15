"""Explicit maintainer action. Query public GitHub file metadata only, never run or download upstream code."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
pin = root / 'skills/melo-director/references/upstreams.json'
parser = argparse.ArgumentParser(description='Read pinned objects, or propose new revisions under outputs/. Requires an authenticated gh CLI.')
parser.add_argument('--propose', action='store_true', help='Resolve source selectors again; never replace the accepted lock')
args = parser.parse_args()
rows = json.loads((root/'catalog.json').read_text(encoding='utf8'))['picks']
old = {} if args.propose else json.loads(pin.read_text(encoding='utf8'))['entries']
gh = os.environ.get('GH_BIN', 'gh')
items, problems = {}, []
for start in range(0,len(rows),16):
    group = rows[start:start+16]
    queries = []
    for idx,row in enumerate(group):
        repo, path = row['repo'],row['file']
        key = repo+'/'+path
        ref = row.get('ref','HEAD') if args.propose else old[key]['commit']
        if not re.fullmatch(r'[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+',repo) or not re.fullmatch(r'[a-zA-Z0-9._/-]+',path) or '..' in path or not re.fullmatch(r'[a-zA-Z0-9._-]+',ref):
            raise ValueError(key)
        owner,name = map(json.dumps,repo.split('/'))
        queries.append('q%d:repository(owner:%s,name:%s){nameWithOwner isArchived licenseInfo{spdxId} rev:object(expression:%s){oid __typename ... on Tag{target{oid}}} file:object(expression:%s){oid __typename}}' % (idx,owner,name,json.dumps(ref),json.dumps(ref+':'+path)))
    response = json.loads(subprocess.check_output([gh,'api','graphql','-f','query=query{'+' '.join(queries)+'}'],text=True,timeout=60))
    if response.get('errors'):
        raise RuntimeError('Query incomplete; no lock written')
    for idx,row in enumerate(group):
        key = row['repo']+'/'+row['file']
        result = response['data']['q%d'%idx]
        if key in items or not result or not result.get('rev') or (result.get('file') or {}).get('__typename')!='Blob' or result['nameWithOwner'].lower()!=row['repo'].lower():
            problems.append(key);continue
        rev=result['rev']
        item={'commit':rev.get('target',rev)['oid'],'blob':result['file']['oid'],
              'licenseHint':(result.get('licenseInfo') or {}).get('spdxId') or 'UNKNOWN','archived':result['isArchived']}
        items[key]=item
        if item!=old.get(key) and not args.propose:problems.append(key)
if not args.propose: problems.extend(set(old)-set(items))
if problems:raise ValueError('Missing or changed upstream metadata: '+', '.join(problems))
info={'entries':len(items),'repos':len(set(row['repo'] for row in rows))}
if args.propose:
    out=root/'outputs'
    if out.is_symlink():raise ValueError('Invalid output directory')
    if not out.exists():out.mkdir()
    if not out.is_dir():raise ValueError('Expected an output directory')
    f=Path(tempfile.mkdtemp(prefix='source-proposal-',dir=out))/'upstreams.json'
    with f.open('x',encoding='utf8') as fh:json.dump({'schema':1,'entries':items},fh,indent=2,ensure_ascii=False);fh.write('\n')
    info['proposal']=str(f)
print(json.dumps(info))
