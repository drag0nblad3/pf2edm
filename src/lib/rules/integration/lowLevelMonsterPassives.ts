import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import type {NumericModifier} from '../resolution/modifiers';
import type {Combatant,MapLightSource,GridTile,WeaponAttack} from '../../../types/pf2e';
import rawCreatureData from '../../../data/compendium/creatures.json';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';

type PublishedPassiveSource={id:string;strikes?:readonly Pick<WeaponAttack,'id'|'name'|'isRanged'|'damageType'|'attackEffects'>[];abilities:readonly {name:string;action:string;actions:number|null;traits:readonly string[];text:string;slug?:string|null}[]};
const rawCreatures=rawCreatureData as unknown as readonly PublishedPassiveSource[];
const prefix='Published rule (manual unless separately automated): ';
const beetle='pathfinder-monster-core:E2XL2egIA3QaSDBM';
const beetleAuraId=beetle+'/item:JjOstNeMHauECGcr';
const precisionSources=[
 {root:'pathfinder-monster-core:BIZfjoz8DZt75EDn',item:'D0BJOT03V2FE7mKT',text:'The kobold warrior deals an extra 1d4 precision damage to off-guard creatures.'},
 {root:'pathfinder-monster-core-2:WzHEogHdIeOWUnfe',item:'i0dd7k6Pr2nbNUtx',text:"A raven's Strikes deal an additional 1d4 precision damage to @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] creatures."},
] as const;
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>>;
function owns(a:Owner,id:string){
 const root=a.monsterSaveRoot;
 return a.side==='enemy'&&root?.parentId===id&&root.revision===catalog.revision&&root.actorId===a.id&&!!root.placementId&&root.placementId===a.sourceEnemyId;
}
export function isLowLevelPrecisionRoot(id:string){return precisionSources.some(s=>s.root===id);}
export function isFlashBeetleRoot(id:string){return id===beetle;}
export function reviewedLowLevelPrecision(a:Owner):boolean{
 const row=precisionSources.find(s=>s.root===a.monsterSaveRoot?.parentId);
 if(!row||!owns(a,row.root))return false;
 const records=catalog.records.filter(r=>r.parentId===row.root&&r.id===row.root+'/item:'+row.item&&r.name==='Sneak Attack'&&r.actionType==='passive');
 const rules=[{category:'precision',diceNumber:1,dieSize:'d4',key:'DamageDice',predicate:['target:condition:off-guard'],selector:'strike-damage'},{key:'RollOption',label:'PF2E.SpecificRule.TOTMToggle.OffGuard',option:'target:condition:off-guard',toggleable:'totm'}];
 if(records.length!==1||JSON.stringify(records[0].rules)!==JSON.stringify(rules))return false;
 const abilities=a.abilities?.filter(v=>v.name==='Sneak Attack'||v.ruleSlug==='sneak-attack')??[];
 return abilities.length===1&&abilities[0].name==='Sneak Attack'&&abilities[0].ruleSlug==='sneak-attack'&&abilities[0].type==='passive'&&abilities[0].actions==='free'&&abilities[0].traits?.length===0&&abilities[0].description===prefix+row.text;
}
/** Pinned Flash Beetle TokenLight JjOstNeMHauECGcr. Passive live
 * emission only; the 24-hour Light Flash expenditure is not yet admitted. */
export function reviewedFlashBeetleGlow(a:Combatant):boolean{
 if(!owns(a,beetle)||a.defeated||a.currentHp<=0)return false;
 const rows=a.abilities?.filter(v=>v.name==='Luminescent Aura'||v.ruleSlug==='luminescent-aura')??[];
 return rows.length===1&&rows[0].name==='Luminescent Aura'&&rows[0].type==='passive'&&rows[0].actions==='free'&&JSON.stringify([...(rows[0].traits??[])].sort())===JSON.stringify(['aura','light'])&&rows[0].description===prefix+"10 feet.\n\nThe flash beetle's bioluminescent organs fill the area with bright light.";
}
export function flashBeetleLights(state:readonly Combatant[]):MapLightSource[]{
 return state.filter(reviewedFlashBeetleGlow).map(a=>({id:'reviewed-flash-beetle:'+a.id,label:'Luminescent Aura',x:a.x,y:a.y,brightRadiusFt:10,dimRadiusFt:10,attachedToCombatantId:a.id}));
}

