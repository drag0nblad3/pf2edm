import fs from 'node:fs';
import {auditGrantReferences} from './foundry-source-references.mjs';

// Explicit inputs: the source snapshot and reviewed pack collection mapping.
// Output is a diagnostic inventory, never a runtime grant definition.
const [snapshotFile, mappingFile, outputFile] = process.argv.slice(2);
if (!snapshotFile || !mappingFile || !outputFile || process.argv.length !== 5)
  throw Error('Usage: node scripts/audit-foundry-rule-references.mjs <snapshot.json> <pack-collections.json> <report.json>');
const snapshot = JSON.parse(fs.readFileSync(snapshotFile,'utf8'));
const mapping = JSON.parse(fs.readFileSync(mappingFile,'utf8'));
if (snapshot.schemaVersion !== 1 || snapshot.upstream !== 'foundryvtt/pf2e' ||
    !Array.isArray(snapshot.packs) || !Array.isArray(snapshot.records))
  throw Error('Unsupported source snapshot');
if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping))
  throw Error('Expected a pack collection mapping object');
const audit = auditGrantReferences(snapshot,mapping);
const report = {schemaVersion:1,upstream:snapshot.upstream,expectedRevision:snapshot.expectedRevision,
  packs:snapshot.packs,packCollections:mapping,...audit};
fs.writeFileSync(outputFile,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({counts:report.counts,reasons:report.reasons},null,2));
