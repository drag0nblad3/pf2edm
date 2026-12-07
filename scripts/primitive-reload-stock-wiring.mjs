// Pinned source-to-carried-stock handoff. Never registers a Strike or invents ammunition.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs,revision,convert} from './build-pf2e-bestiary.mjs';
import {abilityResourceIssue,spendAbilityResource} from '../src/lib/rules/integration/abilityResources.ts';

const digest=row=>createHash('sha256').update(JSON.stringify(row)).digest('hex');
const doc=row=>({_id:row.sourceId,name:row.name,type:row.type,system:row.system,items:row.items?.map(doc)});
const qty=v=>Number.isSafeInteger(v)&&v>0&&v<=100;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const plainTraits=new Set(['propulsive','brutal','reload-1']);
const owned=(root,item)=>item.parentId===root.id&&item.id===root.id+'/item:'+item.sourceId;
function reloadTraits(item){return (item.system?.traits?.value??[]).filter(t=>/^reload-/.test(t));}
function isPositiveReload(item){return item.type==='melee'&&reloadTraits(item).some(t=>/^reload-[1-9][0-9]*$/.test(t));}
export function classifyReloadStock(root,strike){
 const s=strike.system??{},items=root.items??[],reload=reloadTraits(strike);
 const base={parentId:root.id,level:root.system?.details?.level?.value,strikeId:strike.id,name:strike.name,strikeSha256:digest(strike),rootSha256:digest(root),traits:s.traits?.value??[],productionActivated:false};
 const result=(stage,reason,extra={})=>({...base,stage,reason,...extra});
 if(!owned(root,strike)||items.filter(i=>i.id===strike.id).length!==1)return result('blocked','invalid-source-identity');
 if(reload.length!==1||reload[0]!=='reload-1')return result('blocked','reload-cost-or-parameter');
 if(root.license!=='ORC'||!root.publication?.remaster)return result('blocked','source-policy');
 if(!Number.isSafeInteger(s.range?.increment)||s.range.increment<=0||s.range.max!=null)return result('blocked','range-policy');
 if(s.attackEffects?.value?.length||s.attackEffects?.custom||s.rules?.length||s.description?.value!=='')return result('blocked','compound-strike-rules');
 if(!Array.isArray(s.traits?.value)||s.traits.value.some(t=>!plainTraits.has(t))||new Set(s.traits.value).size!==s.traits.value.length)return result('blocked','additional-weapon-trait');
 const candidates=items.filter(i=>i.type==='weapon'&&i.name===strike.name);
 if(candidates.length!==1)return result('blocked','ambiguous-or-missing-carried-weapon',{weaponCandidates:candidates.map(i=>i.id)});
 const weapon=candidates[0],v=weapon.system??{},parts=Object.values(s.damageRolls??{}),p=parts[0],ammo=v.ammo;
 const evidence={weaponId:weapon.id,weaponSha256:digest(weapon),ammoBaseType:ammo?.baseType??null};
 // Record every failed predicate, not just the first. A distinct blocker
 // may still apply after another is resolved. Keep the original gate intact.
 const mismatchChecks=[
  ['carried-identity',owned(root,weapon)],
  ['carried-quantity',v.quantity===1],
  ['container',v.containerId===null],
  ['carry-state',v.equipped?.carryType==='held'],
  ['held-hands',[1,2].includes(v.equipped?.handsHeld)],
  ['reload-cost',v.reload?.value==='1'],
  ['range-increment',v.range===s.range.increment],
  ['expenditure',v.expend===1],
  ['weapon-rules',v.rules?.length===0],
  ['property-runes',!v.runes?.property?.length],
  ['potency-runes',v.runes?.potency===0],
  ['striking-runes',v.runes?.striking===0],
  ['material',v.material?.type==null],
  ['packet-count',parts.length===1],
  ['packet-category',!p?.category],
  ['damage-type',p?.damageType===v.damage?.damageType],
  ['trait-set',same([...s.traits.value.filter(t=>t!=='reload-1')].sort(),[...(v.traits?.value??[])].sort())],
  ['damage-dice',new RegExp('^'+v.damage?.dice+v.damage?.die+'(?:[+-]\\d+)?
 ];
 const mismatches=mismatchChecks.filter(([,ok])=>!ok).map(([field])=>field);
 if(mismatches.length)return result('blocked','carried-weapon-mechanical-mismatch',{...evidence,mismatches,carried:{quantity:v.quantity,containerId:v.containerId,equipped:v.equipped,reload:v.reload,range:v.range,expend:v.expend,runes:v.runes,material:v.material,damage:v.damage,traits:v.traits?.value},strike:{range:s.range,traits:s.traits.value,packets:parts}});
 if(!ammo||typeof ammo.baseType!=='string'||!ammo.baseType||ammo.builtIn!==false||ammo.capacity!==1)return result('blocked','ammo-capacity-or-type',evidence);
 const stacks=items.filter(i=>i.type==='ammo'&&i.system?.baseItem===ammo.baseType);
 if(stacks.length!==1)return result('blocked','ambiguous-or-missing-ammunition',{...evidence,ammoCandidates:stacks.map(i=>i.id)});
 const stack=stacks[0],stock=stack.system??{},extra={...evidence,ammoId:stack.id,ammoSha256:digest(stack),quantity:stock.quantity,heldItems:items.filter(i=>i.system?.equipped?.carryType==='held').map(i=>({id:i.id,hands:i.system.equipped.handsHeld}))};
 if(!owned(root,stack)||!qty(stock.quantity)||stock.containerId!==null||stock.rules?.length!==0||!same(stock.uses,{autoDestroy:true,max:1,value:1}))return result('blocked','nonordinary-ammunition-stock',extra);
 // A shared stack needs a common inventory owner and explicit weapon selection.
 if(items.some(i=>i.id!==weapon.id&&i.type==='weapon'&&i.system?.ammo?.baseType===ammo.baseType)||items.filter(i=>i.type==='melee'&&i.name===strike.name).length!==1)return result('blocked','shared-ammunition-or-strike-selection',extra);
 const projected=convert(doc(root),root.pack)?.strikes.filter(w=>w.id===strike.sourceId)??[];
 if(projected.length!==1||projected[0].reload!==1||!projected[0].isRanged)return result('blocked','runtime-import-mismatch',extra);
 return result('stock-binding-candidate','exact-unique-carried-stock-evidence',{...extra,policy:{kind:'scope',scope:'encounter',limit:stock.quantity},resourceKey:stack.id,remainingOwners:['independent-source-review','held-weapon-and-free-hand','native-reload-and-strike-payment','checkpoint-and-replay']});
}
/** Prove only the existing ledger's finite-stock policy, not a live weapon or
 * its acquisition. The transaction owner must debit an attempted Strike once. */
export function probeReloadStock(candidate){
 if(candidate.stage!=='stock-binding-candidate'||!qty(candidate.quantity)||candidate.resourceKey!==candidate.ammoId||candidate.policy?.limit!==candidate.quantity)throw Error('Unbound stock candidate');
 const owner='fixture:'+candidate.parentId,clock={encounterId:'reload-fixture',round:1};
 let state;
 for(let n=0;n<candidate.quantity;n++){
  if(abilityResourceIssue(state,owner,candidate.resourceKey,candidate.policy,clock))throw Error('Stock rejected before exhaustion');
  state=spendAbilityResource(state,owner,candidate.resourceKey,candidate.policy,clock);
 }
 if(!abilityResourceIssue(state,owner,candidate.resourceKey,candidate.policy,clock))throw Error('Stock exceeds pinned quantity');
 if(!abilityResourceIssue(state,owner,candidate.resourceKey,candidate.policy,{...clock,encounterId:'foreign'}))throw Error('Foreign encounter accepted');
 return {fixtureUses:state.entries[0].uses.length,exhaustionRejected:true,foreignEncounterRejected:true};
}
export function collectReloadStock(rows){
 const results=[];
 for(const root of rows){
  if(root.type!=='npc'||!Number.isInteger(root.system?.details?.level?.value)||root.system.details.level.value>6)continue;
  for(const strike of root.items??[]){if(!isPositiveReload(strike))continue;
   const row=classifyReloadStock(root,strike);
   results.push(row.stage==='stock-binding-candidate'?{...row,ledger:probeReloadStock(row)}:row);
  }
 }
 return results.sort((a,b)=>a.level-b.level||a.strikeId.localeCompare(b.strikeId));
}
export function auditReloadStock(output){
 const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const manifest=JSON.parse(readFileSync(join(archive,'manifest.json'),'utf8'));
 if(manifest.revision!==revision)throw Error('Pinned archive revision mismatch');
 const rows=packs.flatMap(pack=>collectReloadStock(readSourcePacks(archive,manifest,[pack])));
 if(!rows.length||new Set(rows.map(r=>r.strikeId)).size!==rows.length)throw Error('Invalid reload stock census');
 const buckets={};
 for(const row of rows)buckets[row.reason]=(buckets[row.reason]??0)+1;
 const candidates=rows.filter(r=>r.stage==='stock-binding-candidate');
 const mismatchCounts={};
 for(const row of rows)for(const field of row.mismatches??[])mismatchCounts[field]=(mismatchCounts[field]??0)+1;
 const summary={revision,scope:'Selected runtime bestiary packs, level <=6, positive reload traits; source/ledger candidate only',total:rows.length,candidates:candidates.length,buckets,mismatchCounts};
 writeFileSync(output,JSON.stringify({...summary,rows},null,2)+'\n',{flag:'wx'});
 console.log('RELOAD_STOCK_WIRING '+JSON.stringify({...summary,examples:candidates.slice(0,10).map(r=>({strikeId:r.strikeId,ammoId:r.ammoId,quantity:r.quantity}))}));
 return {summary,rows};
}
if(import.meta.main){if(!process.argv[2])throw Error('Expected report output path');auditReloadStock(process.argv[2]);}
).test(String(p?.damage))],
 ];
 const mismatches=mismatchChecks.filter(([,ok])=>!ok).map(([field])=>field);
 if(mismatches.length)return result('blocked','carried-weapon-mechanical-mismatch',{...evidence,mismatches,carried:{quantity:v.quantity,containerId:v.containerId,equipped:v.equipped,reload:v.reload,range:v.range,expend:v.expend,runes:v.runes,material:v.material,damage:v.damage,traits:v.traits?.value},strike:{range:s.range,traits:s.traits.value,packets:parts}});
 if(!ammo||typeof ammo.baseType!=='string'||!ammo.baseType||ammo.builtIn!==false||ammo.capacity!==1)return result('blocked','ammo-capacity-or-type',evidence);
 const stacks=items.filter(i=>i.type==='ammo'&&i.system?.baseItem===ammo.baseType);
 if(stacks.length!==1)return result('blocked','ambiguous-or-missing-ammunition',{...evidence,ammoCandidates:stacks.map(i=>i.id)});
 const stack=stacks[0],stock=stack.system??{},extra={...evidence,ammoId:stack.id,ammoSha256:digest(stack),quantity:stock.quantity,heldItems:items.filter(i=>i.system?.equipped?.carryType==='held').map(i=>({id:i.id,hands:i.system.equipped.handsHeld}))};
 if(!owned(root,stack)||!qty(stock.quantity)||stock.containerId!==null||stock.rules?.length!==0||!same(stock.uses,{autoDestroy:true,max:1,value:1}))return result('blocked','nonordinary-ammunition-stock',extra);
 // A shared stack needs a common inventory owner and explicit weapon selection.
 if(items.some(i=>i.id!==weapon.id&&i.type==='weapon'&&i.system?.ammo?.baseType===ammo.baseType)||items.filter(i=>i.type==='melee'&&i.name===strike.name).length!==1)return result('blocked','shared-ammunition-or-strike-selection',extra);
 const projected=convert(doc(root),root.pack)?.strikes.filter(w=>w.id===strike.sourceId)??[];
 if(projected.length!==1||projected[0].reload!==1||!projected[0].isRanged)return result('blocked','runtime-import-mismatch',extra);
 return result('stock-binding-candidate','exact-unique-carried-stock-evidence',{...extra,policy:{kind:'scope',scope:'encounter',limit:stock.quantity},resourceKey:stack.id,remainingOwners:['independent-source-review','held-weapon-and-free-hand','native-reload-and-strike-payment','checkpoint-and-replay']});
}
/** Prove only the existing ledger's finite-stock policy, not a live weapon or
 * its acquisition. The transaction owner must debit an attempted Strike once. */