const commonerRoot='pathfinder-npc-core:APn9B54hhRtr0oCQ';
const mobId=commonerRoot+'/item:T3ZpHsIT64RGyhT0';
export function isCommonerMobRoot(id:string){return id===commonerRoot;}
const mobRows=catalog.records.filter(r=>r.id===mobId&&r.parentId===commonerRoot&&r.name==='Power of the Mob'&&r.actionType==='passive');
const mobRules=[{key:'RollOption',option:'power-of-the-mob',toggleable:true},{key:'FlatModifier',predicate:['action:shove','power-of-the-mob'],selector:'athletics',type:'circumstance',value:1},{key:'FlatModifier',predicate:['power-of-the-mob'],selector:['attack','damage'],type:'circumstance',value:1}];
function ownsMob(a:Combatant){
 if(!owns(a,commonerRoot)||a.defeated||a.currentHp<=0||mobRows.length!==1||JSON.stringify(mobRows[0].rules)!==JSON.stringify(mobRules))return false;
 const rows=a.abilities?.filter(v=>v.name==='Power of the Mob'||v.ruleSlug==='power-of-the-mob')??[];
 return rows.length===1&&rows[0].name==='Power of the Mob'&&rows[0].actions==='free'&&rows[0].type==='passive'&&rows[0].traits?.length===0&&rows[0].description===prefix+'When three or more commoners are adjacent to each other, each commoner gets a +1 circumstance bonus to Athletics checks to [[/act shove]], attack rolls, and damage rolls.';
}
/** Ordinary adjacent cohort: each participant belongs to a mutually
 * adjacent triangle of distinct, living, source-owned allied commoners.
 * Do not count a distant connected chain or a generic creature name. */
export function commonerMobModifiers(actor:Combatant,state:readonly Combatant[],selector:'attack'|'damage'|'athletics',action?:string):NumericModifier[]{
 if(!ownsMob(actor)||selector==='athletics'&&action!=='shove'||state.filter(a=>a.id===actor.id).length!==1)return [];
 const adjacent=state.filter(a=>a.id!==actor.id&&a.side===actor.side&&ownsMob(a)&&state.filter(b=>b.id===a.id).length===1&&creatureDistanceFt(actor,a)<=5);
 if(!adjacent.some((a,i)=>adjacent.slice(i+1).some(b=>creatureDistanceFt(a,b)<=5)))return [];
 return [{source:mobId+(selector==='athletics'?'/rule:1':'/rule:2'),type:'circumstance',value:1}];
}

// Pinned Monster Core 2 Aura occurrences; linked effect bestiary-effects:1dwMVgBHfT4qO4OS.
// The selected element is fixed by the aura's source trait, not a user choice.
const resonanceSources=[
 {root:'pathfinder-monster-core-2:5YmEdbkqk1IYWL7B',item:'MmTDNtUzktFJqpsO',element:'earth'},
 {root:'pathfinder-monster-core-2:micllXbcz1eBcAoz',item:'F4EVIzNsRZf5yXqZ',element:'fire'},
 {root:'pathfinder-monster-core-2:PV8ex8ivTfD7bzEP',item:'NBlrUeuztwcpel2z',element:'water'},
] as const;
export const isElementalResonanceRoot=(id:string)=>resonanceSources.some(s=>s.root===id);
function ownedResonance(a:Combatant){
 const row=resonanceSources.find(s=>s.root===a.monsterSaveRoot?.parentId);
 if(!row||!owns(a,row.root)||a.defeated||a.currentHp<=0)return;
 const abilities=a.abilities?.filter(v=>v.name==='Resonance'||v.ruleSlug==='resonance')??[];
 const text=`30 feet. All wisps vibrate at a frequency attuned to their element, resonating with and empowering all creatures and effects sharing that trait.\n\nA creature in the area gains a +1 status bonus to attack and damage rolls for effects with the ${row.element} trait; a creature with the elemental and ${row.element} traits gains this bonus to all attack and damage rolls.`;
 if(abilities.length!==1||abilities[0].name!=='Resonance'||abilities[0].type!=='passive'||abilities[0].actions!=='free'||abilities[0].description!==prefix+text||JSON.stringify([...(abilities[0].traits??[])].sort())!==JSON.stringify(['aura',row.element].sort()))return;
 return row;
}
/** Live linked-aura modifier: compute membership from current footprints and
 * line of effect, then use the normal status stack. Both sides qualify; an
 * elemental matching the aura does not need the element on its Strike.
 * The effect's conditional spell branches can reuse this contribution when
 * those callers supply their exact cast traits and battlefield geometry. */
