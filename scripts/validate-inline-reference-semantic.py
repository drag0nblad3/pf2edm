#!/usr/bin/env python3
"""Expand manually reviewed exact-context batches; never infer dispositions."""
import argparse
import collections
import hashlib
import json
import pathlib
import zipfile

DISPOSITIONS = {'descriptive-reference', 'corroborating-rule-reference',
                'mechanical-dependency', 'mechanical-constraint', 'unresolved-intent'}
BASELINE = '660df8899f0f5df9f67a0eac8d0c7adc98e81e1b'
REVISION = '7d3884d3ef447afbb4434ec4d0802cceaa615ac7'
PATH = ['system', 'description', 'value']


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':'))


def digest(value):
    return hashlib.sha256(canonical(value).encode()).hexdigest()


def require(test, message):
    if not test:
        raise ValueError(message)


def jsonlines(archive, name):
    with archive.open(name) as stream:
        for line in stream:
            if line.strip():
                yield json.loads(line)


def pending(e):
    return (e.get('kind') == 'inline-uuid' and e.get('stage') == 'canonical-identity-bound'
            and e.get('owner', {}).get('stage') == 'semantic-review'
            and e.get('owner', {}).get('code') == 'inline-reference-intent')


def occurrence_id(e, source_fingerprint):
    # Same array/string hash contract as primitive-inline-reference-handoff.mjs.
    return digest([e['sourceId'], source_fingerprint, e['path'], e['reference'],
                   e['targetId'], e['targetFingerprint']])


def low_priority(source):
    level = source.get('priorityLevel')
    if level is None:
        level = source.get('level')
    return type(level) is int and level <= (3 if source['type'] == 'spell' and not source['parentId'] else 6)


def collect(archive):
    edges = collections.defaultdict(list)
    targets, definitions = set(), set()
    for e in jsonlines(archive, 'canonical-references.jsonl'):
        if pending(e):
            edges[e['sourceId']].append(e)
            targets.add(e['targetId'])
            definitions.add(e['sourceDefinition'])
    total = sum(map(len, edges.values()))
    require((total, len(definitions)) == (79739, 26264), 'wrong baseline worklist census')
    groups = {}
    target_fingerprints, seen_sources, ids = {}, set(), set()
    low_total = 0
    for s in jsonlines(archive, 'content.jsonl'):
        sid = s['id']
        if sid in targets:
            require(sid not in target_fingerprints, 'duplicate target ' + sid)
            target_fingerprints[sid] = s['sourceFingerprint']
        if sid not in edges:
            continue
        require(sid not in seen_sources, 'duplicate source ' + sid)
        seen_sources.add(sid)
        fingerprint = s['sourceFingerprint']
        require(bool(fingerprint) and bool(s['sourceFile']), 'missing source evidence ' + sid)
        low = low_priority(s)
        prose = s['prose']
        context = digest([s['name'], s['type'], s['level'], s['operations'],
                          s['structuredRuleReview'], [[p.get('start'), p.get('end'),
                              p.get('raw'), p.get('scope'), p.get('steps'), p.get('status')]
                              for p in prose]])
        for e in edges[sid]:
            oid = occurrence_id(e, fingerprint)
            require(oid not in ids, 'duplicate occurrence ' + oid)
            ids.add(oid)
            low_total += low
            path = e['path']
            # Only this exact description path is supported by this evidence adapter.
            if path[:-1] != PATH or type(path[-1]) is not int:
                continue
            pos = path[-1]
            found = [p for p in prose if p.get('start', -1) <= pos < p.get('end', -1)]
            if len(found) != 1:
                continue
            p = found[0]
            raw, rel = p['raw'], pos - p['start']
            # Keep the original deterministic candidate inventory; selected groups
            # must additionally pass an exact anchor check before expansion.
            if e['reference'] not in raw[max(0, rel-10):rel+len(e['reference'])+20]:
                continue
            key = digest([raw, rel, e['reference'], e['targetId'], e['targetFingerprint'],
                          p.get('scope') and canonical(p['scope']), s['name'], s['type'], context])
            group = groups.setdefault(key, {'raw': raw, 'rel': rel, 'members': [], 'low': 0})
            group['members'].append({'id': oid, 'sourceId': sid, 'sourceDefinition': e['sourceDefinition'],
                'sourceFingerprint': fingerprint, 'sourceFile': s['sourceFile'], 'name': s['name'],
                'type': s['type'], 'path': path, 'reference': e['reference'], 'targetId': e['targetId'],
                'targetFingerprint': e['targetFingerprint'], 'targetDefinition': e['targetDefinition'],
                'low': low, 'scope': p.get('scope'), 'evidenceSpan': [p['start'], p['end']],
                'anchorSpan': [pos, pos + len('@UUID[' + e['reference'] + ']')]})
            group['low'] += low
    require(seen_sources == set(edges), 'missing source documents')
    require(len(ids) == total, 'incomplete occurrence inventory')
    # Stable ties intentionally follow the exact artifact's document/edge order;
    # the selected manifest digest rejects any order or membership change.
    ordered = sorted(groups.items(), key=lambda pair: (-pair[1]['low'], -len(pair[1]['members'])))
    return ordered, target_fingerprints, total, low_total, len(definitions)


