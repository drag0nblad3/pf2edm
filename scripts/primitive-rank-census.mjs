import fs from 'node:fs';
import readline from 'node:readline';
import {bindRankCandidates} from './primitive-rank-binding.mjs';
const [,,input,output]=process.argv;
if(!input||!output)throw Error('Usage: node scripts/primitive-rank-census.mjs content.jsonl output.json');
const archive=new Map(fs.readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const s=JSON.parse(line);return [s.id,s];}));
const candidates=[],sources=new Set(),lowSources=new Set(),reasons={};
let clauses=0,corroborated=0,rankRows=0,rootSpells=0;
for await(const line of readline.createInterface({input:fs.createReadStream(input),crlfDelay:Infinity})){
 if(!line.trim())continue;const row=JSON.parse(line),source=archive.get(row.id);
 if(!source)continue;rootSpells++;
 for(const c of bindRankCandidates(row,source)){
  clauses++;candidates.push(c);
  if(c.status==='source-corroborated'){corroborated++;rankRows+=c.ranks.length;sources.add(row.id);if(row.level<=3)lowSources.add(row.id);}
  else reasons[c.reason]=(reasons[c.reason]??0)+1;
 }
}
const summary={schemaVersion:1,scope:'Source-corroborated rank components using existing materializer; no profile approval or production activation',rootSpells,clauses,corroborated,rankRows,distinctSources:sources.size,lowRankSources:lowSources.size,reasons};
fs.writeFileSync(output,JSON.stringify({...summary,candidates},null,2)+'\n',{flag:'wx'});
console.log('RANK_COMPONENT_CENSUS '+JSON.stringify(summary));
