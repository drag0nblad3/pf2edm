import {noteDivineHealing,noteMagicHealing,ownsMortalHealing} from '../rules/integration/divineHealing';
import {wieldedSheetItems} from '../rules/imports/wornItemModifiers';
import type {CastOption} from '../rules/spellcasting/castOptions';
import type {CharacterSheet,Combatant,ConditionInstance,ConsumableItem,DailyResources,SpellcasterProfile} from '../../types/pf2e';
import {canParticipate,challengeModifier,projectSessionParty} from './challengeChecks';
import {sessionVitality,sessionDeathMaximum,sessionRecoveryDc,projectSessionVitality,planSessionRecoveryRound,settleSessionHealing} from '../rules/integration/sessionVitality';
import {settleSheetDailyDying} from '../rules/integration/dailyOwnedResources';
import {resolveRecovery,type Vitality} from '../rules/effects/vitality';
import {resolveCheck,type DieRoller} from '../rules/resolution/checks';
import {conditionRestrictions} from '../rules/effects/conditions';
import {projectCombatConditions} from '../rules/integration/combatConditionProjection';
import {resolveEquipmentReference} from '../equipmentCompendium';
import {ensureCharacterInventory} from '../inventorySynthesis';
import {ordinaryCombatItems} from '../combatCarriedItems';
import {isOrdinaryHealingConsumable} from '../rules/integration/nativeHealingConsumable';
import {rollReviewedFormula} from '../rules/integration/reviewedPrimitiveValues';
import {exactConsumableUse,projectSessionConsumables} from './sessionConsumables';
import {oracleCurseHealingPenalty} from '../oracleClass';
import {versatileActorTraits,versatileHeritage,versatileHeritageAllowed} from '../../data/characterBuilder/versatileHeritages';
import {buildCastOptions} from '../spellcasting';
import {scrollCastOptions} from '../rules/spellcasting/scrollCasting';
import {ownsScrollThaumaturgy,sheetItemActivators} from '../rules/spellcasting/itemActivators';
import {lookupCompendiumSpell} from '../pf2eRulesCompendium';
import {planCastExecution} from '../rules/integration/spellCastResources';
import {rollSpellDisruption} from '../rules/integration/spellDisruption';
import {vitalSpellDice,vitalSpellMode,sorcerousPotency} from '../spellEffects';
import {ancestrySourceFacts} from '../characterSourceFacts';

