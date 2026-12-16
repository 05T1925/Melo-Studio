"""Explicit maintainer action. Query public GitHub file metadata only, never run or download upstream code."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
pin = root / 'skills/melo-director/references/upstreams.json'
parser = argparse.ArgumentParser(description='Read pinned objects, or propose new revisions under outputs/. Requires an authenticated gh CLI.')
modes = parser.add_mutually_exclusive_group()
modes.add_argument('--propose', action='store_true', help='Resolve source selectors again; never replace the accepted lock')
modes.add_argument('--accept-new', nargs=2, metavar=('PROPOSAL','SHA256'), help='Verify and add only reviewed new paths; retain all previous locks')
args = parser.parse_args()
rows = json.loads((root/'catalog.json').read_text(encoding='utf8'))['picks']
before = pin.read_bytes()
old = {} if args.propose else json.loads(before)['entries']
added = set()
if args.accept_new:
    source, expected = args.accept_new
    raw = Path(source).read_bytes()
    if hashlib.sha256(raw).hexdigest() != expected or pin.resolve()!=pin:
        raise ValueError('Review the exact proposal and lock path first')
    proposed = json.loads(raw)
    keys = {p['repo']+'/'+p['file'] for p in rows}
    if proposed.get('schema')!=1 or set(proposed['entries'])!=keys or not set(old)<keys:
        raise ValueError('Expected new paths only, with complete catalog coverage')
    added = keys-set(old)
    for p in rows:
        key = p['repo']+'/'+p['file']
        if key not in added:
            continue
        entry = proposed['entries'][key]
        if not re.fullmatch('[0-9a-f]{40}',entry['commit']) or p['mode'] not in ('method','spec','restricted'):
            raise ValueError('Only immutable reference-only additions are supported')
        old[key] = entry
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
    info['sha256']=hashlib.sha256(f.read_bytes()).hexdigest()
if added:
    with tempfile.NamedTemporaryFile('w',dir=pin.parent,delete=False,encoding='utf8') as draft:
        json.dump({'schema':1,'entries':items},draft,indent=2,ensure_ascii=False); draft.write('\n')
    if pin.read_bytes()!=before:
        raise RuntimeError('Original lock changed during verification')
    os.chmod(draft.name, pin.stat().st_mode & 0o777)
    os.replace(draft.name,pin)
    info['added']=len(added)
print(json.dumps(info))
