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
 const exactStrike=items.filter(i=>i.id===strike.id);
 if(!owned(root,strike)||exactStrike.length!==1||digest(exactStrike[0])!==digest(strike))return result('blocked','invalid-source-identity');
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
  ['damage-dice',new RegExp('^'+v.damage?.dice+v.damage?.die+'(?:[+-][0-9]+)?$').test(String(p?.damage))],
 ];
 const mismatches=mismatchChecks.filter(([,ok])=>!ok).map(([field])=>field);
 const requiredHands=v.usage?.value==='held-in-one-hand'?1:v.usage?.value==='held-in-two-hands'?2:undefined;
 // Owned and worn is not the same as wielded. Allow only explicit zero-hand
 // worn stock to proceed to ownership checks, with a required draw boundary.
 const stowed=requiredHands!==undefined&&v.equipped?.carryType==='worn'&&v.equipped?.handsHeld===0;
 const onlyStowed=mismatches.length===2&&mismatches.includes('carry-state')&&mismatches.includes('held-hands')&&stowed;
 if(mismatches.length&&!onlyStowed)return result('blocked','carried-weapon-mechanical-mismatch',{...evidence,mismatches,carried:{quantity:v.quantity,containerId:v.containerId,equipped:v.equipped,reload:v.reload,range:v.range,expend:v.expend,runes:v.runes,material:v.material,damage:v.damage,traits:v.traits?.value},strike:{range:s.range,traits:s.traits.value,packets:parts}});
 if(requiredHands===undefined||!stowed&&requiredHands!==v.equipped?.handsHeld)return result('blocked','weapon-usage-and-grip-mismatch',evidence);
 if(!ammo||typeof ammo.baseType!=='string'||!ammo.baseType||ammo.builtIn!==false||ammo.capacity!==1)return result('blocked','ammo-capacity-or-type',evidence);
 const stacks=items.filter(i=>i.type==='ammo'&&i.system?.baseItem===ammo.baseType);
 if(stacks.length!==1)return result('blocked','ambiguous-or-missing-ammunition',{...evidence,ammoCandidates:stacks.map(i=>i.id)});
 const stack=stacks[0],stock=stack.system??{},extra={...evidence,ammoId:stack.id,ammoSha256:digest(stack),quantity:stock.quantity,heldItems:items.filter(i=>i.system?.equipped?.carryType==='held').map(i=>({id:i.id,hands:i.system.equipped.handsHeld}))};
 if(!owned(root,stack)||!qty(stock.quantity)||stock.containerId!==null||stock.rules?.length!==0||!same(stock.uses,{autoDestroy:true,max:1,value:1}))return result('blocked','nonordinary-ammunition-stock',extra);
 // A shared stack needs a common inventory owner and explicit weapon selection.
 if(items.some(i=>i.id!==weapon.id&&i.type==='weapon'&&i.system?.ammo?.baseType===ammo.baseType)||items.filter(i=>i.type==='melee'&&i.name===strike.name).length!==1)return result('blocked','shared-ammunition-or-strike-selection',extra);
 const projected=convert(doc(root),root.pack)?.strikes.filter(w=>w.id===strike.sourceId)??[];
 if(projected.length!==1||projected[0].reload!==1||!projected[0].isRanged)return result('blocked','runtime-import-mismatch',extra);
 return result('stock-binding-candidate',stowed?'exact-stowed-stock-requires-draw':'exact-unique-carried-stock-evidence',{...extra,initialReadiness:stowed?'requires-draw':'held',requiredHands,policy:{kind:'scope',scope:'encounter',limit:stock.quantity},resourceKey:stack.id,remainingOwners:['independent-source-review',...(stowed?['draw-and-stow-action-owner']:[]),'held-weapon-and-free-hand','native-reload-and-strike-payment','checkpoint-and-replay']});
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
/** Explicit source aliases are evidence only; exact reviewed IDs own runtime.
 * Retain the identity even when an independently owned Strike rule blocks it. */