type Conditions=Record<string,ConditionInstance[]>;
export type EmergencyAction={actorId:string;targetId:string;kind:'first-aid'|'dose'|'stabilize'|'heal'|'scroll';itemId?:string;rank?:number};
type State={party:readonly CharacterSheet[];hp:Record<string,number>;conditions:Conditions;heroPoints:Record<string,number>;used:Record<string,string[]>;casters?:Record<string,SpellcasterProfile[]>;daily?:Record<string,DailyResources>;/** Campaign time. */nowSeconds?:number};
const canonical=(s:string)=>s.toLowerCase().replace(/[’']/g,"'").trim();
const heldHands=(pc:CharacterSheet)=>ensureCharacterInventory(pc).filter(i=>i.carryState==='held').reduce((n,i)=>n+(i.hands??1),0);
export function canAssist(pc:CharacterSheet){
 const effects=projectCombatConditions({conditions:pc.persistentConditions??[]});
 return canParticipate(pc)&&!pc.persistentConditions?.some(c=>['Grabbed','Confused','Fleeing','Controlled','Blinded'].includes(c.name))&&!conditionRestrictions(effects,{id:'emergency-aid',traits:['manipulate']}).length;
}
export function emergencyFirstAidToolkit(pc:CharacterSheet){
 return ensureCharacterInventory(pc).some(i=>{
  if(i.quantity!==1||i.containerId||!['held','worn'].includes(i.carryState))return false;
  const source=resolveEquipmentReference(i.equipmentSourceId,[i.name],'equipment');
  return !!source&&canonical(source.n)==="healer's toolkit"&&(i.carryState==='held'||heldHands(pc)<2);
 });
}
const living=(pc:CharacterSheet)=>!pc.persistentConditions?.some(c=>c.name==='Dead')&&vitalSpellMode('heal',{
 traits:versatileActorTraits(pc.ancestry,pc.heritage,pc.ancestryTraits??ancestrySourceFacts(pc.ancestry)?.traits??[]),
 voidHealing:versatileHeritage(pc.heritage)?.voidHealing===true&&versatileHeritageAllowed(pc.ancestry,pc.heritage)
},true)==='heal';
const curseLoss=(target:CharacterSheet,conditions:readonly ConditionInstance[])=>oracleCurseHealingPenalty({conditions:[...conditions],level:target.level,className:target.className,playerSubclass:target.subclass,playerSpecials:target.specials,feats:target.feats,side:'pc'});
export const livingForHealing=living;
/** HP from the two-action Heal spell at this rank. A scroll adds none of the caster's own bonuses. */
export function rollHealSpell(actor:CharacterSheet,target:CharacterSheet,kind:CastOption['kind'],rank:number,roll:DieRoller,conditions=target.persistentConditions??[]):number{
 const own=kind==='scroll'?0:sorcerousPotency({...actor,side:'pc'},kind,rank)+Math.max(0,...wieldedSheetItems(actor.inventory).map(i=>i.healSpellBonus));
 return Math.max(0,rollReviewedFormula(vitalSpellDice({...actor,side:'pc'},'heal',rank),roll)+rank*8+own-curseLoss(target,conditions));
}
/** HP from an ordinary healing potion or elixir. */
export const rollHealingDose=(item:ConsumableItem&{healFormula:string},target:CharacterSheet,roll:DieRoller,conditions=target.persistentConditions??[]):number=>
 Math.max(0,rollReviewedFormula(item.healFormula,roll)-(item.category==='potion'?curseLoss(target,conditions):0));
/** Use current session preparations/repertoire, not the base character's
 * spell list. Ordinary two-action cantrips do not spend spell slots. */
function canCastAid(actor:CharacterSheet){
 if(actor.persistentConditions?.some(c=>['Fascinated','Raging','Dazzled'].includes(c.name)||c.name==='Slowed'&&(c.value??1)>=2))return false;
 return !conditionRestrictions(projectCombatConditions({conditions:actor.persistentConditions??[]}),{id:'cast-a-spell',traits:['concentrate','manipulate']}).length;
}
function stabilizeOptions(actor:CharacterSheet,casters:SpellcasterProfile[]|undefined){
 if(!casters||!canCastAid(actor))return [];
 return buildCastOptions({...actor,spellcasters:casters,focusSpells:[]}).filter(o=>{
  const sc=casters[o.casterIndex],sp=o.spell;
  if(!sc||!['divine','primal'].includes(sc.tradition)||!['prepared','spontaneous'].includes(sc.castingType))return false;
  if(sc.castingType==='prepared'&&!sc.preparedCantrips?.some(n=>canonical(n)==='stabilize'))return false;
  const known=sc.spells.filter(s=>canonical(s.name)==='stabilize');
  if(known.some(s=>s.ruleStatus==='custom'||s.publishedSpellSourceId&&s.publishedSpellSourceId!=='spells:SnjhtQYexDtNDdEg'))return false;
  return o.usable&&o.kind==='cantrip'&&!o.psiAmp&&!sp.isFocus&&!sp.isInnate&&sp.isCantrip&&sp.actions===2&&
   sp.publishedSpellSourceId==='spells:SnjhtQYexDtNDdEg'&&sp.ruleStatus==='resolved'&&!sp.manualOnly;
 });
}
/** Ranked Heal uses the ordinary two-action form against an assembled,
 * living ally. Rebuild exact resource plan from the live caster, including
 * the divine-font pool. No inferred daily preparation or bonded recall. */
function healPlan(actor:CharacterSheet,casters:SpellcasterProfile[]|undefined,key:string,rank:number){
 const source=lookupCompendiumSpell('Heal');
 if(!casters||!canCastAid(actor)||!source?.sourceId||source.r!==1||!Number.isSafeInteger(rank)||rank<1||rank>10)return;
 const plan=planCastExecution({...actor,spellcasters:casters,focusSpells:[]},{actorId:actor.id,optionKey:key,rank,actionCost:2});
 if(!plan.ok||!plan.resources.spellcasters)return;
 const {option,spell}=plan,sc=casters[option.casterIndex];
 if(!sc||!['divine','primal'].includes(sc.tradition)||!['prepared','spontaneous'].includes(option.kind)||option.bondedRecall||option.extraSlotSource||
    option.preparedPool==='curriculum'||spell.publishedSpellSourceId!==source.sourceId||spell.ruleStatus==='custom'||spell.manualOnly||
    spell.isFocus||spell.isInnate||spell.isCantrip||spell.rank!==rank||canonical(spell.name)!=='heal')return;
 const known=sc.spells.filter(s=>canonical(s.name)==='heal');
 if(known.some(s=>s.ruleStatus==='custom'||s.publishedSpellSourceId&&s.publishedSpellSourceId!==source.sourceId))return;
 if(option.kind==='prepared'&&!sc.preparedSlots?.[rank]?.some(slot=>!slot.expended&&!slot.curriculum&&
    Boolean(slot.font)===(option.preparedPool==='divine-font')&&canonical(slot.spellName??'')==='heal'))return;
 return plan;
}
function healOptions(actor:CharacterSheet,casters:SpellcasterProfile[]|undefined){
 if(!casters||!canCastAid(actor))return [];
 return buildCastOptions({...actor,spellcasters:casters,focusSpells:[]}).filter(o=>canonical(o.spell.name)==='heal').flatMap(o=>
  o.ranks.filter(r=>r.free>0).flatMap(r=>healPlan(actor,casters,o.key,r.rank)?[{key:o.key,rank:r.rank,font:o.preparedPool==='divine-font'}]:[]));
}
/** Scrolls of Heal this character can read and has a hand for. A thaumaturge reads one in its implement hand. */
function healScrolls(actor:CharacterSheet,casters:SpellcasterProfile[]|undefined,stock:CharacterSheet['consumables']){
 if(!canCastAid(actor))return [];
 const readers=[...(casters??actor.spellcasters),...sheetItemActivators(actor)],inventory=ensureCharacterInventory(actor),physical=ordinaryCombatItems(actor),seen=new Set<string>();
 return scrollCastOptions({...actor,spellcasters:readers,consumables:stock,carriedItems:physical}).flatMap(o=>{
  const item=stock.find(i=>i.id===o.scrollItemId),links=physical.filter(i=>i.consumableId===item?.id),row=inventory.find(i=>i.id===links[0]?.id);
  if(!item||seen.has(item.id)||canonical(o.spell.name)!=='heal'||o.spell.manualOnly||links.length!==1||links[0].initialContainerId||!row||
     row.carryState!=='held'&&(!links[0].drawAllowed||heldHands(actor)>=2&&!ownsScrollThaumaturgy({...actor,side:'pc'} as unknown as Combatant)))return [];
  seen.add(item.id);return [{item,option:o}];
 });
}
export function emergencyOptions(s:State):{action:EmergencyAction;label:string}[]{
 const live=projectSessionParty(s.party,s.hp,s.conditions),patients=live.filter(p=>p.currentHp===0&&!p.persistentConditions?.some(c=>c.name==='Dead'));
 return live.filter(canAssist).flatMap(actor=>{
  const stock=projectSessionConsumables(actor.consumables,s.used[actor.id]??[]);
  const physical=ordinaryCombatItems(actor),inventory=ensureCharacterInventory(actor);
  return patients.flatMap(patient=>{
   const rows:{action:EmergencyAction;label:string}[]=[];
   if(patient.persistentConditions?.some(c=>c.name==='Dying')&&emergencyFirstAidToolkit(actor)&&actor.skills?.medicine&&[0,2,4,6,8].includes(actor.skills.medicine.profRank))rows.push({action:{actorId:actor.id,targetId:patient.id,kind:'first-aid'},label:actor.name+' — First Aid for '+patient.name});
   if(living(patient)&&patient.persistentConditions?.some(c=>c.name==='Dying'))for(const spell of stabilizeOptions(actor,s.casters?.[actor.id])){
    rows.push({action:{actorId:actor.id,targetId:patient.id,kind:'stabilize',itemId:spell.key},label:actor.name+' — Stabilize '+patient.name});
   }
   if(living(patient))for(const spell of healOptions(actor,s.casters?.[actor.id])){
    rows.push({action:{actorId:actor.id,targetId:patient.id,kind:'heal',itemId:spell.key,rank:spell.rank},label:actor.name+' — Heal '+patient.name+' (rank '+spell.rank+(spell.font?', font':'')+')'});
   }
   if(living(patient))for(const {item} of healScrolls(actor,s.casters?.[actor.id],stock))rows.push({action:{actorId:actor.id,targetId:patient.id,kind:'scroll',itemId:item.id},label:actor.name+' — '+item.name+' on '+patient.name});
   if(living(patient)&&!patient.persistentConditions?.some(c=>c.name==='Sickened'))for(const item of stock){
    if(!isOrdinaryHealingConsumable(item)||item.infused||item.quickAlchemyExpiry||!Number.isSafeInteger(item.quantity)||!Number.isSafeInteger(item.usedThisSession)||item.usedThisSession<0||item.quantity<=item.usedThisSession||stock.filter(i=>i.id===item.id).length!==1)continue;
    const links=physical.filter(i=>i.consumableId===item.id),link=links[0];
    if(links.length!==1||link.initialContainerId)continue;
    const row=inventory.find(i=>i.id===link.id);
    if(!row||row.carryState!=='held'&&(!link.drawAllowed||heldHands(actor)>=2))continue;
    rows.push({action:{actorId:actor.id,targetId:patient.id,kind:'dose',itemId:item.id},label:actor.name+' — '+item.name+' for '+patient.name});
   }
   return rows;
  });
 });
}
/** Outside a hostile encounter the assembled party can reach one another.
 * One reviewed aid action per conscious helper per recovery round. Resolve
 * selected assistance first, then surviving patients' recovery checks.
 * No free magical cast, invented toolkit, packed item or unowned dose. */
export function planEmergencyRound(s:State,actions:readonly EmergencyAction[],heroic:readonly string[],roll:DieRoller){
 const options=emergencyOptions(s);
 if(new Set(actions.map(a=>a.actorId)).size!==actions.length||new Set(actions.map(a=>a.targetId)).size!==actions.length||actions.some(a=>!options.some(o=>o.action.actorId===a.actorId&&o.action.targetId===a.targetId&&o.action.kind===a.kind&&o.action.itemId===a.itemId&&o.action.rank===a.rank))||heroic.some(id=>actions.some(a=>a.targetId===id)))return;
 if(new Set(heroic).size!==heroic.length||heroic.some(id=>!s.party.some(pc=>pc.id===id&&s.hp[id]===0&&s.conditions[id]?.some(c=>c.name==='Dying')&&!s.conditions[id]?.some(c=>c.name==='Dead'))||!Number.isSafeInteger(s.heroPoints[id])||s.heroPoints[id]<1||s.heroPoints[id]>3))return;
 const hp={...s.hp},conditions={...s.conditions},used={...s.used},casters={...s.casters},daily={...s.daily},messages:string[]=[];
 // Check the complete chosen casting batch before consuming any randomness.
 const heals=new Map<string,NonNullable<ReturnType<typeof healPlan>>>();
 for(const action of actions.filter(a=>a.kind==='heal')){
  const actor=projectSessionParty(s.party,s.hp,s.conditions).find(p=>p.id===action.actorId)!;
  const plan=healPlan(actor,casters[actor.id],action.itemId??'',action.rank??0);
  if(!plan)return;
  heals.set(actor.id,plan);
 }
 for(const action of actions){
  const actor=projectSessionParty(s.party,s.hp,s.conditions).find(p=>p.id===action.actorId)!,target=s.party.find(p=>p.id===action.targetId)!;
  const before=sessionVitality(target,hp[target.id],conditions[target.id]??[]);
  let after:Vitality=before;
  const healedBy=(casterIndex:number)=>{if(after.hp>before.hp&&s.nowSeconds!==undefined&&s.party.some(ownsMortalHealing))daily[target.id]=(casters[actor.id]?.[casterIndex]?.tradition==='divine'?noteDivineHealing:noteMagicHealing)(daily[target.id]??target.daily,s.nowSeconds);};
  if(action.kind==='first-aid'){
   const dc=sessionRecoveryDc(target,before.dying)+5,check=resolveCheck({baseModifier:challengeModifier(actor,'medicine'),dc},roll);
   if(check.degree==='success'||check.degree==='criticalSuccess')after={...before,dying:0,wounded:before.wounded+1};
   else if(check.degree==='criticalFailure'){const maximum=sessionDeathMaximum(target),settled=settleSheetDailyDying(target,daily[target.id]??target.daily,before,resolveRecovery(before,'failure',maximum),maximum);after=settled.vitality;if(settled.daily)daily[target.id]=settled.daily;}
   messages.push(actor.name+' First Aid: '+check.total+' vs DC '+dc+' — '+check.degree);
  }else if(action.kind==='stabilize'){
   const spell=stabilizeOptions(actor,casters[actor.id]).find(o=>o.key===action.itemId)!.spell;
   if(!rollSpellDisruption({conditions:actor.persistentConditions??[]},spell,roll).success){
    messages.push(actor.name+' — Stabilize disrupted.');continue;
   }
   after={...before,dying:0,wounded:before.wounded+1};
   messages.push(actor.name+' casts Stabilize on '+target.name+'.');
  }else if(action.kind==='heal'){
   const plan=heals.get(actor.id)!;
   const rank=plan.spell.rank;
   casters[actor.id]=plan.resources.spellcasters!;
   // A disrupted cast still consumes its selected slot, just like combat.
   if(!rollSpellDisruption({conditions:actor.persistentConditions??[]},plan.spell,roll).success){
    messages.push(actor.name+' — Heal disrupted (rank '+rank+' expended).');continue;
   }
   const amount=rollHealSpell(actor,target,plan.option.kind,rank,roll,conditions[target.id]??[]);
   after=settleSessionHealing(before,amount,{side:'pc',carriedItems:ordinaryCombatItems(target)});
   healedBy(plan.option.casterIndex);
   messages.push(actor.name+' casts rank '+rank+' Heal on '+target.name+' ('+(after.hp-before.hp)+' HP).');
  }else if(action.kind==='scroll'){
   const {item,option}=healScrolls(actor,casters[actor.id],projectSessionConsumables(actor.consumables,used[actor.id]??[])).find(h=>h.item.id===action.itemId)!,rank=option.spell.rank;
   used[actor.id]=[...(used[actor.id]??[]),exactConsumableUse(item)];
   if(!rollSpellDisruption({conditions:actor.persistentConditions??[]},option.spell,roll).success){
    messages.push(actor.name+' — '+item.name+' disrupted and spent.');continue;
   }
   const amount=rollHealSpell(actor,target,'scroll',rank,roll,conditions[target.id]??[]);
   after=settleSessionHealing(before,amount,{side:'pc',carriedItems:ordinaryCombatItems(target)});
   healedBy(option.casterIndex);
   messages.push(actor.name+' reads '+item.name+' for '+target.name+' ('+(after.hp-before.hp)+' HP).');
  }else{
   const item=projectSessionConsumables(actor.consumables,used[actor.id]??[]).find(i=>i.id===action.itemId)!;
   if(!isOrdinaryHealingConsumable(item))throw Error('Invalid emergency dose');
   const amount=rollHealingDose(item,target,roll,conditions[target.id]??[]);
   after=settleSessionHealing(before,amount,{side:'pc',carriedItems:ordinaryCombatItems(target)});used[actor.id]=[...(used[actor.id]??[]),exactConsumableUse(item)];
   messages.push(actor.name+' administers '+item.name+' to '+target.name+' ('+(after.hp-before.hp)+' HP).');
  }
  hp[target.id]=after.dead?0:after.hp;conditions[target.id]=projectSessionVitality(conditions[target.id]??[],after);
 }
 const recovery=planSessionRecoveryRound(s.party,hp,conditions,s.heroPoints,heroic,roll,daily);
 if(!recovery&&!actions.length)return;
 return {hp,conditions:recovery?.conditions??conditions,heroPoints:recovery?.heroPoints??s.heroPoints,daily:recovery?.daily??daily,used,casters:s.casters?casters:undefined,messages:[...messages,...(recovery?.messages??[])]};
}