export function elementalResonanceModifiers(recipient:Combatant,state:readonly Combatant[],effectTraits:readonly string[],tileMap:Map<string,GridTile>|undefined):NumericModifier[]{
 if(!tileMap||recipient.defeated||recipient.currentHp<=0||state.filter(a=>a.id===recipient.id).length!==1)return [];
 const traits=new Set((recipient.traits??[]).map(t=>t.toLowerCase()));
 const actionTraits=new Set(effectTraits.map(t=>t.toLowerCase()));
 const result:NumericModifier[]=[];
 for(const a of state){
  const row=ownedResonance(a);
  if(!row||state.filter(x=>x.id===a.id).length!==1||(!actionTraits.has(row.element)&&!(traits.has('elemental')&&traits.has(row.element)))||creatureDistanceFt(a,recipient)>30||a.id!==recipient.id&&checkCreatureLine(a,recipient,tileMap,30).blocked)continue;
  result.push({source:row.root+'/item:'+row.item+':'+a.id,type:'status',value:1});
 }
 return result;
}

/** A published Mauler is an ordinary typed Strike damage modifier, not a
 * free damage rider. The hold must belong to the attacking creature.
 * Admit the complete two-element toggle + modifier (or direct predicate)
 * only where the pinned source also specifies the attacker's own Grab. */
const maulerSources=new Map<string,{id:string;text:string;value:number;ruleIndex:number}>();
for(const row of catalog.records){
 if(row.name!=='Mauler'||row.actionType!=='passive'||row.level>4)continue;
 const source=rawCreatures.find(c=>c.id===row.parentId);
 const abilities=source?.abilities.filter(a=>a.name==='Mauler'&&a.action==='passive'&&a.actions===null&&!a.traits.length)??[];
 if(abilities.length!==1)continue;
 const ability=abilities[0];
 const match=ability.text.match(/^The [\w ]+ gains a \+([1-9]\d*) circumstance bonus to damage rolls against creatures (?:it has|they have) @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Grabbed\]\.$/);
 if(!match)continue;
 const value=Number(match[1]);
 const rules=row.rules as readonly Record<string,unknown>[];
 const flat=(predicate:string)=>({key:'FlatModifier',predicate:[predicate],selector:'strike-damage',type:'circumstance',value});
 const toggle={domain:'damage',key:'RollOption',option:'mauler',toggleable:true};
 const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
 const ruleIndex=rules.findIndex(r=>same(r,flat('mauler'))||same(r,flat('target:condition:grabbed')));
 if(ruleIndex<0||!(rules.length===1&&same(rules[ruleIndex],flat('target:condition:grabbed'))||rules.length===2&&same(rules[ruleIndex],flat('mauler'))&&same(rules[1-ruleIndex],toggle)))continue;
 maulerSources.set(row.parentId,{id:row.id,text:ability.text,value,ruleIndex});
}
export const isPublishedMaulerRoot=(id:string)=>maulerSources.has(id);
export function maulerDamageModifiers(actor:Combatant,target:Combatant):NumericModifier[]{
 const row=maulerSources.get(actor.monsterSaveRoot?.parentId??'');
 if(!row||!owns(actor,actor.monsterSaveRoot!.parentId)||actor.defeated||actor.currentHp<=0||actor.id===target.id||target.defeated||target.currentHp<=0)return [];
 const abilities=actor.abilities?.filter(a=>a.name==='Mauler'||a.ruleSlug==='mauler')??[];
 if(abilities.length!==1||abilities[0].name!=='Mauler'||abilities[0].type!=='passive'||abilities[0].actions!=='free'||abilities[0].traits?.length!==0||abilities[0].description!==prefix+row.text)return [];
 if(!target.conditions.some(c=>c.name==='Grabbed'&&c.sourceId===actor.id))return [];
 return [{source:row.id+'/rule:'+row.ruleIndex,type:'circumstance',value:row.value}];
}

/** Source-origin traits are not effect/weapon traits. Compile the complete
 * single FlatModifier on empty-text defense entries, distinguishing origin
 * from explicitly known effect traits, only for the defense
 * selectors supported by the shared AC and actual save readers. */