export function physicalStrikeCandidates(root,item){
 const strikes=(root.items??[]).filter(i=>i.type==='melee');
 const exact=strikes.filter(i=>i.name===item.name);
 const alias=/^(.+) \(Functions as an? ([A-Za-z][A-Za-z -]*)\)$/.exec(item.name);
 if(!alias||item.type!=='weapon')return exact;
 const v=item.system??{},base=alias[2].toLowerCase().replaceAll(' ','-');
 if(v.baseItem!==base||v.range!==null||v.rules?.length!==0||v.runes?.property?.length||v.runes?.potency!==0||v.runes?.striking!==0||v.material?.type!=null)return exact;
 const compatible=strikes.filter(i=>{
  if(i.name!==alias[1])return false;
  const s=i.system??{},packets=Object.values(s.damageRolls??{}),p=packets[0];
  return s.range===null&&s.description?.value===''&&!s.attackEffects?.value?.length&&!s.attackEffects?.custom&&
   packets.length===1&&!p.category&&p.damageType===v.damage?.damageType&&
   new RegExp('^'+v.damage?.dice+v.damage?.die+'(?:[+-][0-9]+)?$').test(String(p.damage))&&
   (s.traits?.value??[]).every(t=>(v.traits?.value??[]).includes(t));
 });
 return [...exact,...compatible];
}
/** A literal source rule pair already represented by the native Two-Hand
 * trait: explicit grip toggle, then one die-size override for this Strike.
 * Other predicates, selectors or additional effects retain their own gate. */
export function representedOptionalGrip(strike){
 const s=strike.system??{},rules=s.rules??[];
 const matches=(s.traits?.value??[]).map(t=>/^two-hand-d(4|6|8|10|12)$/.exec(t)).filter(Boolean);
 if(matches.length!==1||rules.length!==2||s.range!==null)return false;
 const faces=Number(matches[0][1]),[toggle,damage]=rules;
 const keys=(r,allowed)=>Object.keys(r).every(k=>allowed.includes(k));
 if(toggle.key!=='RollOption'||toggle.domain!=='damage'||toggle.option!=='two-handed'||toggle.toggleable!==true||!keys(toggle,['key','domain','option','toggleable','label']))return false;
 if(!same(damage.predicate,['two-handed']))return false;
 if(damage.key==='DamageAlteration')return damage.mode==='upgrade'&&damage.property==='dice-faces'&&damage.value===faces&&same(damage.selectors,['{item|_id}-damage'])&&keys(damage,['key','mode','property','value','selectors','predicate','label']);
 return damage.key==='DamageDice'&&damage.selector==='{item|_id}-damage'&&same(damage.override,{dieSize:'d'+faces})&&keys(damage,['key','selector','override','predicate','label']);
}
/** A melee and a thrown Strike can be two modes of one carried item, not
 * two weapons. Retain both exact occurrences and their import status, while
 * leaving shared grip, expenditure and dropped-item ownership to runtime. */
