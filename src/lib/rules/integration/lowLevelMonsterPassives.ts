import {strikeRiderMode} from './strikeSaveRider';
import {heldBy} from './conditionDependencies';
import {creatureDistanceFt,isNear} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import type {NumericModifier} from '../resolution/modifiers';
import type {Combatant,MapLightSource,GridTile,WeaponAttack} from '../../../types/pf2e';
import rawCreatureData from '../../../data/compendium/creatures.json';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';
import riderData from '../../../data/compendium/reviewed-enemy-strike-riders.json';

type PublishedPassiveSource={id:string;strikes?:readonly Pick<WeaponAttack,'id'|'name'|'isRanged'|'damageType'|'attackEffects'|'traits'|'rangeIncrementFt'|'reload'>[];abilities:readonly {name:string;action:string;actions:number|null;traits:readonly string[];text:string;slug?:string|null}[]};
const rawCreatures=rawCreatureData as unknown as readonly PublishedPassiveSource[];
const prefix='Published rule (manual unless separately automated): ';
const beetle='pathfinder-monster-core:E2XL2egIA3QaSDBM';
const beetleAuraId=beetle+'/item:JjOstNeMHauECGcr';
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>>;
function owns(a:Owner,id:string){
 const root=a.monsterSaveRoot;
 return a.side==='enemy'&&root?.parentId===id&&root.revision===catalog.revision&&root.actorId===a.id&&!!root.placementId&&root.placementId===a.sourceEnemyId;
}
export function isFlashBeetleRoot(id:string){return id===beetle;}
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
 const adjacent=state.filter(a=>a.id!==actor.id&&a.side===actor.side&&ownsMob(a)&&state.filter(b=>b.id===a.id).length===1&&isNear(actor,a,5));
 if(!adjacent.some((a,i)=>adjacent.slice(i+1).some(b=>isNear(a,b,5))))return [];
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
/** In Concert is independent of Resonance membership. The same published
 * Aid degree improvement is owned by each of the three elemental wisps. */
export function elementalWispAidDegree(actor:Combatant,degree:import('../../../types/pf2e').DegreeOfSuccess):import('../../../types/pf2e').DegreeOfSuccess{
 const row=resonanceSources.find(s=>s.root===actor.monsterSaveRoot?.parentId);
 if(!row||!owns(actor,row.root)||actor.defeated||actor.currentHp<=0)return degree;
 const abilities=actor.abilities?.filter(v=>v.name==='In Concert'||v.ruleSlug==='in-concert')??[];
 const article=row.element==='earth'?'an':'a';
 const text=`When ${article} ${row.element} wisp rolls a critical failure on a check to @UUID[Compendium.pf2e.actionspf2e.Item.Aid], they get a failure instead, and when they roll a success, they get a critical success instead.`;
 const a=abilities[0];
 if(abilities.length!==1||a.name!=='In Concert'||a.ruleSlug!=='in-concert'||a.type!=='passive'||a.actions!=='free'||a.description!==prefix+text||a.traits?.length!==0)return degree;
 return degree==='criticalFailure'?'failure':degree==='success'?'criticalSuccess':degree;
}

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
 if(!target.conditions.some(c=>c.name==='Grabbed'&&heldBy(c,actor.id)))return [];
 return [{source:row.id+'/rule:'+row.ruleIndex,type:'circumstance',value:row.value}];
}

/** Source-reviewed ordinary Strike riders. Each row is a complete local
 * damage clause from the pinned catalog; the shared damage planner handles
 * precision, typed packets and persistent damage (including critical rules).
 * Environmental contact damage is not a Strike and is not admitted here. */
type EnemyStrikeRiderProfile={
 root:string;item:string;name:string;text:string;traits:readonly string[];slug:string|null;
 weaponIds:readonly string[];attachment:string|null;type:string;category:'persistent'|'packet'|'precision';
 hit:string|null;crit:string|null;predicate:'always'|'holy'|'lower'|/** Drained, frightened or off-guard. */'weakened';/** Null when the source states no rule elements. */rules:unknown;
 /** The DC of First Aid for bleeding that is hard to stanch. */
 stanchDC?:number;
 magicalRanged?:true;
};
const enemyStrikeRiderProfiles=riderData.records as unknown as readonly EnemyStrikeRiderProfile[];
const activeEnemyStrikeRiders=new Map(enemyStrikeRiderProfiles.filter(row=>{
 const records=catalog.records.filter(r=>r.id===row.item&&r.parentId===row.root&&r.name===row.name&&r.actionType==='passive');
 const source=rawCreatures.find(c=>c.id===row.root);
 const abilities=source?.abilities.filter(a=>a.name===row.name&&a.action==='passive'&&a.actions===null&&a.text===row.text&&(a.slug??null)===row.slug&&JSON.stringify(a.traits)===JSON.stringify(row.traits))??[];
 return abilities.length===1&&(row.rules===null?!records.length:records.length===1&&JSON.stringify(records[0].rules)===JSON.stringify(row.rules));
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
export function publishedEnemyStrikeDamage(a:Combatant,w:WeaponAttack,t:Combatant,critical:boolean,offGuard=false){
 const mode=strikeRiderMode(a,w,t);
 if(mode)return {...mode.damage,category:'packet' as const};
 const row=ownedEnemyStrikeRider(a,w);
 if(!row||row.predicate==='holy'&&!t.traits?.some(v=>v.toLowerCase()==='holy')||
 row.predicate==='weakened'&&!offGuard&&!t.conditions.some(c=>['Drained','Frightened','Off-Guard'].includes(c.name)&&(c.value??1)>0)||
 row.predicate==='lower'&&(typeof a.zFt!=='number'||typeof t.zFt!=='number'||!Number.isFinite(a.zFt)||!Number.isFinite(t.zFt)||a.zFt<=t.zFt))return;
 const formula=critical?(row.crit??row.hit):row.hit;
 return formula?{formula,type:row.type,category:row.category,...(row.stanchDC===undefined?{}:{stanchDC:row.stanchDC})}:undefined;
}
/** A source-owned ranged damage rider whose published selected Strike is
 * explicitly magical. Preserve unknown ammunition/material facts, and do
 * not infer an active ritual from a generic magical trait. The Watchmage
 * enters combat with its 10-minute Eldritch Arms ritual already performed
 * on the exact source-selected shortbow; no combat action or spell slot
 * is spent, and no other weapon inherits its force rider. */
export function publishedEnemyMagicalRangedStrike(a:Combatant,w:WeaponAttack):boolean{
 const row=ownedEnemyStrikeRider(a,w);
 if(!row?.magicalRanged||!w.isRanged||w.propertyRunes.length||w.attackEffects?.length)return false;
 const source=rawCreatures.find(c=>c.id===row.root)?.strikes?.find(s=>s.id===w.id);
 return !!source&&source.isRanged&&source.traits.includes('magical')&&w.traits.includes('magical')&&
  JSON.stringify([...source.traits].sort())===JSON.stringify([...w.traits].sort())&&
  w.rangeIncrementFt===source.rangeIncrementFt&&w.reload===source.reload;
}
