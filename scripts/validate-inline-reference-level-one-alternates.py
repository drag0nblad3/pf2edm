"""Validate manually reviewed level-1 and level-2 non-description UUID occurrences.

The regular description-group ordinals are unchanged. This packet cannot activate
rules; it verifies literal presentation mutations, roll notes, and GM prose.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import zipfile

BASELINE = '660df8899f0f5df9f67a0eac8d0c7adc98e81e1b'
REVISION = '7d3884d3ef447afbb4434ec4d0802cceaa615ac7'
ARTIFACT = 16028063087
RAW_FILES = {
    'campaign-effects-001.jsonl': 'a436a2ec75a0b245a40ba01a008e58762a3e01967113af9b55b2ac219ddc6c4f',
    'equipment-003.jsonl': '994be3c19ddaa3a518f5232150a312fbdefc62de35b662128305d3f8f7597d20',
}
LEVEL_TWO_RAW_FILES = {
    'spells-001.jsonl': 'ad5380184b1b1b1df475dab17cad57fbd25dcb4e51a1fa94865e3f51868ac7b2',
}
DISPOSITIONS = {'descriptive-reference', 'corroborating-rule-reference',
                'mechanical-dependency', 'mechanical-constraint', 'unresolved-intent'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':')).encode()).hexdigest()


def raw_lookup(root, source_level=1):
    records = {}
    for name, expected in (RAW_FILES if source_level == 1 else LEVEL_TWO_RAW_FILES).items():
        raw = (Path(root) / name).read_bytes()
        require(hashlib.sha256(raw).hexdigest() == expected, 'Raw archive hash mismatch: ' + name)
        records[name] = {row['id']: row for row in map(json.loads, raw.splitlines())}
    return lambda source: records[source['sourceFile']][source['id']]['system']['description']['gm']


def evidence(source, edge, lookup):
    path = edge['path']
    anchor = '@UUID[' + edge['reference'] + ']'
    require(type(path[-1]) is int and path[-1] >= 0, 'Invalid offset')
    if path[:-1] == ['system', 'description', 'gm']:
        text = lookup(source)
        value = ['gm', text]
    else:
        require(path[:2] == ['system', 'rules'] and type(path[2]) is int, 'Unexpected source path')
        ops = [o for o in source['operations'] if o.get('evidence') == f'system.rules.{path[2]}'
               and o.get('input', {}).get('fields', {}).get('key') in ('ItemAlteration', 'Note')]
        require(len(ops) == 1, 'Missing or ambiguous rule operation')
        fields = ops[0]['input']['fields']
        reviews = [r for r in source['structuredRuleReview'] if r['index'] == path[2]]
        require(len(reviews) == 1, 'Missing rule review')
        review = reviews[0]
        supp = review['supplement']
        require(supp['coverage'] == 'presentation-source-declaration', 'Not presentation-only')
        if fields['key'] == 'ItemAlteration':
            require(len(path) == 7 and path[3] == 'value' and type(path[4]) is int and path[5] == 'text', 'Unexpected alteration path')
            require(fields['property'] == 'description' and fields['mode'] in ('add', 'override') and supp['family'] == 'item-description-alteration', 'Not description mutation')
            text = fields['value'][path[4]]['text']
        else:
            require(len(path) == 5 and path[3] == 'text' and supp['family'] == 'roll-note-presentation', 'Not roll note')
            require(supp['steps'][0]['input']['policy'] == 'display-source-note-only', 'Not display-only note')
            text = fields['text']
            require(any(anchor in p['raw'] for p in source['prose']), 'Missing corresponding description reference')
        value = [fields, review['sourceFingerprint'], supp]
    require(text[path[-1]:].startswith(anchor), 'UUID anchor mismatch: ' + source['id'])
    return value


def collect(artifact, lookup, source_level=1):
    require(source_level in (1, 2), 'Unsupported source level')
    expected_count = {1: 65, 2: 17}[source_level]
    with zipfile.ZipFile(artifact) as z:
        def lines(name):
            with z.open(name) as f:
                for line in f:
                    if line.strip():
                        yield json.loads(line)
        edges = collections.defaultdict(list)
        targets = set()
        for e in lines('canonical-references.jsonl'):
            owner = e.get('owner', {})
            if (e.get('kind'), e.get('stage'), owner.get('stage'), owner.get('code')) != ('inline-uuid', 'canonical-identity-bound', 'semantic-review', 'inline-reference-intent'):
                continue
            if e['path'][:-1] == ['system', 'description', 'value']:
                continue
            edges[e['sourceId']].append(e)
            targets.add(e['targetId'])
        fps = {}
        rows = []
        for s in lines('content.jsonl'):
            if s['id'] in targets:
                fps[s['id']] = s['sourceFingerprint']
            level = s.get('priorityLevel')
            if level is None:
                level = s.get('level')
            if level != source_level:
                continue
            for e in edges.get(s['id'], []):
                oid = digest([s['id'], s['sourceFingerprint'], e['path'], e['reference'], e['targetId'], e['targetFingerprint']])
                rows.append((oid, e, evidence(s, e, lookup)))
    require(len(rows) == expected_count and len({r[0] for r in rows}) == expected_count, 'Alternate path census mismatch')
    require(all(fps.get(e['targetId']) == e['targetFingerprint'] for _, e, _ in rows), 'Target fingerprint mismatch')
    return rows


def validate(rows, packet):
    require((packet['schemaVersion'], packet['baselineCommit'], packet['archiveRevision'], packet['artifactId']) == (1, BASELINE, REVISION, ARTIFACT), 'Wrong baseline')
    require(packet['selection'] == {'occurrences': len(rows), 'manifestSha256': digest([[oid, digest(ev)] for oid, _, ev in rows])}, 'Selection or evidence changed')
    seen = set()
    counts = collections.Counter()
    for indices, disposition, family, rationale in packet['decisions']:
        require(disposition in DISPOSITIONS and family.strip() and rationale.strip(), 'Invalid decision')
        for i in indices:
            require(type(i) is int and 0 <= i < len(rows) and i not in seen, 'Invalid or duplicate occurrence index')
            seen.add(i)
            counts[disposition] += 1
    require(seen == set(range(len(rows))), 'Missing decisions')
    return dict(counts)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('artifact')
    p.add_argument('packet')
    p.add_argument('--source-root', default='data/pf2e-source')
    p.add_argument('--level', type=int, choices=(1, 2), default=1)
    args = p.parse_args()
    print(json.dumps(validate(collect(args.artifact, raw_lookup(args.source_root, args.level), args.level), json.loads(Path(args.packet).read_text())), sort_keys=True))