export function sharedPhysicalWeaponModes(root,item,matches,projected){
 const v=item.system??{},traits=v.traits?.value??[];
 const throws=traits.filter(t=>/^thrown-[1-9][0-9]*$/.test(t));
 if(item.type!=='weapon'||!owned(root,item)||v.quantity!==1||v.range!==null||
  v.usage?.value!=='held-in-one-hand'||throws.length!==1||matches.length!==2||
  new Set(matches.map(s=>s.sourceId)).size!==2)return;
 const thrownTrait=throws[0],range=Number(thrownTrait.split('-')[1]);
 const isThrown=s=>(s.system?.traits?.value??[]).includes(thrownTrait);
 const ranged=matches.filter(isThrown),melee=matches.filter(s=>!isThrown(s));
 if(ranged.length!==1||melee.length!==1)return;
 const [m]=melee,[t]=ranged;
 const ordinary=s=>{
  const x=s.system??{},p=Object.values(x.damageRolls??{});
  return owned(root,s)&&s.name===item.name&&s.type==='melee'&&x.range===null&&
   Number.isFinite(x.bonus?.value)&&x.description?.value===''&&!x.rules?.length&&
   !x.attackEffects?.value?.length&&!x.attackEffects?.custom&&p.length===1&&!p[0].category&&
   p[0].damageType===v.damage?.damageType&&
   new RegExp('^'+v.damage?.dice+v.damage?.die+'(?:[+-][0-9]+)?
export function reviewReloadInventory(root,candidate,strikeCounts){
 if(candidate.stage!=='stock-binding-candidate'||candidate.parentId!==root.id||candidate.rootSha256!==digest(root))throw Error('Stale reload inventory candidate');
 const items=root.items??[],physical=items.filter(i=>i.type==='weapon'||i.type==='shield'||i.system?.equipped?.carryType==='held');
 const blockers=[],mapping=[],projected=convert(doc(root),root.pack)?.strikes??[];
 const add=(reason,itemId)=>blockers.push({reason,itemId});
 for(const item of physical){
  const v=item.system??{},hands=v.usage?.value==='held-in-one-hand'?1:v.usage?.value==='held-in-two-hands'?2:undefined;
  const initialHands=v.equipped?.handsHeld,carryType=v.equipped?.carryType;
  const matches=physicalStrikeCandidates(root,item);
  const sharedModes=sharedPhysicalWeaponModes(root,item,matches,projected);
  mapping.push({...(sharedModes?{sharedModes}:{}),itemId:item.sourceId,name:item.name,type:item.type,quantity:v.quantity,carryType,initialHands,hands,sourceSha256:digest(item),strikeCandidates:matches.map(i=>({strikeId:i.sourceId,sourceSha256:digest(i),traits:i.system?.traits?.value??[],catalogOccurrences:strikeCounts.get(i.sourceId)??0}))});
  if(!owned(root,item))add('invalid-physical-owner',item.sourceId);
  if(item.type!=='weapon')add(item.type==='shield'?'shield-owner-required':'nonweapon-held-item',item.sourceId);
  if(v.quantity!==1)add('physical-stack-selection',item.sourceId);
  if(v.containerId!==null)add('container-access',item.sourceId);
  if(!hands||!((carryType==='worn'&&initialHands===0)||(carryType==='held'&&initialHands===hands)))add('unsupported-physical-grip',item.sourceId);
  if(sharedModes){
   add('shared-physical-weapon-mode-owner',item.sourceId);
   if(sharedModes.modes.some(m=>!m.imported))add('missing-runtime-strike-mode',item.sourceId);
  }else if(matches.length!==1)add(matches.length?'multiple-physical-strikes':'missing-physical-strike',item.sourceId);
  else {
   const strike=matches[0];
   if(!owned(root,strike))add('invalid-strike-owner',item.sourceId);
   if(strike.name!==item.name&&strike.system?.rules?.length&&!representedOptionalGrip(strike))add('explicit-alias-strike-rule-owner',item.sourceId);
   if(strikeCounts.get(strike.sourceId)!==1)add('global-strike-id-collision',item.sourceId);
   if(physical.filter(i=>i.type==='weapon'&&physicalStrikeCandidates(root,i).some(s=>s.sourceId===strike.sourceId)).length!==1)add('multiple-physical-items-for-strike',item.sourceId);
  }
 }
 const used=physical.reduce((n,i)=>n+(i.system?.equipped?.carryType==='held'&&Number.isInteger(i.system.equipped.handsHeld)?i.system.equipped.handsHeld:0),0);
 if(used>2)add('overfull-initial-grip',root.sourceId);
 if(!physical.some(i=>i.id===candidate.weaponId))add('missing-reload-physical-item',root.sourceId);
 const physicalItems=blockers.length?undefined:mapping.map(i=>({itemId:i.itemId,strikeId:i.strikeCandidates[0].strikeId,hands:i.hands,initialHands:i.initialHands}));
 return {parentId:root.id,name:root.name,level:candidate.level,strikeId:candidate.strikeId,rootSha256:candidate.rootSha256,initialReadiness:candidate.initialReadiness,usedHands:used,mapping,blockers,physicalItems,productionActivated:false,remainingOwners:['independent-source-review','existing-runtime-owner-conflict-review','native-acquisition-and-execution-fixture']};
}
export function auditReloadStock(output){
 const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const manifest=JSON.parse(readFileSync(join(archive,'manifest.json'),'utf8'));
 if(manifest.revision!==revision)throw Error('Pinned archive revision mismatch');
 const roots=packs.flatMap(pack=>readSourcePacks(archive,manifest,[pack]));
 const rows=collectReloadStock(roots);
 const strikeCounts=new Map();
 for(const root of roots)for(const item of root.items??[])if(item.type==='melee')strikeCounts.set(item.sourceId,(strikeCounts.get(item.sourceId)??0)+1);
 const rootIndex=new Map(roots.map(root=>[root.id,root]));
 const catalog=JSON.parse(readFileSync(new URL('../src/data/compendium/runtime-monster-reload.json',import.meta.url),'utf8'));
 if(catalog.revision!==manifest.revision)throw Error('Reload declaration revision mismatch');
 if(!rows.length||new Set(rows.map(r=>r.strikeId)).size!==rows.length)throw Error('Invalid reload stock census');
 const buckets={};
 for(const row of rows)buckets[row.reason]=(buckets[row.reason]??0)+1;
 const candidates=rows.filter(r=>r.stage==='stock-binding-candidate');
 const mismatchCounts={};
 for(const row of rows)for(const field of row.mismatches??[])mismatchCounts[field]=(mismatchCounts[field]??0)+1;
 const readinessCounts={};for(const row of candidates)readinessCounts[row.initialReadiness]=(readinessCounts[row.initialReadiness]??0)+1;
 const summary={revision,scope:'Selected runtime bestiary packs, level <=6, positive reload traits; source/ledger candidate only',total:rows.length,candidates:candidates.length,buckets,mismatchCounts,readinessCounts};
 const inventoryReviews=candidates.map(candidate=>{
  const review=reviewReloadInventory(rootIndex.get(candidate.parentId),candidate,strikeCounts);
  const declarations=catalog.records.filter(r=>r.parentId===candidate.parentId&&candidate.strikeId===candidate.parentId+'/item:'+r.weaponId);
  const sorted=items=>[...items].sort((a,b)=>a.itemId.localeCompare(b.itemId));
  return {...review,declarationCount:declarations.length,declarationInventoryMatches:declarations.length===1&&!!review.physicalItems&&same(sorted(review.physicalItems),sorted(declarations[0].physicalItems))};
 });
 const inventorySummary={undeclared:0,undeclaredUnblocked:0,undeclaredBlocked:0,declared:0,declaredInventoryMatches:0,blockers:{}};
 for(const review of inventoryReviews){
  if(review.declarationCount){inventorySummary.declared++;if(review.declarationInventoryMatches)inventorySummary.declaredInventoryMatches++;}
  else {inventorySummary.undeclared++;if(review.blockers.length)inventorySummary.undeclaredBlocked++;else inventorySummary.undeclaredUnblocked++;}
  for(const {reason} of review.blockers)inventorySummary.blockers[reason]=(inventorySummary.blockers[reason]??0)+1;
 }
 summary.inventoryReview=inventorySummary;
 writeFileSync(output,JSON.stringify({...summary,rows,inventoryReviews},null,2)+'\n',{flag:'wx'});
 console.log('RELOAD_STOCK_WIRING '+JSON.stringify({...summary,examples:candidates.slice(0,10).map(r=>({strikeId:r.strikeId,ammoId:r.ammoId,quantity:r.quantity}))}));
 return {summary,rows};
}
if(import.meta.main){if(!process.argv[2])throw Error('Expected report output path');auditReloadStock(process.argv[2]);}
).test(String(p[0].damage))&&
   (x.traits?.value??[]).every(k=>traits.includes(k));
 };
 if(!ordinary(m)||!ordinary(t)||!same(
  [...(m.system.traits?.value??[])].sort(),
  (t.system.traits?.value??[]).filter(k=>k!==thrownTrait).sort()))return;
 const mode=(s,kind)=>({kind,strikeId:s.sourceId,sourceSha256:digest(s),
  imported:projected.some(p=>p.id===s.sourceId&&p.isRanged===(kind==='thrown')&&
   (kind!=='thrown'||p.rangeIncrementFt===range))});
 return {itemId:item.sourceId,rangeIncrementFt:range,modes:[mode(m,'melee'),mode(t,'thrown')]};
}
/** Review-only inventory evidence; matching a name is not runtime admission. */
export function reviewReloadInventory(root,candidate,strikeCounts){
 if(candidate.stage!=='stock-binding-candidate'||candidate.parentId!==root.id||candidate.rootSha256!==digest(root))throw Error('Stale reload inventory candidate');
 const items=root.items??[],physical=items.filter(i=>i.type==='weapon'||i.type==='shield'||i.system?.equipped?.carryType==='held');
 const blockers=[],mapping=[];
 const add=(reason,itemId)=>blockers.push({reason,itemId});
 for(const item of physical){
  const v=item.system??{},hands=v.usage?.value==='held-in-one-hand'?1:v.usage?.value==='held-in-two-hands'?2:undefined;
  const initialHands=v.equipped?.handsHeld,carryType=v.equipped?.carryType;
  const matches=physicalStrikeCandidates(root,item);
  mapping.push({itemId:item.sourceId,name:item.name,type:item.type,quantity:v.quantity,carryType,initialHands,hands,sourceSha256:digest(item),strikeCandidates:matches.map(i=>({strikeId:i.sourceId,sourceSha256:digest(i),traits:i.system?.traits?.value??[],catalogOccurrences:strikeCounts.get(i.sourceId)??0}))});
  if(!owned(root,item))add('invalid-physical-owner',item.sourceId);
  if(item.type!=='weapon')add(item.type==='shield'?'shield-owner-required':'nonweapon-held-item',item.sourceId);
  if(v.quantity!==1)add('physical-stack-selection',item.sourceId);
  if(v.containerId!==null)add('container-access',item.sourceId);
  if(!hands||!((carryType==='worn'&&initialHands===0)||(carryType==='held'&&initialHands===hands)))add('unsupported-physical-grip',item.sourceId);
  if(matches.length!==1)add(matches.length?'multiple-physical-strikes':'missing-physical-strike',item.sourceId);
  else {
   const strike=matches[0];
   if(!owned(root,strike))add('invalid-strike-owner',item.sourceId);
   if(strike.name!==item.name&&strike.system?.rules?.length&&!representedOptionalGrip(strike))add('explicit-alias-strike-rule-owner',item.sourceId);
   if(strikeCounts.get(strike.sourceId)!==1)add('global-strike-id-collision',item.sourceId);
   if(physical.filter(i=>i.type==='weapon'&&physicalStrikeCandidates(root,i).some(s=>s.sourceId===strike.sourceId)).length!==1)add('multiple-physical-items-for-strike',item.sourceId);
  }
 }
 const used=physical.reduce((n,i)=>n+(i.system?.equipped?.carryType==='held'&&Number.isInteger(i.system.equipped.handsHeld)?i.system.equipped.handsHeld:0),0);
 if(used>2)add('overfull-initial-grip',root.sourceId);
 if(!physical.some(i=>i.id===candidate.weaponId))add('missing-reload-physical-item',root.sourceId);
 const physicalItems=blockers.length?undefined:mapping.map(i=>({itemId:i.itemId,strikeId:i.strikeCandidates[0].strikeId,hands:i.hands,initialHands:i.initialHands}));
 return {parentId:root.id,name:root.name,level:candidate.level,strikeId:candidate.strikeId,rootSha256:candidate.rootSha256,initialReadiness:candidate.initialReadiness,usedHands:used,mapping,blockers,physicalItems,productionActivated:false,remainingOwners:['independent-source-review','existing-runtime-owner-conflict-review','native-acquisition-and-execution-fixture']};
}
export function auditReloadStock(output){
 const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
 const manifest=JSON.parse(readFileSync(join(archive,'manifest.json'),'utf8'));
 if(manifest.revision!==revision)throw Error('Pinned archive revision mismatch');
 const roots=packs.flatMap(pack=>readSourcePacks(archive,manifest,[pack]));
 const rows=collectReloadStock(roots);
 const strikeCounts=new Map();
 for(const root of roots)for(const item of root.items??[])if(item.type==='melee')strikeCounts.set(item.sourceId,(strikeCounts.get(item.sourceId)??0)+1);
 const rootIndex=new Map(roots.map(root=>[root.id,root]));
 const catalog=JSON.parse(readFileSync(new URL('../src/data/compendium/runtime-monster-reload.json',import.meta.url),'utf8'));
 if(catalog.revision!==manifest.revision)throw Error('Reload declaration revision mismatch');
 if(!rows.length||new Set(rows.map(r=>r.strikeId)).size!==rows.length)throw Error('Invalid reload stock census');
 const buckets={};
 for(const row of rows)buckets[row.reason]=(buckets[row.reason]??0)+1;
 const candidates=rows.filter(r=>r.stage==='stock-binding-candidate');
 const mismatchCounts={};
 for(const row of rows)for(const field of row.mismatches??[])mismatchCounts[field]=(mismatchCounts[field]??0)+1;
 const readinessCounts={};for(const row of candidates)readinessCounts[row.initialReadiness]=(readinessCounts[row.initialReadiness]??0)+1;
 const summary={revision,scope:'Selected runtime bestiary packs, level <=6, positive reload traits; source/ledger candidate only',total:rows.length,candidates:candidates.length,buckets,mismatchCounts,readinessCounts};
 const inventoryReviews=candidates.map(candidate=>{
  const review=reviewReloadInventory(rootIndex.get(candidate.parentId),candidate,strikeCounts);
  const declarations=catalog.records.filter(r=>r.parentId===candidate.parentId&&candidate.strikeId===candidate.parentId+'/item:'+r.weaponId);
  const sorted=items=>[...items].sort((a,b)=>a.itemId.localeCompare(b.itemId));
  return {...review,declarationCount:declarations.length,declarationInventoryMatches:declarations.length===1&&!!review.physicalItems&&same(sorted(review.physicalItems),sorted(declarations[0].physicalItems))};
 });
 const inventorySummary={undeclared:0,undeclaredUnblocked:0,undeclaredBlocked:0,declared:0,declaredInventoryMatches:0,blockers:{}};
 for(const review of inventoryReviews){
  if(review.declarationCount){inventorySummary.declared++;if(review.declarationInventoryMatches)inventorySummary.declaredInventoryMatches++;}
  else {inventorySummary.undeclared++;if(review.blockers.length)inventorySummary.undeclaredBlocked++;else inventorySummary.undeclaredUnblocked++;}
  for(const {reason} of review.blockers)inventorySummary.blockers[reason]=(inventorySummary.blockers[reason]??0)+1;
 }
 summary.inventoryReview=inventorySummary;
 writeFileSync(output,JSON.stringify({...summary,rows,inventoryReviews},null,2)+'\n',{flag:'wx'});
 console.log('RELOAD_STOCK_WIRING '+JSON.stringify({...summary,examples:candidates.slice(0,10).map(r=>({strikeId:r.strikeId,ammoId:r.ammoId,quantity:r.quantity}))}));
 return {summary,rows};
}
if(import.meta.main){if(!process.argv[2])throw Error('Expected report output path');auditReloadStock(process.argv[2]);}