type OriginDefense={id:string;name:string;slug:string|null;selectors:string[];trait:string;scope:'origin'|'effect';type:NumericModifier['type'];value:number};
const originDefenses=new Map<string,OriginDefense[]>();
for(const row of catalog.records){
 if(row.level>4||row.actionType!=='passive'||row.rules.length!==1)continue;
 const r=row.rules[0] as Record<string,unknown>;
 const selectors=typeof r.selector==='string'?[r.selector]:Array.isArray(r.selector)?r.selector:[];
 const p=Array.isArray(r.predicate)&&r.predicate.length===1?r.predicate[0]:undefined;
 if(r.key!=='FlatModifier'||!selectors.length||!selectors.every(s=>['ac','saving-throw','fortitude','reflex','will'].includes(s))||typeof p!=='string'||!/^(?:origin:trait:(?:unholy|trap)|(?:item:trait:)?trap|poison)$/.test(p)||!Number.isSafeInteger(r.value)||typeof r.value!=='number'||r.value<=0)continue;
 if(Object.keys(r).some(k=>!['key','predicate','selector','type','value'].includes(k)))continue;
 // Typed single-selector effect saves already have a production reader.
 const scope=p.startsWith('origin:trait:')?'origin':'effect';
 if(scope==='effect'&&typeof r.selector==='string'&&r.selector!=='ac'&&r.type!==undefined)continue;
 const type=r.type??'untyped';
 if(type!=='status'&&type!=='circumstance'&&type!=='item'&&type!=='untyped')continue;
 const source=rawCreatures.find(c=>c.id===row.parentId);
 const entries=source?.abilities.filter(a=>a.name===row.name&&a.action==='passive'&&a.actions===null&&a.text===''&&!a.traits.length&&(a.slug??null)===row.slug)??[];
 if(entries.length!==1)continue;
 const rows=originDefenses.get(row.parentId)??[];
 rows.push({id:row.id,name:row.name,slug:row.slug,selectors,trait:p.replace(/^(?:origin|item):trait:/,''),scope,type,value:r.value});
 originDefenses.set(row.parentId,rows);
}
export const isPublishedOriginDefenseRoot=(id:string)=>originDefenses.has(id);
export function monsterOriginDefenseModifiers(actor:Combatant,selector:'ac'|'fortitude'|'reflex'|'will',originTraits?:readonly string[],effectTraits?:readonly string[]):NumericModifier[]{
 const root=actor.monsterSaveRoot;
 if(!root||!owns(actor,root.parentId))return [];
 const origin=new Set((originTraits??[]).map(t=>t.trim().toLowerCase()));
 const effect=new Set((effectTraits??[]).map(t=>t.trim().toLowerCase()));
 return (originDefenses.get(root.parentId)??[]).flatMap(row=>{
  if(!(row.scope==='origin'?origin:effect).has(row.trait)||!(row.selectors.includes(selector)||selector!=='ac'&&row.selectors.includes('saving-throw')))return [];
  const owned=actor.abilities?.filter(a=>a.name===row.name)??[];
  const slug=row.slug??row.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
  if(owned.length!==1||owned[0].ruleSlug!==slug||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].traits?.length!==0||owned[0].description!==prefix+row.name)return [];
  return [{source:row.id+'/rule:0',type:row.type,value:row.value}];
 });
}

/** Source-reviewed ordinary Strike riders. Each row is a complete local
 * damage clause from the pinned catalog; the shared damage planner handles
 * precision, typed packets and persistent damage (including critical rules).
 * Environmental contact damage is not a Strike and is not admitted here. */
