import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
export function regenerationCensus(actors){
 const damageTypes=new Set(['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','bleed']);
 const rows=[];
 const sorted=x=>[...x].sort();
 for(const actor of actors){
  if(actor.type!=='npc'||actor.license!=='ORC')continue;
  const hp=String(actor.system?.attributes?.hp?.details??'');
  const found=(actor.items??[]).flatMap(item=>(item.system?.rules??[]).flatMap((rule,index)=>
   rule.key==='FastHealing'&&rule.type==='regeneration'?[{itemId:item.id,index,passive:item.system?.actionType?.value==='passive',rule}]:[]));
  if(!found.length&&!/\bregeneration\b/i.test(hp))continue;
  const issues=[];
  if(found.length!==1)issues.push('requires one reviewed regeneration occurrence');
  const match=/\bregeneration\s+(\d+)\s*\(deactivated by ([^)]+)\)/i.exec(hp);
  if(!match)issues.push('missing corroborating published HP detail');
  const expected=match?sorted(match[2].toLowerCase().split(/\s+or\s+|\s*,\s*/)):null;
  for(const {itemId,passive,rule} of found){
   if(typeof itemId!=='string'||!itemId.startsWith(actor.id+'/item:')||!passive)issues.push('invalid owned passive occurrence');
   if(Object.keys(rule).some(k=>!['key','type','value','deactivatedBy'].includes(k)))issues.push('conditional or otherwise extended rule element');
   if(!Number.isSafeInteger(rule.value)||rule.value<=0)issues.push('non-static healing amount');
   if(!Array.isArray(rule.deactivatedBy)||!rule.deactivatedBy.length||new Set(rule.deactivatedBy).size!==rule.deactivatedBy.length||rule.deactivatedBy.some(t=>!damageTypes.has(t)))issues.push('non-damage-type suppression selector');
   if(match&&(Number(match[1])!==rule.value||!Array.isArray(rule.deactivatedBy)||JSON.stringify(expected)!==JSON.stringify(sorted(rule.deactivatedBy))))issues.push('published HP detail conflicts with rule element');
  }
  rows.push({parentId:actor.id,name:actor.name,hpDetail:hp,occurrences:found,status:issues.length?'blocked':'static-reviewed',issues:[...new Set(issues)]});
 }
 return rows.sort((a,b)=>a.parentId<b.parentId?-1:a.parentId>b.parentId?1:0);
}
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const archive=path.join(dir,'data/pf2e-source');
const sourceCounts={},actors=[];
for(const file of fs.readdirSync(archive).filter(n=>/^pathfinder-(monster-core(-2)?|npc-core)-\d+\.jsonl$/.test(n)).sort()){
 const rows=fs.readFileSync(path.join(archive,file),'utf8').split(/\r?\n/).filter(l=>l.trim()).map(l=>JSON.parse(l));
 sourceCounts['data/pf2e-source/'+file]=rows.length;actors.push(...rows);
}
assert.equal(Object.keys(sourceCounts).length,8,'Pinned source shards missing');
const result={revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',sourceCounts,rows:regenerationCensus(actors)};
const output=path.join(dir,'src/data/compendium/regeneration-census.json');
if(process.argv.includes('--check'))assert.deepEqual(JSON.parse(fs.readFileSync(output,'utf8')),result);
else fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log('Regeneration census:',result.rows.length,'candidates;',result.rows.filter(r=>r.status==='static-reviewed').length,'static reviewed;',result.rows.filter(r=>r.status==='blocked').length,'blocked');
