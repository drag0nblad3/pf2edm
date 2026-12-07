"""Fail-closed tests for compact manual inline-reference review packets."""
import copy
import importlib.util
import pathlib
import unittest

path = pathlib.Path(__file__).with_name('validate-inline-reference-semantic.py')
spec = importlib.util.spec_from_file_location('inline_review', path)
review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)


class InlineReviewTest(unittest.TestCase):
    def setUp(self):
        self.ref = 'Compendium.pf2e.conditionitems.Item.Prone'
        self.edge = {'sourceId': 'source:one', 'targetId': 'target:one',
                     'targetFingerprint': 'b'*64, 'path': ['system', 'description', 'value', 3],
                     'reference': self.ref}
        self.member = {**self.edge, 'id': review.occurrence_id(self.edge, 'a'*64),
                       'sourceFingerprint': 'a'*64, 'sourceDefinition': 'definition:one', 'low': True}
        self.group = {'raw': '<p>@UUID[' + self.ref + ']</p>', 'rel': 3,
                      'members': [self.member], 'low': 1}
        self.ordered = [('context', self.group)]
        self.targets = {'target:one': 'b'*64}
        self.batch = {'schemaVersion': 1, 'baselineCommit': review.BASELINE,
                      'archiveRevision': review.REVISION, 'artifactId': 16028063087,
                      'selection': {'start': 0, 'endExclusive': 1, 'occurrences': 1,
                                    'lowOccurrences': 1, 'definitions': 1,
                                    'groupManifestSha256': review.digest([
                                        ['context', review.digest([self.member['id']]), 1, 1]])},
                      'decisions': [[[0], 'mechanical-dependency', 'condition.apply',
                                     'Apply prone on failed check.']]}

    def expand(self, batch=None, targets=None, seen=None):
        return review.expand_batch(self.batch if batch is None else batch, self.ordered,
                                   self.targets if targets is None else targets,
                                   set() if seen is None else seen)

    def test_exact_expansion(self):
        row, = self.expand()
        self.assertEqual(row['id'], self.member['id'])
        self.assertEqual(row['sourceFingerprint'], 'a'*64)
        self.assertEqual(row['targetFingerprint'], 'b'*64)
        self.assertEqual(row['disposition'], 'mechanical-dependency')

    def test_stale_source_membership(self):
        self.member['id'] = review.occurrence_id(self.edge, 'c'*64)
        with self.assertRaisesRegex(ValueError, 'stale context or occurrence membership'):
            self.expand()

    def test_stale_target(self):
        with self.assertRaisesRegex(ValueError, 'stale target'):
            self.expand(targets={'target:one': 'c'*64})

    def test_duplicate_occurrence_across_batches(self):
        seen = set()
        self.expand(seen=seen)
        with self.assertRaisesRegex(ValueError, 'duplicate reviewed occurrence'):
            self.expand(seen=seen)

    def test_invalid_decisions(self):
        for mutate, message in [
            (lambda b: b['decisions'][0].__setitem__(1, 'active'), 'invalid disposition'),
            (lambda b: b['decisions'][0].__setitem__(3, ' '), 'missing reasoning'),
            (lambda b: b['decisions'][0].__setitem__(0, [0, 0]), 'duplicate ordinal'),
            (lambda b: b['decisions'][0].__setitem__(0, [1]), 'unknown or duplicate ordinal'),
            (lambda b: b.__setitem__('decisions', []), 'missing group decisions'),
            (lambda b: b.__setitem__('archiveRevision', 'stale'), 'stale or unsupported baseline'),
        ]:
            batch = copy.deepcopy(self.batch)
            mutate(batch)
            with self.subTest(message=message), self.assertRaisesRegex(ValueError, message):
                self.expand(batch=batch)

    def test_disjoint_ranges_and_all_selected(self):
        other = {**self.member, 'sourceId': 'source:two', 'sourceDefinition': 'definition:two'}
        other['id'] = review.occurrence_id(other, other['sourceFingerprint'])
        group_two = {**self.group, 'members': [other]}
        self.ordered.extend([('not-selected', self.group), ('context-two', group_two)])
        batch = copy.deepcopy(self.batch)
        batch['selection'] = {'ranges': [[0, 1], [2, 3]], 'occurrences': 2,
                              'lowOccurrences': 2, 'definitions': 2,
                              'groupManifestSha256': review.digest([
                                  ['context', review.digest([self.member['id']]), 1, 1],
                                  ['context-two', review.digest([other['id']]), 1, 1]])}
        batch['decisions'][0][0] = 'all-selected'
        self.assertEqual([r['groupOrdinal'] for r in self.expand(batch=batch)], [0, 2])
        batch['decisions'][0][0] = [0, 1]
        with self.assertRaisesRegex(ValueError, 'unknown or duplicate ordinal'):
            self.expand(batch=batch)

    def test_bad_ranges_rejected(self):
        self.ordered.extend([('extra', self.group), ('another', self.group)])
        for ranges in [[], [[0, 2], [1, 3]], [[2, 3], [0, 1]], [[-1, 1]], [[1, 4]], [[1, 1]]]:
            batch = copy.deepcopy(self.batch)
            del batch['selection']['start'], batch['selection']['endExclusive']
            batch['selection']['ranges'] = ranges
            with self.subTest(ranges=ranges), self.assertRaisesRegex(ValueError, 'group range|group selection'):
                self.expand(batch=batch)
        batch = copy.deepcopy(self.batch)
        batch['selection']['ranges'] = [[0, 1]]
        with self.assertRaisesRegex(ValueError, 'mixed selection forms'):
            self.expand(batch=batch)

    def test_nonexact_anchor(self):
        self.group['raw'] = '<p>example only</p>'
        with self.assertRaisesRegex(ValueError, 'non-exact evidence anchor'):
            self.expand()


if __name__ == '__main__':
    unittest.main()
