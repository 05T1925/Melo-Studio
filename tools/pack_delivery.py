"""Archive exactly the verified files reported by the local screening command."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED, ZipInfo
from hashlib import sha256
import json
import sys


def load(path, expected):
    if path.resolve() != path or not path.is_file():
        raise ValueError('Only regular, explicitly selected files can be packed')
    data = path.read_bytes()
    if sha256(data).hexdigest() != expected:
        raise ValueError('File changed after verification: ' + path.name)
    return data


def package(options):
    out = Path(options['out'])
    if not out.is_dir() or out.resolve() != out:
        raise ValueError('Invalid output directory')
    index = load(out / 'index.json', options['digest'])
    meta = json.loads(index)
    if len(meta['versions']) != len(options['dirs']) or not 1 <= len(options['dirs']) <= 4:
        raise ValueError('Unexpected version count')
    allowed = {'film.mp4', 'poster.png', 'poster.svg', 'mix.wav', 'receipt.json', 'frames.json',
               'report.json', 'recipe.json', 'proof.png'}
    target = out / 'Melo-Delivery.zip'
    hashes = {}
    with ZipFile(target, 'x') as archive:
        def put(name, data):
            if name in hashes:
                raise ValueError('Duplicate package item')
            item = ZipInfo('Melo-Delivery/' + name)
            item.compress_type = ZIP_STORED if name.endswith(('.mp4', '.png')) else ZIP_DEFLATED
            item.external_attr = 0o100644 << 16
            archive.writestr(item, data)
            hashes[name] = sha256(data).hexdigest()
        put('index.json', index)
        put('screen.html', load(out / 'screen.html', meta['page']))
        if meta['format'] in ('melo-set/2', 'melo-set/3'):
            put('notes.json', load(out / 'notes.json', meta['notes']))
            put('revision.json', load(out / 'revision.json', meta['revision']))
        if meta['format'] == 'melo-set/3':
            put('rounds.json', load(out / 'rounds.json', meta['ledger']))
            put('progress.json', load(out / 'progress.json', meta['progress']))
        for i, entry in enumerate(meta['versions']):
            directory = Path(options['dirs'][i])
            prefix = f'v{i + 1}/'
            if entry['folder'] + '/' != prefix:
                raise ValueError('Unexpected path')
            raw = load(directory / 'manifest.json', entry['digest'])
            manifest = json.loads(raw)
            if manifest['passed'] is not True:
                raise ValueError('Inspection not passed')
            put(prefix + 'manifest.json', raw)
            for row in manifest['files']:
                if row['file'] not in allowed:
                    raise ValueError('Unknown delivery role')
                put(prefix + row['file'], load(directory / row['file'], row['sha256']))
    with ZipFile(target) as archive:
        if len(archive.namelist()) != len(hashes):
            raise ValueError('Item count changed')
        for name, expected in hashes.items():
            if sha256(archive.read('Melo-Delivery/' + name)).hexdigest() != expected:
                raise ValueError('Archive verification failed')
    return dict(file=str(target), entries=len(hashes), sha256=sha256(target.read_bytes()).hexdigest())


if __name__ == '__main__':
    print(json.dumps(package(json.load(sys.stdin))))
