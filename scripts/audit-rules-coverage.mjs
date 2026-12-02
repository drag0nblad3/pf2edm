#!/usr/bin/env node
// Read the checked-in snapshots only; never refresh or contact Foundry.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {inventoryCompendiums} from '../src/lib/rules/diagnostics/compendiumInventory.mjs';
const root=new URL('../src/data/compendium/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('snapshots.json',root),'utf8'));
const args=process.argv.slice(2);
if(args.some(a=>a!=='--json'&&a!=='--summary-json')||args.length>1)throw Error('Usage: node scripts/audit-rules-coverage.mjs [--json|--summary-json]');
const datasets={};
for(const name of ['feats','spells','equipment','creatures','staves','familiar-abilities','tactics']){
  const filename=name+'.json',bytes=fs.readFileSync(new URL(filename,root));
  const entry=manifest.datasets?.[filename];
  if(!entry||createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Snapshot hash mismatch: '+filename);
  const data=JSON.parse(bytes);
  const count=Array.isArray(data)?data.length:Object.keys(data??{}).length;
  if(count!==entry.count)throw Error('Snapshot count mismatch: '+filename);
  datasets[name]=data;
}
const report=inventoryCompendiums(datasets);
if(args[0]==='--json'||args[0]==='--summary-json'){
  const {rows,...summary}=report;
  const output=args[0]==='--json'?report:summary;
  console.log(JSON.stringify({schemaVersion:1,scope:'raw snapshot inventory, not automation coverage',snapshotManifest:manifest.datasets,...output},null,2));
}else{
  console.log('Rules audit: raw snapshot inventory only; no execution paths verified.');
  console.log('Top-level records: '+report.topLevelCount+'; nested creature attacks/abilities: '+report.nestedCount);
  console.table(report.groups);
  for(const group of report.groups){
    const traits=report.traits.filter(t=>t.kind===group.kind).sort((a,b)=>b.low-a.low||b.count-a.count).slice(0,10);
    if(traits.length)console.log(group.kind+' priority traits: '+traits.map(t=>t.trait+' ('+t.low+' low / '+t.count+' total)').join(', '));
  }
  console.log('Low priority cutoff: feats level 5, spells rank 3, items/creatures/staves level 4; unknown is not level zero.');
  console.log('Use --json for source-level records, --summary-json for grouped counts and raw trait frequencies.');
}
