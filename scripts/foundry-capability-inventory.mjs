// Offline crosswalk to the existing master concepts. No execution authority.
import fs from 'node:fs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const get=(m,k,init)=>{if(!m.has(k))m.set(k,init());return m.get(k);};
const conceptFile=new URL('../src/lib/rules/diagnostics/mechanicalConcepts.json',import.meta.url);
const links=new Map([
 ['FlatModifier',['before-roll','modifier.typed-stacking','effect.check-modifier']],
 ['AdjustModifier',['before-roll','modifier.typed-stacking']],
 ['AdjustDegreeOfSuccess',['degree-outcome','check.degree-adjustment']],
 ['DamageDice',['damage-assembly','damage.weapon','damage.critical']],
 ['DamageAlteration',['damage-assembly','damage.weapon','damage.critical']],
 ['RollTwice',['before-roll','check.fortune-misfortune']],
 ['SubstituteRoll',['before-roll','check.roll','check.fortune-misfortune']],
 ['MultipleAttackPenalty',['before-roll','attack.map']],
 ['Aura',['before-action','effect.aura','effect.duration']],
 ['TempHP',['after-resolution','damage.temporary-hp']],
 ['FastHealing',['turn-start','vitality.healing']],
 ['LoseHitPoints',['after-resolution','vitality.damage']],
 ['Resistance',['damage-mitigation','damage.iwr']],
 ['Weakness',['damage-mitigation','damage.iwr']],
 ['Immunity',['damage-mitigation','damage.iwr']],
 ['BaseSpeed',['derived-preparation','movement.ground-plan']],
 ['Sense',['derived-preparation','sense.precise-imprecise']],
 ['CreatureSize',['derived-preparation','movement.footprint','target.reach']],
 ['DexterityModifierCap',['derived-preparation','equipment.armor-penalty']],
 ['MartialProficiency',['derived-preparation','modifier.proficiency']],
 ['SpecialResource',['acquisition','resource.cost','resource.recovery']],
 ['Strike',['before-action','action.strike']],
 ['EphemeralEffect',['before-roll','effect.check-modifier']],
 ['RollOption',['before-roll']],['ActiveEffectLike',['derived-preparation']],
 ['ItemAlteration',['derived-preparation']],['GrantItem',['acquisition']],['ChoiceSet',['acquisition']]
]);
// Field links are narrower than the family crosswalk. They describe candidate
// mechanical consumers, not acceptance of a field combination or equivalence.
const fieldLinks=new Map([
 ['FlatModifier',{'type':['modifier.typed-stacking'],'value':['modifier.typed-stacking','effect.check-modifier'],'min':['effect.check-modifier'],'max':['effect.check-modifier'],'fromEquipment':['equipment.investment','effect.check-modifier']}],
 ['AdjustModifier',{'mode':['modifier.typed-stacking'],'value':['modifier.typed-stacking'],'suppress':['modifier.typed-stacking']}],
 ['AdjustDegreeOfSuccess',{'adjustment':['check.degree-adjustment'],'affects':['check.degree-adjustment']}],
 ['RollTwice',{'keep':['check.fortune-misfortune']}],
 ['SubstituteRoll',{'value':['check.roll'],'effectType':['check.fortune-misfortune']}],
 ['DamageAlteration',{'property':['damage.weapon'],'mode':['damage.weapon'],'value':['damage.weapon']}],
 ['DamageDice',{'diceNumber':['damage.weapon'],'dieSize':['damage.weapon'],'critical':['damage.critical'],'damageType':['damage.weapon'],'category':['damage.weapon']}],
 ['Aura',{'radius':['effect.aura'],'effects':['effect.aura'],'effects.*.events':['effect.duration','effect.aura'],'effects.*.removeOnExit':['effect.aura']}],
 ['TempHP',{'value':['damage.temporary-hp']}],
 ['FastHealing',{'value':['vitality.healing']}],
 ['LoseHitPoints',{'value':['vitality.damage']}],
 ['SpecialResource',{'max':['resource.cost'],'renew':['resource.recovery']}],
 ['Resistance',{'type':['damage.iwr'],'value':['damage.iwr']}],['Weakness',{'type':['damage.iwr'],'value':['damage.iwr']}],['Immunity',{'type':['damage.iwr']}],
 ['BaseSpeed',{'selector':['movement.ground-plan'],'value':['movement.ground-plan']}],
 ['Sense',{'selector':['sense.precise-imprecise'],'acuity':['sense.precise-imprecise'],'range':['sense.precise-imprecise']}],
 ['CreatureSize',{'value':['movement.footprint'],'reach':['target.reach']}],
 ['DexterityModifierCap',{'value':['equipment.armor-penalty']}],
 ['MartialProficiency',{'definition':['modifier.proficiency'],'sameAs':['modifier.proficiency'],'maxRank':['modifier.proficiency'],'value':['modifier.proficiency']}]
]);
function fieldConcepts(key,path){
 // Only map a specific path. A literal "*" object key must never alias the
 // normalized array token; reject dotted or wildcard field names.
 if(path.some(x=>x!==null&&(typeof x!=='string'||/[.*]/.test(x))))return [];
 const mapping=fieldLinks.get(key),field=path.map(x=>x===null?'*':x).join('.');
 return mapping&&Object.hasOwn(mapping,field)?mapping[field]:[];
}
const common=new Set('key ignored slug label priority predicate requiresEquipped requiresInvestment spinoff'.split(' '));
const fields=new Map([
 ['TempHP','value events'],['FastHealing','value type details deactivatedBy'],['LoseHitPoints','value recoverable reevaluateOnUpdate'],['SpecialResource','value max renew itemUUID level'],['EphemeralEffect','affects selectors uuid adjustName alterations'],['Resistance','mode type definition exceptions override value doubleVs'],['Weakness','mode type definition exceptions override value applyOnce'],['Immunity','mode type definition exceptions override'],
 ['BaseSpeed','selector value force'],['Sense','selector acuity range force'],['CreatureSize','value reach resizeEquipment minimumSize maximumSize'],['DexterityModifierCap','value'],['MartialProficiency','kind definition sameAs maxRank value visible'],
 ['FlatModifier','selector type value ability min max force fromEquipment damageType damageCategory critical tags removeAfterRoll battleForm'],
 ['RollOption','option domain toggleable value disabledIf disabledValue suboptions selection alwaysActive'],
 ['ActiveEffectLike','mode path value phase priority'],['ItemAlteration','mode property itemType value priority'],
 ['GrantItem','uuid flag allowDuplicate inMemoryOnly onDeleteActions reevaluateOnUpdate nestFeat'],
 ['ChoiceSet','choices flag adjustName allowNoSelection rollOption selection'],
 ['DamageDice','selector diceNumber dieSize damageType category critical override tags battleForm'],['DamageAlteration','selectors mode property value relabel'],
 ['AdjustModifier','selector selectors slug mode value suppress damageType maxApplications relabel'],
 ['AdjustDegreeOfSuccess','selector affects adjustment'],['RollTwice','selector keep removeAfterRoll'],['SubstituteRoll','selector value required effectType removeAfterRoll'],['Aura','radius effects traits level mergeExisting']
].map(([k,v])=>[k,new Set(v.split(' '))]));
const presentation=new Map([['FlatModifier','hideIfDisabled'],['Aura','appearance'],['ChoiceSet','prompt']]);
function disposition(key,path){
 if(fieldConcepts(key,path).length)return 'mechanical-review';
 // A label can provide a default slug, so it is not presentation-only.
 if(presentation.get(key)===path[0])return 'presentation-review';
 return path.length===1&&(common.has(path[0])||fields.get(key)?.has(path[0]))?'mechanical-review':'unmapped';
}
const modes=new Set('add subtract multiply override upgrade downgrade remove'.split(' '));
const phases=new Set('applyAEs beforeDerived afterDerived beforeRoll'.split(' '));
const enumValue=(v,allowed)=>v===undefined?null:allowed.has(v)?v:'unmapped';
// Null path token means array index, distinct from every literal object key.
function pathsOf(raw){
 const paths=new Map(),stack=[[[],raw]];
 while(stack.length){
  const [path,v]=stack.pop();
  if(path.length)get(paths,JSON.stringify(path),()=>({path,types:new Set()})).types.add(v===null?'null':Array.isArray(v)?'array':typeof v);
  if(Array.isArray(v))for(const x of v)stack.push([[...path,null],x]);
  else if(v!==null&&typeof v==='object')for(const k of Object.keys(v))stack.push([[...path,k],v[k]]);
 }
 return [...paths.entries()].sort(([a],[b])=>cmp(a,b)).map(([,p])=>p);
}
function rootLookup(documents){
 const docs=new Map(),cache=new Map();
 for(const d of documents){if(docs.has(d.id))throw Error('Duplicate capability document '+d.id);docs.set(d.id,d);}
 return {docs,rootOf(id){
  const chain=[],seen=new Set();let cursor=id;
  while(!cache.has(cursor)){
   if(seen.has(cursor))throw Error('Cyclic capability ownership '+cursor);
   seen.add(cursor);const d=docs.get(cursor);if(!d)throw Error('Missing capability document '+cursor);
   chain.push(cursor);if(!d.parentId){cache.set(cursor,d);break;}cursor=d.parentId;
  }
  const root=cache.get(cursor);for(const x of chain)cache.set(x,root);return root;
 }};
}
// Compiler-shape gaps are separate from historical native translation
// blockers. A lowered row can still require prose, dependencies and native
// capabilities. Do not infer activation from this ranking.
function reviewShape(row){
 if(row.stages.translation==='disabled')return {status:'disabled',issues:[]};
 if(row.reviewOperation?.status==='lowered-review')return {status:'loweredReview',issues:[]};
 if(row.reviewOperation?.status==='blocked'){
  const issues=Array.isArray(row.reviewOperation.issues)?row.reviewOperation.issues.filter(x=>typeof x==='string'&&x.length):[];
  return {status:'blockedReview',issues:issues.length?[...new Set(issues)].sort(cmp):['blocked-review-unspecified']};
 }
 if(row.syntax?.code==='malformed-rule')return {status:'malformed',issues:['malformed-rule']};
 return {status:'noReviewAdapter',issues:['no-review-adapter']};
}
const shapeCounts=()=>({disabled:0,loweredReview:0,blockedReview:0,malformed:0,noReviewAdapter:0});
function addReviewShape(state,row,root,shape){
 state.counts[shape.status]++;
 if(shape.status==='disabled')return;
 const r=get(state.roots,root.id,()=>({root,activeOccurrences:0,lowered:0,issues:new Set()}));
 r.activeOccurrences++;
 if(shape.status==='loweredReview')r.lowered++;
 for(const reason of shape.issues){
  const key=JSON.stringify([row.key,reason]);
  r.issues.add(key);
  const issue=get(state.issues,key,()=>({key:row.key,reason,occurrences:0,roots:new Set(),lowRoots:new Set()}));
  issue.occurrences++;issue.roots.add(root.id);if(root.low===true)issue.lowRoots.add(root.id);
 }
}
function finishReviewShapes(state){
 const single=new Map();let allActiveRowsLoweredRoots=0,allActiveRowsLoweredLowRoots=0,blockedRoots=0,blockedLowRoots=0;
 for(const {root,activeOccurrences,lowered,issues} of state.roots.values()){
  if(activeOccurrences===lowered){allActiveRowsLoweredRoots++;allActiveRowsLoweredLowRoots+=Number(root.low===true);}
  else{blockedRoots++;blockedLowRoots+=Number(root.low===true);}
  if(issues.size===1){
   const entry=get(single,[...issues][0],()=>({roots:0,lowRoots:0}));
   entry.roots++;entry.lowRoots+=Number(root.low===true);
  }
 }
 return {scope:'declarative compiler review shape only; dependencies, prose, activation and native coverage remain separate',
  occurrenceCounts:state.counts,activeRoots:state.roots.size,allActiveRowsLoweredRoots,allActiveRowsLoweredLowRoots,blockedRoots,blockedLowRoots,
  blockers:[...state.issues.entries()].map(([id,g])=>({key:g.key,reason:g.reason,occurrences:g.occurrences,roots:g.roots.size,lowRoots:g.lowRoots.size,
   singleShapeIssueRoots:single.get(id)?.roots??0,singleShapeIssueLowRoots:single.get(id)?.lowRoots??0}))
   .sort((a,b)=>b.singleShapeIssueLowRoots-a.singleShapeIssueLowRoots||b.lowRoots-a.lowRoots||b.occurrences-a.occurrences||cmp(a.key,b.key)||cmp(a.reason,b.reason))};
}
export function buildCapabilityInventory(documents,occurrences,concepts=JSON.parse(fs.readFileSync(conceptFile,'utf8'))){
 const index=new Map();
 for(const c of concepts){if(index.has(c.id))throw Error('Duplicate master concept '+c.id);index.set(c.id,c);}
 for(const [,ids] of links)for(const id of ids.slice(1))if(!index.has(id))throw Error('Unknown master concept '+id);
 for(const [,mapping] of fieldLinks)for(const ids of Object.values(mapping))for(const id of ids)if(!index.has(id))throw Error('Unknown field master concept '+id);
 const {docs,rootOf}=rootLookup(documents),families=new Map(),roots=new Map(),ids=new Set();
 const reviewShapes={counts:shapeCounts(),roots:new Map(),issues:new Map()};
 for(const d of documents){
  const root=rootOf(d.id);
  if(!d.blockers?.length)continue;
  const state=get(roots,root.id,()=>({root,blockers:new Set()}));
  for(const b of d.blockers)state.blockers.add(b);
 }
 for(const row of occurrences){
  if(ids.has(row.id))throw Error('Duplicate capability occurrence '+row.id);ids.add(row.id);
  const doc=docs.get(row.sourceId),root=rootOf(row.sourceId);
  if(!doc.occurrenceIds?.includes(row.id))throw Error('Unowned capability occurrence '+row.id);
  const f=get(families,row.key,()=>({key:row.key,occurrences:0,disabled:0,malformed:0,loweredReview:0,roots:new Set(),lowRoots:new Set(),fields:new Map(),combinations:new Map(),reviewShapeCounts:shapeCounts()}));
  f.occurrences++;f.roots.add(root.id);if(root.low)f.lowRoots.add(root.id);
  f.disabled+=Number(row.stages.translation==='disabled');
  f.malformed+=Number(row.syntax?.code==='malformed-rule');
  f.loweredReview+=Number(row.reviewOperation?.status==='lowered-review');
  const shapeReview=reviewShape(row);f.reviewShapeCounts[shapeReview.status]++;addReviewShape(reviewShapes,row,root,shapeReview);
  const paths=pathsOf(row.raw);
  for(const p of paths){
   const field=get(f.fields,JSON.stringify(p.path),()=>({path:p.path,disposition:disposition(row.key,p.path),occurrences:0,loweredReview:0,disabled:0,types:new Set()}));
   field.occurrences++;field.loweredReview+=Number(row.reviewOperation?.status==='lowered-review');
   field.disabled+=Number(row.stages.translation==='disabled');for(const t of p.types)field.types.add(t);
  }
  const shape={paths:paths.map(p=>p.path),mode:enumValue(row.raw?.mode,modes),phase:enumValue(row.raw?.phase,phases),stage:row.stages.translation,reviewStatus:row.reviewOperation?.status??null};
  get(f.combinations,JSON.stringify(shape),()=>({...shape,occurrences:0})).occurrences++;
 }
 for(const d of documents)for(const id of d.occurrenceIds??[])if(!ids.has(id))throw Error('Missing capability occurrence '+id);
 const ranked=new Map();
 for(const {root,blockers} of roots.values())for(const reason of blockers){
  const b=get(ranked,reason,()=>({reason,roots:0,lowRoots:0,singleObservedBlockerRoots:0,singleObservedBlockerLowRoots:0}));
  b.roots++;b.lowRoots+=Number(root.low===true);
  if(blockers.size===1){b.singleObservedBlockerRoots++;b.singleObservedBlockerLowRoots+=Number(root.low===true);}
 }
 const output=[...families.values()].sort((a,b)=>cmp(a.key,b.key)).map(f=>{
  const [phase,...refs]=links.get(f.key)??[null];
  return {key:f.key,occurrences:f.occurrences,disabled:f.disabled,malformed:f.malformed,loweredReview:f.loweredReview,roots:f.roots.size,lowRoots:f.lowRoots.size,
   phaseCandidate:phase,mappingStatus:refs.length?'partial-review':'unmapped',reviewShapeCounts:f.reviewShapeCounts,
   concepts:refs.map(id=>({id,stage:index.get(id).stage,implementation:index.get(id).implementation??null})),
   fields:[...f.fields.entries()].sort(([a],[b])=>cmp(a,b)).map(([,p])=>({...p,types:[...p.types].sort(cmp),conceptCandidates:fieldConcepts(f.key,p.path).map(id=>({id,stage:index.get(id).stage}))})),
   combinations:[...f.combinations.entries()].sort(([a],[b])=>cmp(a,b)).map(([,c])=>c)};
 });
 return {schemaVersion:1,scope:'observed source census; no activation or prose certification',occurrences:ids.size,families:output,reviewShapes:finishReviewShapes(reviewShapes),
  rootBlockers:[...ranked.values()].sort((a,b)=>b.singleObservedBlockerLowRoots-a.singleObservedBlockerLowRoots||b.lowRoots-a.lowRoots||b.roots-a.roots||cmp(a.reason,b.reason)),blockedRoots:roots.size};
}
