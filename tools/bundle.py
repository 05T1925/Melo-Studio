"""Build a portable source-only edition. Deliberately exclude projects, caches, tools from the host and Git metadata."""
from hashlib import sha256
from pathlib import Path
import json
import re
import subprocess
from tempfile import mkdtemp
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
meta = json.loads((root / 'package.json').read_text(encoding='utf8'))
catalog = json.loads((root / 'catalog.json').read_text(encoding='utf8'))
if not re.fullmatch(r'\d+\.\d+\.\d+',meta['version']):
    raise ValueError('Invalid version')
files = ['.gitignore','catalog.json','package.json','package-lock.json','studio.mjs','tools/test.mjs','tools/bundle.py',
         'examples/winter.mjs','examples/winter.json','examples/orbit.mjs','examples/orbit.json',
         'examples/seal.json','examples/seal.mjs','examples/mark.json',
         'lib/ink.mjs','lib/sketch.mjs','lib/registry.mjs','lib/scene.mjs','lib/preview.mjs','lib/media.mjs',
         'lib/timeline.mjs','lib/type-panel.mjs','lib/letter.mjs','examples/letter.json',
         'tools/director.test.mjs','tools/edition.test.mjs','tools/pin-sources.py','tools/sources.test.mjs',
         'lib/sources.mjs','lib/review.mjs','lib/particles.mjs','tools/particles.test.mjs',
         'lib/particle-panel.mjs','examples/nova.json','lib/lens.mjs','tools/lens.test.mjs',
         'lib/lens-panel.mjs','examples/halo.json','lib/field.mjs','tools/weather.test.mjs',
         'lib/weather.mjs','lib/weather-panel.mjs','examples/fjord.json',
         'lib/brush.mjs','tools/brush.test.mjs','lib/morph.mjs','lib/morph-panel.mjs',
         'examples/flight.json','tools/morph.test.mjs','lib/sound.mjs','tools/sound.test.mjs',
         'lib/sound-panel.mjs','lib/audio-check.mjs','lib/chimes.mjs','examples/chimes.json','tools/sync.test.mjs',
         'lib/cut.mjs','lib/reel.mjs','examples/voyage.json','tools/cut.test.mjs',
         'lib/composite.mjs','lib/cut-panel.mjs','lib/cut-check.mjs','tools/reel.test.mjs',
         'lib/inspector.mjs','lib/delivery.mjs','tools/delivery.test.mjs',
         'lib/suite.mjs','lib/screening.mjs','tools/pack_delivery.py','tools/screening.test.mjs',
         'lib/annotations.mjs','lib/notes.mjs','tools/annotations.test.mjs',
         'lib/annotation-panel.mjs','lib/evidence-view.mjs','lib/revision.mjs','tools/revision.test.mjs',
         'lib/rounds.mjs','lib/round-cli.mjs','tools/rounds.test.mjs',
         'lib/panel-review.mjs','lib/round-panel.mjs','tools/panel-review.test.mjs',
         'lib/takes.mjs','lib/take-cli.mjs','tools/takes.test.mjs',
         'lib/take-panel.mjs','lib/resubmit.mjs','tools/resubmit.test.mjs',
         'lib/aspects.mjs','lib/adapt.mjs','lib/aspect-cli.mjs','tools/aspects.test.mjs',
         'lib/aspect-panel.mjs','lib/aspect-render.mjs','tools/aspect-render.test.mjs',
         'lib/captions.mjs','lib/caption-cli.mjs','tools/captions.test.mjs','examples/captions.json',
         'lib/caption-panel.mjs','tools/caption-render.test.mjs']
for skill in catalog['skills']:
    if not re.fullmatch('melo-[a-z0-9-]+',skill['id']):
        raise ValueError('Invalid skill ID')
    files.append('skills/'+skill['id']+'/SKILL.md')
    for rel in skill.get('resources',[]):
        if not re.fullmatch(r'(?:assets|references|scripts)/[a-z0-9_-]+\.(?:json|mjs|svg|txt)',rel):
            raise ValueError('Illegal skill resource: '+rel)
        files.append('skills/'+skill['id']+'/'+rel)
if len(set(files)) != len(files):
    raise ValueError('Duplicate entry')
source = {}
for name in files:
    f = root/name
    if not f.is_file() or f.resolve() != f:
        raise ValueError('Invalid source: '+name)
    source[name] = f.read_bytes()
run = subprocess.run(['node',str(root/'studio.mjs'),'preview'],cwd=root,capture_output=True,text=True,check=True)
player = Path(json.loads(run.stdout)['file']).resolve()
if root/'outputs' not in player.parents or player.name != 'Melo-Studio.html':
    raise ValueError('Unexpected preview path')
source['Melo-Studio.html'] = player.read_bytes()
for name,content in source.items():
    if str(root).encode() in content or re.search(rb'/(?:Users|home)/[\w.~-]+/',content):
        raise ValueError('Machine-specific path in '+name)
source['SHA256SUMS'] = ''.join(f'{sha256(data).hexdigest()}  {name}\n' for name,data in sorted(source.items())).encode()
out = Path(mkdtemp(prefix='release-',dir=root/'outputs')) / ('Melo-Studio-'+meta['version']+'.zip')
with ZipFile(out,'x',compression=ZIP_DEFLATED,compresslevel=9) as z:
    for name,data in source.items():
        z.writestr('creative-skills/'+name,data)
with ZipFile(out) as z:
    if z.testzip() or len(z.namelist())!=len(source):
        raise ValueError('Incomplete archive')
print(json.dumps(dict(source=str(out),preview=str(player),entries=len(source),bytes=out.stat().st_size,sha256=sha256(out.read_bytes()).hexdigest())))
