#!/usr/bin/env python3
"""Validate manually reviewed literal Note references outside description ordinals.

This narrow adapter does not infer intent or modify the original group inventory.
It only accepts presentation Notes that exactly repeat a reviewed description.
Run separately from the description-packet validator.
"""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

BASELINE = ('660df8899f0f5df9f67a0eac8d0c7adc98e81e1b',
            '7d3884d3ef447afbb4434ec4d0802cceaa615ac7', 16028063087)


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True,
                                     separators=(',', ':')).encode()).hexdigest()


def rows(z, name):
    with z.open(name) as stream:
        for line in stream:
            if line.strip():
                yield json.loads(line)


def pending(edge):
    return (edge.get('kind') == 'inline-uuid' and
            edge.get('stage') == 'canonical-identity-bound' and
            edge.get('owner', {}).get('stage') == 'semantic-review' and
            edge.get('owner', {}).get('code') == 'inline-reference-intent')


def validate(artifact, packets, expanded=None):
    decisions = []
    for path in packets:
        packet = json.loads(path.read_text())
        require(packet.get('schemaVersion') == 1 and
                tuple(packet.get(k) for k in ('baselineCommit', 'archiveRevision', 'artifactId')) == BASELINE,
                'wrong baseline')
        require(bool(packet['decisions']), 'empty note packet')
        decisions.extend((path.parent, row) for row in packet['decisions'])
    wanted = {d['sourceId'] for _, d in decisions} | {d['targetId'] for _, d in decisions}
    sources = {d['sourceId'] for _, d in decisions}
    docs, edges = {}, {}
    with zipfile.ZipFile(artifact) as z:
        for row in rows(z, 'content.jsonl'):
            if row['id'] in wanted:
                require(row['id'] not in docs, 'duplicate document')
                docs[row['id']] = row
        require(docs.keys() == wanted, 'missing document')
        for edge in rows(z, 'canonical-references.jsonl'):
            if edge['sourceId'] in sources and pending(edge):
                oid = digest([edge['sourceId'], docs[edge['sourceId']]['sourceFingerprint'],
                              edge['path'], edge['reference'], edge['targetId'], edge['targetFingerprint']])
                require(oid not in edges, 'duplicate occurrence')
                edges[oid] = edge
    seen, result = set(), []
    for directory, d in decisions:
        oid = d['occurrenceId']
        require(oid not in seen and oid in edges, 'duplicate or missing note occurrence')
        seen.add(oid)
        e, s = edges[oid], docs[d['sourceId']]
        require(all(e[k] == d[k] for k in ('sourceId', 'path', 'reference', 'targetId', 'targetFingerprint')),
                'stale note edge')
        require(s['sourceFingerprint'] == d['sourceFingerprint'] and s['name'] == d['name'] and
                docs[d['targetId']]['sourceFingerprint'] == d['targetFingerprint'], 'stale fingerprint')
        level = s.get('priorityLevel') if s.get('priorityLevel') is not None else s.get('level')
        require(level == d['sourceLevel'], 'wrong source level')
        p = e['path']
        require(len(p) == 5 and p[:2] == ['system', 'rules'] and type(p[2]) is int and
                p[3] == 'text' and type(p[4]) is int, 'unsupported note path')
        ops = [o['input']['fields'] for o in s['operations'] if o['primitive'] == 'composition.prose-review'
               and o.get('evidence') == f'system.rules.{p[2]}' and o['input'].get('family') == 'Note']
        require(len(ops) == 1 and ops[0]['key'] == 'Note' and ops[0]['text'] == d['raw'], 'note text mismatch')
        rules = [r for r in s['structuredRuleReview'] if r['index'] == p[2] and r['key'] == 'Note']
        require(len(rules) == 1 and any(step['input'].get('policy') == 'display-source-note-only'
                    and step['input'].get('textSource') == d['raw']
                    for step in (rules[0].get('supplement') or {}).get('steps', [])), 'not a presentation Note')
        anchor = '@UUID[' + e['reference'] + ']'
        require(d['anchorSpan'] == [p[4], p[4] + len(anchor)] and d['raw'][p[4]:].startswith(anchor), 'bad note anchor')
        paired = d['pairedDescriptionOccurrenceId']
        require(paired in edges and paired != oid, 'missing paired description')
        other = edges[paired]
        require(other['path'][:-1] == ['system', 'description', 'value'] and
                all(other[k] == e[k] for k in ('sourceId', 'reference', 'targetId', 'targetFingerprint')), 'different paired edge')
        clauses = [c for c in s['prose'] if c['start'] <= other['path'][-1] < c['end']]
        require(len(clauses) == 1 and clauses[0]['raw'] == '<p>' + d['raw'] + '</p>' and
                clauses[0]['raw'][other['path'][-1] - clauses[0]['start']:].startswith(anchor), 'description differs from note')
        paired_file = Path(d['pairedDescriptionBatch'])
        require(paired_file.name == str(paired_file), 'invalid paired filename')
        batch = json.loads((directory / paired_file).read_text())
        require(tuple(batch.get(k) for k in ('baselineCommit', 'archiveRevision', 'artifactId')) == BASELINE, 'paired batch baseline mismatch')
        ix = d['pairedDescriptionGroupOrdinal']
        selection = batch['selection']
        require(any(a <= ix < b for a, b in selection.get('ranges', [[selection.get('start'), selection.get('endExclusive')]])), 'paired ordinal missing')
        require(any((ids == 'all-selected' or ix in ids) and disposition == 'mechanical-dependency'
                    for ids, disposition, _, _ in batch['decisions']), 'paired description dependency missing')
        if expanded is not None:
            require(paired in expanded and expanded[paired]['groupOrdinal'] == ix and
                    expanded[paired]['disposition'] == 'mechanical-dependency' and oid not in expanded, 'expanded pair mismatch')
        require(d['disposition'] == 'corroborating-rule-reference' and bool(d['family'].strip()) and bool(d['rationale'].strip()), 'bad manual disposition')
        result.append(d)
    return {'validatedOutsideDescriptionOccurrences': len(result), 'occurrenceIds': sorted(seen),
            'activationOrCompletionPromotion': 0, 'pairedExpansionChecked': expanded is not None}


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('artifact', type=Path)
    ap.add_argument('packets', nargs='+', type=Path)
    ap.add_argument('--expanded-description-decisions', type=Path)
    args = ap.parse_args()
    expanded = None
    if args.expanded_description_decisions:
        expanded = {}
        with args.expanded_description_decisions.open() as stream:
            for line in stream:
                row = json.loads(line)
                require(row['id'] not in expanded, 'duplicate expanded row')
                expanded[row['id']] = row
    print(json.dumps(validate(args.artifact, args.packets, expanded), indent=2))