export function probeReloadStock(candidate){
 if(candidate.stage!=='stock-binding-candidate'||!qty(candidate.quantity)||candidate.resourceKey!==candidate.ammoId||candidate.policy?.limit!==candidate.quantity)throw Error('Unbound stock candidate');
 const owner='fixture:'+candidate.parentId,clock={encounterId:'reload-fixture',round:1};
 let state;
 for(let n=0;n<candidate.quantity;n++){
  if(abilityResourceIssue(state,owner,candidate.resourceKey,candidate.policy,clock))throw Error('Stock rejected before exhaustion');
  state=spendAbilityResource(state,owner,candidate.resourceKey,candidate.policy,clock);
 }
 if(!abilityResourceIssue(state,owner,candidate.resourceKey,candidate.policy,clock))throw Error('Stock exceeds pinned quantity');
 if(!abilityResourceIssue(state,owner,candidate.resourceKey,candidate.policy,{...clock,encounterId:'foreign'}))throw Error('Foreign encounter accepted');
 return {fixtureUses:state.entries[0].uses.length,exhaustionRejected:true,foreignEncounterRejected:true};
}
export function collectReloadStock(rows){
 const results=[];
 for(const root of rows){
  if(root.type!=='npc'||!Number.isInteger(root.system?.details?.level?.value)||root.system.details.level.value>6)continue;
  for(const strike of root.items??[]){if(!isPositiveReload(strike))continue;
   const row=classifyReloadStock(root,strike);
   results.push(row.stage==='stock-binding-candidate'?{...row,ledger:probeReloadStock(row)}:row);
  }
 }
 return results.sort((a,b)=>a.level-b.level||a.strikeId.localeCompare(b.strikeId));
}
export function auditReloadStock(output){
 const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const manifest=JSON.parse(readFileSync(join(archive,'manifest.json'),'utf8'));
 if(manifest.revision!==revision)throw Error('Pinned archive revision mismatch');
 const rows=packs.flatMap(pack=>collectReloadStock(readSourcePacks(archive,manifest,[pack])));
 if(!rows.length||new Set(rows.map(r=>r.strikeId)).size!==rows.length)throw Error('Invalid reload stock census');
 const buckets={};
 for(const row of rows)buckets[row.reason]=(buckets[row.reason]??0)+1;
 const candidates=rows.filter(r=>r.stage==='stock-binding-candidate');
 const mismatchCounts={};
 for(const row of rows)for(const field of row.mismatches??[])mismatchCounts[field]=(mismatchCounts[field]??0)+1;
 const summary={revision,scope:'Selected runtime bestiary packs, level <=6, positive reload traits; source/ledger candidate only',total:rows.length,candidates:candidates.length,buckets,mismatchCounts};
 writeFileSync(output,JSON.stringify({...summary,rows},null,2)+'\n',{flag:'wx'});
 console.log('RELOAD_STOCK_WIRING '+JSON.stringify({...summary,examples:candidates.slice(0,10).map(r=>({strikeId:r.strikeId,ammoId:r.ammoId,quantity:r.quantity}))}));
 return {summary,rows};
}
if(import.meta.main){if(!process.argv[2])throw Error('Expected report output path');auditReloadStock(process.argv[2]);}