type EnemyStrikeRiderProfile={
 root:string;item:string;name:string;text:string;traits:readonly string[];slug:string|null;
 weaponIds:readonly string[];attachment:string|null;type:string;category:'persistent'|'packet'|'precision';
 hit:string|null;crit:string|null;predicate:'always'|'frightened'|'holy'|'lower';rules:unknown;
};
const enemyStrikeRiderProfiles:readonly EnemyStrikeRiderProfile[]=[
 {"root":"pathfinder-monster-core-2:Mlgww6QXZoJt4WLF","item":"pathfinder-monster-core-2:Mlgww6QXZoJt4WLF/item:jbr96K1nUWH5n0Yo","name":"Tearing Clutch","text":"The terror bird's powerful beak can tear through flesh. On a successful beak Strike, the target takes 1 persistent bleed damage. This bleed damage increases to 1d4 on a critical hit.","traits":[],"slug":null,"weaponIds":["rYCvuKyiMCL4Lrj2"],"attachment":"tearing-clutch","type":"bleed","category":"persistent","hit":"1","crit":"1d4","predicate":"always","rules":[{"damageCategory":"persistent","damageType":"bleed","hideIfDisabled":true,"key":"FlatModifier","predicate":[{"not":"check:outcome:critical-success"}],"selector":"beak-damage","value":1},{"critical":true,"damageType":"bleed","diceNumber":1,"dieSize":"d4","key":"DamageDice","selector":"beak-damage"}]},
 {"root":"pathfinder-monster-core-2:kU4QpEUIx4R1sF5K","item":"pathfinder-monster-core-2:kU4QpEUIx4R1sF5K/item:Xczpw0gC8HweszgO","name":"Tearing Clutch","text":"The terror shrike's powerful beak can tear through flesh. On a successful beak Strike, the target takes 1 persistent bleed damage. This bleed damage increases to 1d8 on a critical hit.","traits":[],"slug":null,"weaponIds":["Ptdsq6rniZiGBMZL"],"attachment":"tearing-clutch","type":"bleed","category":"persistent","hit":"1","crit":"1d8","predicate":"always","rules":[{"damageCategory":"persistent","damageType":"bleed","hideIfDisabled":true,"key":"FlatModifier","predicate":[{"not":"check:outcome:critical-success"}],"selector":"beak-damage","value":1},{"critical":true,"damageType":"bleed","diceNumber":1,"dieSize":"d8","key":"DamageDice","selector":"beak-damage"}]},
 {"root":"pathfinder-monster-core:OoUrk7aHE5wq9nLs","item":"pathfinder-monster-core:OoUrk7aHE5wq9nLs/item:xdQJFj57QglkQXeG","name":"Vicious Criticals","text":"A pusk makes the most of any weakness it finds. Whenever a pusk scores a critical hit with its claw Strike, the target takes an additional 1d6 persistent bleed damage.","traits":[],"slug":null,"weaponIds":["wncZzBRw5mBr1I3b"],"attachment":null,"type":"bleed","category":"persistent","hit":null,"crit":"1d6","predicate":"always","rules":[{"critical":true,"damageType":"bleed","diceNumber":1,"dieSize":"d6","key":"DamageDice","selector":"claw-damage"}]},
 {"root":"pathfinder-monster-core-2:UfiWHXnDg13Gqyyu","item":"pathfinder-monster-core-2:UfiWHXnDg13Gqyyu/item:AJK2FzoU6wIUxE43","name":"Flaming Shroud","text":"A flaming skull is shrouded in hideous flames. It deals @Damage[1d6[fire]] damage to any unattended item it touches and on a forehead Strike. On a critical hit with a Strike, the target catches fire, taking @Damage[1d4[persistent,fire]].","traits":[],"slug":null,"weaponIds":["AmUgwUNSujKkZSco","pmhHWb3PBr7rQpE5"],"attachment":null,"type":"fire","category":"persistent","hit":null,"crit":"1d4","predicate":"always","rules":[{"category":"persistent","critical":true,"damageType":"fire","diceNumber":1,"dieSize":"d4","key":"DamageDice","selector":"strike-damage"}]},
 {"root":"pathfinder-monster-core:2p7MEk4SdXfLbzxO","item":"pathfinder-monster-core:2p7MEk4SdXfLbzxO/item:oYtncLyCKuBAQThk","name":"Clawing Fear","text":"The scarecrow's strikes deal an additional 1d6 mental damage to @UUID[Compendium.pf2e.conditionitems.Item.Frightened] creatures.","traits":[],"slug":"clawing-fear","weaponIds":["cS4RQnXm1y1xugCt"],"attachment":"clawing-fear","type":"mental","category":"packet","hit":"1d6","crit":null,"predicate":"frightened","rules":[{"key":"RollOption","label":"PF2E.SpecificRule.TOTMToggle.Frightened","option":"target:condition:frightened","toggleable":"totm"},{"damageType":"mental","diceNumber":1,"dieSize":"d6","key":"DamageDice","predicate":["target:condition:frightened"],"selector":"strike-damage"}]},
 {"root":"pathfinder-monster-core:oNR29GreK0AxLucN","item":"pathfinder-monster-core:oNR29GreK0AxLucN/item:VXQuJ8bq1mVA48Xh","name":"Heretic's Smite","text":"While wielding the favored weapon of its former deity (such as a dagger for an ex-Pharasmin herexen), the herexen's Strikes deal an additional 1d6 spirit damage to creatures with the holy trait.","traits":["divine"],"slug":"heretics-smite","weaponIds":["v9Q0Mz13HzloiDTp"],"attachment":"heretics-smite","type":"spirit","category":"packet","hit":"1d6","crit":null,"predicate":"holy","rules":[{"key":"RollOption","label":"PF2E.NPCAbility.Herexen.HereticSmite","option":"heretics-smite","toggleable":true,"value":true},{"damageType":"spirit","diceNumber":1,"dieSize":"d6","key":"DamageDice","predicate":["heretics-smite","target:trait:holy"],"selector":"strike-damage"}]},
 {"root":"pathfinder-npc-core:hBSGQAonirqUAHCP","item":"pathfinder-npc-core:hBSGQAonirqUAHCP/item:YjVrG3qZDlrZl7bw","name":"Death from Above","text":"The rigger deals an additional 1d4 precision damage to any creature at a lower elevation than themself.","traits":[],"slug":null,"weaponIds":["JVuhWGA9AXWasDvB","6eWqIosvt938zvuQ"],"attachment":null,"type":"precision","category":"precision","hit":"1d4","crit":null,"predicate":"lower","rules":[{"key":"RollOption","option":"death-from-above","toggleable":true},{"category":"precision","diceNumber":1,"dieSize":"d4","key":"DamageDice","predicate":["death-from-above"],"selector":"strike-damage"}]}
];
const activeEnemyStrikeRiders=new Map(enemyStrikeRiderProfiles.filter(row=>{
 const records=catalog.records.filter(r=>r.id===row.item&&r.parentId===row.root&&r.name===row.name&&r.actionType==='passive');
 const source=rawCreatures.find(c=>c.id===row.root);
 const abilities=source?.abilities.filter(a=>a.name===row.name&&a.action==='passive'&&a.actions===null&&a.text===row.text&&(a.slug??null)===row.slug&&JSON.stringify(a.traits)===JSON.stringify(row.traits))??[];
 return records.length===1&&abilities.length===1&&JSON.stringify(records[0].rules)===JSON.stringify(row.rules);
}).map(row=>[row.root,row]));
export const isPublishedEnemyStrikeRiderRoot=(id:string)=>activeEnemyStrikeRiders.has(id);
function ownedEnemyStrikeRider(a:Combatant,w:WeaponAttack):EnemyStrikeRiderProfile|undefined{
 const row=activeEnemyStrikeRiders.get(a.monsterSaveRoot?.parentId??'');
 if(!row||!owns(a,row.root)||!row.weaponIds.includes(w.id)||a.weapons.filter(v=>v.id===w.id).length!==1)return;
 const owned=a.abilities?.filter(v=>v.name===row.name)??[];
 const slug=row.slug??row.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
 if(owned.length!==1||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].ruleSlug!==slug||owned[0].description!==prefix+row.text||JSON.stringify(owned[0].traits??[])!==JSON.stringify(row.traits))return;
 const source=rawCreatures.find(c=>c.id===row.root)?.strikes?.find(s=>s.id===w.id);
 if(!source||w.name!==source.name||w.isRanged!==source.isRanged||w.damageType!==source.damageType||JSON.stringify(w.attackEffects??[])!==JSON.stringify(source.attackEffects??[]))return;
 return row;
}
/** Admission is independent of whether the target matches the rider. A
 * supported conditional attachment is legal even if it contributes zero. */
export function publishedEnemyStrikeAttachment(a:Combatant,w:WeaponAttack):boolean{
 const row=ownedEnemyStrikeRider(a,w);
 return !!row?.attachment&&w.attackEffects?.length===1&&w.attackEffects[0]===row.attachment;
}
export function publishedEnemyStrikeDamage(a:Combatant,w:WeaponAttack,t:Combatant,critical:boolean){
 const row=ownedEnemyStrikeRider(a,w);
 if(!row||row.predicate==='frightened'&&!t.conditions.some(c=>c.name==='Frightened'&&(c.value??1)>0)||
 row.predicate==='holy'&&!t.traits?.some(v=>v.toLowerCase()==='holy')||
 row.predicate==='lower'&&(typeof a.zFt!=='number'||typeof t.zFt!=='number'||!Number.isFinite(a.zFt)||!Number.isFinite(t.zFt)||a.zFt<=t.zFt))return;
 const formula=critical?(row.crit??row.hit):row.hit;
 return formula?{formula,type:row.type,category:row.category}:undefined;
}