def expand_batch(batch, ordered, target_fingerprints, already_seen):
    require(batch.get('schemaVersion') == 1 and batch.get('baselineCommit') == BASELINE
            and batch.get('archiveRevision') == REVISION and batch.get('artifactId') == 16028063087,
            'stale or unsupported baseline')
    sel = batch['selection']
    # Disjoint, explicitly reviewed ordinal ranges permit source-intent families
    # to be committed without auto-classifying intervening contexts.
    ranges = sel.get('ranges')
    if ranges is None:
        ranges = [[sel['start'], sel['endExclusive']]]
    else:
        require('start' not in sel and 'endExclusive' not in sel, 'mixed selection forms')
    require(isinstance(ranges, list) and bool(ranges), 'empty group selection')
    indices = []
    previous_end = 0
    for pair in ranges:
        require(isinstance(pair, list) and len(pair) == 2, 'invalid group range')
        start, end = pair
        require(type(start) is int and type(end) is int and previous_end <= start < end <= len(ordered), 'invalid or overlapping group range')
        indices.extend(range(start, end))
        previous_end = end
    selected = [ordered[i] for i in indices]
    selected_indices = set(indices)
    manifest = [[key, digest(sorted(m['id'] for m in g['members'])), len(g['members']), g['low']]
                for key, g in selected]
    require(digest(manifest) == sel['groupManifestSha256'], 'stale context or occurrence membership')
    count = sum(len(g['members']) for _, g in selected)
    defs = {m['sourceDefinition'] for _, g in selected for m in g['members']}
    require((count, sum(g['low'] for _, g in selected), len(defs)) ==
            (sel['occurrences'], sel['lowOccurrences'], sel['definitions']), 'stale batch census')
    decisions = {}
    for ordinals, disposition, family, rationale in batch['decisions']:
        require(disposition in DISPOSITIONS, 'invalid disposition')
        require(isinstance(family, str) and family.strip() and isinstance(rationale, str) and rationale.strip(), 'missing reasoning or family')
        if ordinals == 'all-selected':
            ordinals = indices
        require(isinstance(ordinals, list) and bool(ordinals), 'empty ordinal set')
        for i in ordinals:
            require(type(i) is int and i in selected_indices and i not in decisions, 'unknown or duplicate ordinal')
            decisions[i] = (disposition, family, rationale)
    require(set(decisions) == selected_indices, 'missing group decisions')
    result = []
    for i, (key, g) in zip(indices, selected):
        disposition, family, rationale = decisions[i]
        for m in g['members']:
            require(m['id'] not in already_seen, 'duplicate reviewed occurrence ' + m['id'])
            require(target_fingerprints.get(m['targetId']) == m['targetFingerprint'], 'stale target ' + m['targetId'])
            require(g['raw'][g['rel']:].startswith('@UUID[' + m['reference'] + ']'), 'non-exact evidence anchor ' + m['id'])
            already_seen.add(m['id'])
            result.append({**m, 'disposition': disposition, 'family': family, 'rationale': rationale,
                           'contextHash': key, 'groupOrdinal': i})
    return result


def summarize(rows, total, low_total, definitions):
    reviewed = len(rows)
    low_reviewed = sum(r['low'] for r in rows)
    by_disposition = collections.Counter(r['disposition'] for r in rows)
    low_by_disposition = collections.Counter(r['disposition'] for r in rows if r['low'])
    backlog = collections.Counter(r['family'] for r in rows if r['disposition'] in
                                  {'mechanical-dependency', 'mechanical-constraint', 'unresolved-intent'})
    return {'baselineOccurrences': total, 'baselineDefinitions': definitions,
            'baselineLowOccurrences': low_total, 'reviewedOccurrences': reviewed,
            'reviewedDefinitions': len({r['sourceDefinition'] for r in rows}),
            'reviewedLowOccurrences': low_reviewed, 'unreviewedOccurrences': total-reviewed,
            'unreviewedLowOccurrences': low_total-low_reviewed,
            'classifiedWithoutUnresolvedIntent': reviewed-by_disposition['unresolved-intent'],
            'dispositions': dict(by_disposition), 'lowDispositions': dict(low_by_disposition),
            'mechanicalAndUnresolvedBacklogByFamily': dict(backlog),
            'activationOrCompletionPromotion': 0}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('artifact', type=pathlib.Path)
    parser.add_argument('batches', type=pathlib.Path, nargs='+')
    parser.add_argument('--out', type=pathlib.Path, required=True)
    args = parser.parse_args()
    with zipfile.ZipFile(args.artifact) as archive:
        ordered, targets, total, low, defs = collect(archive)
    seen, rows = set(), []
    for file in args.batches:
        rows.extend(expand_batch(json.loads(file.read_text()), ordered, targets, seen))
    summary = summarize(rows, total, low, defs)
    args.out.mkdir(parents=True, exist_ok=False)
    with (args.out / 'decisions.jsonl').open('w') as out:
        for row in sorted(rows, key=lambda r: r['id']):
            out.write(canonical(row) + '\n')
    (args.out / 'summary.json').write_text(json.dumps(summary, indent=2, sort_keys=True) + '\n')
    print(json.dumps(summary, indent=2, sort_keys=True))


if __name__ == '__main__':
    main()
