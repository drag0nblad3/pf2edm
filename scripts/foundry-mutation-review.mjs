// Compiler diagnostics for typed mutation mapping priorities. Never traverses
// a runtime object or performs a mutation. Exact paths/modes are retained;
// grouping is a review convenience, not a native mapping or approval.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const literal=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const safe=x=>literal(x)&&x.split('.').every(k=>/^[A-Za-z0-9_-]+$/.test(k)&&!['__proto__','prototype','constructor'].includes(k));
const skills=new Set(['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']);
const saves=new Set(['fortitude','reflex','will']);
const armor=new Set(['unarmored','light','medium','heavy']);
const weapons=new Set(['unarmed','simple','martial','advanced']);
const numericAttributes=new Set(['ancestryhp','classhp','bonushp','bonusLevelhp']);
const itemGroups=new Map([
 ['traits','item-traits'],['other-tags','item-tags'],['description','item-description'],
 ['runes-striking','weapon-runes'],['runes-potency','equipment-runes'],['runes-resilient','armor-runes'],
 ['damage-dice-faces','weapon-damage'],['damage-dice-number','weapon-damage'],['damage-type','weapon-damage'],
 ['pd-recovery-dc','persistent-damage-recovery'],['ac-bonus','armor-shield-defense'],['hardness','item-durability'],
 ['hp-max','item-durability'],['bulk','item-bulk'],['range-increment','weapon-range'],['range-max','weapon-range']
]);
function actorAddress(path){
 if(!safe(path))return {family:'dynamic-or-invalid-path',shape:'unmapped'};
 const parts=path.split('.');
 if(parts.length===4&&parts[0]==='system'&&parts[3]==='rank'){
  if(parts[1]==='skills'&&skills.has(parts[2]))return {family:'skill-proficiency',shape:'rank',subject:parts[2]};
  if(parts[1]==='saves'&&saves.has(parts[2]))return {family:'save-proficiency',shape:'rank',subject:parts[2]};
 }
 if(parts.length===5&&parts[0]==='system'&&parts[1]==='proficiencies'&&parts[4]==='rank'){
  if(parts[2]==='defenses'&&armor.has(parts[3]))return {family:'armor-proficiency',shape:'rank',subject:parts[3]};
  if(parts[2]==='attacks'&&weapons.has(parts[3]))return {family:'weapon-proficiency',shape:'rank',subject:parts[3]};
 }
 if(path==='system.attributes.perception.rank'||path==='system.perception.rank')return {family:'perception-proficiency',shape:'rank'};
 if(parts.length===3&&parts[0]==='system'&&parts[1]==='attributes'&&numericAttributes.has(parts[2]))return {family:'hit-point-building',shape:'numeric',subject:parts[2]};
 if(path==='system.attributes.hp.max'||path==='system.attributes.hp.value')return {family:'hit-points',shape:'numeric'};
 if(path==='system.attributes.hp.negativeHealing')return {family:'healing-mode',shape:'boolean'};
 if(path==='system.attributes.flanking.canFlank')return {family:'flanking',shape:'boolean'};
 if(path==='system.attributes.reach.value'||path==='system.attributes.reach.manipulate')return {family:'reach',shape:'numeric'};
 if(path==='inventory.bulk.encumberedAfterAddend'||path==='inventory.bulk.maxAddend')return {family:'bulk-thresholds',shape:'numeric'};
 if(path.startsWith('system.attributes.shield.'))return {family:'shield-state',shape:'unmapped'};
 if(path.startsWith('system.build.languages.'))return {family:'language-building',shape:'unmapped'};
 if(path.startsWith('flags.system.')||path.startsWith('flags.pf2e.'))return {family:'source-specific-flags',shape:'unmapped'};
 return {family:'unmapped-actor-path',shape:'unmapped'};
}
const valueShape=(value,contextual)=>['unsupported-conditional','native-ternary'].includes(contextual?.nativeGrammar)?'conditional-expression':contextual?'arithmetic-expression':value===null?'null':Array.isArray(value)?'array':typeof value==='string'&&/[{}@]/.test(value)?'dynamic-string':typeof value;
export function describeMutation(row){
 const raw=row.raw;
 if(!raw||!['ActiveEffectLike','ItemAlteration'].includes(row.key)||row.stages.translation==='disabled')return null;
 const value=valueShape(raw.value,row.reviewOperation?.operation?.contextualNumbers?.value);
 const actor=row.key==='ActiveEffectLike';
 const address=actor?raw.path:raw.property;
 const shape=actor?actorAddress(address):{family:literal(address)?itemGroups.get(address)??'unmapped-item-property':'dynamic-or-invalid-property',shape:'unmapped'};
 // Candidate rank/boolean/numeric checks merely identify compatible literal
 // shapes for future mapping review. They do not assert upstream mode behavior.
 const modes=shape.shape==='rank'?['override','upgrade','downgrade']:shape.shape==='boolean'?['override']:shape.shape==='numeric'?['override','add','subtract','multiply','upgrade','downgrade']:[];
 const compatible=modes.includes(raw.mode)&&(shape.shape==='rank'?Number.isSafeInteger(raw.value)&&raw.value>=0&&raw.value<=4:shape.shape==='boolean'?typeof raw.value==='boolean':typeof raw.value==='number'&&Number.isFinite(raw.value));
 return {key:row.key,family:shape.family,expectedShape:shape.shape,address:typeof address==='string'?address:null,mode:typeof raw.mode==='string'?raw.mode:null,
  itemType:typeof raw.itemType==='string'?raw.itemType:null,phase:typeof raw.phase==='string'?raw.phase:null,priority:Number.isSafeInteger(raw.priority)?raw.priority:null,
  valueShape:value,...(shape.subject?{subject:shape.subject}:{}),mappingStatus:compatible?'literal-shape-review':'mapping-required',
  operationStatus:row.reviewOperation?.status??'blocked'};
}
export function summarizeMutations(documents,occurrences){
 const docs=new Map(documents.map(d=>[d.id,d]));
 const groups=new Map(),addresses=new Map();
 const rootOf=id=>{let d=docs.get(id);while(d?.parentId)d=docs.get(d.parentId);return d;};
 const record=(map,key,detail,row,root)=>{
  const g=map.get(key)??{...detail,occurrences:0,lowered:0,literalShapeReview:0,documents:new Set(),roots:new Set(),lowRoots:new Set(),modes:new Set(),valueShapes:new Set()};
  g.occurrences++;g.lowered+=Number(detail.operationStatus==='lowered-review');g.literalShapeReview+=Number(detail.mappingStatus==='literal-shape-review');
  g.documents.add(row.sourceId);if(root){g.roots.add(root.id);if(root.low)g.lowRoots.add(root.id);}
  g.modes.add(detail.mode);g.valueShapes.add(detail.valueShape);map.set(key,g);
 };
 for(const row of occurrences){
  const d=describeMutation(row);if(!d)continue;
  const root=rootOf(row.sourceId);
  record(groups,JSON.stringify([d.key,d.family]),d,row,root);
  record(addresses,JSON.stringify([d.key,d.address,d.itemType]),d,row,root);
 }
 const finish=(map,exact)=>[...map.values()].map(g=>({key:g.key,family:g.family,...(exact?{address:g.address,itemType:g.itemType}:{}),
  occurrences:g.occurrences,lowered:g.lowered,literalShapeReview:g.literalShapeReview,documents:g.documents.size,roots:g.roots.size,lowRoots:g.lowRoots.size,
  modes:[...g.modes].sort((a,b)=>cmp(String(a),String(b))),valueShapes:[...g.valueShapes].sort(cmp)})).sort((a,b)=>b.lowRoots-a.lowRoots||b.roots-a.roots||b.occurrences-a.occurrences||cmp(JSON.stringify(a),JSON.stringify(b)));
 return {scope:'mutation mapping review only; grouping does not authorize native paths, modes or ownership',families:finish(groups,false),addresses:finish(addresses,true)};
}
