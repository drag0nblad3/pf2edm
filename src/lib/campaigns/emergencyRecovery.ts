import type {CharacterSheet,ConditionInstance,SpellcasterProfile} from '../../types/pf2e';
import {canParticipate,challengeModifier,projectSessionParty} from './challengeChecks';
import {sessionVitality,sessionDeathMaximum,sessionRecoveryDc,projectSessionVitality,planSessionRecoveryRound} from '../rules/integration/sessionVitality';
import {healHp,resolveRecovery,type Vitality} from '../rules/effects/vitality';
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
import {versatileHeritage,versatileHeritageAllowed} from '../../data/characterBuilder/versatileHeritages';
import {buildCastOptions} from '../spellcasting';

type Conditions=Record<string,ConditionInstance[]>;
export type EmergencyAction={actorId:string;targetId:string;kind:'first-aid'|'dose'|'stabilize';itemId?:string};
type State={party:readonly CharacterSheet[];hp:Record<string,number>;conditions:Conditions;heroPoints:Record<string,number>;used:Record<string,string[]>;casters?:Record<string,SpellcasterProfile[]>};
const canonical=(s:string)=>s.toLowerCase().replace(/[’']/g,"'").trim();
const heldHands=(pc:CharacterSheet)=>ensureCharacterInventory(pc).filter(i=>i.carryState==='held').reduce((n,i)=>n+(i.hands??1),0);
function canAssist(pc:CharacterSheet){
 const effects=projectCombatConditions({conditions:pc.persistentConditions??[]});
 return canParticipate(pc)&&!pc.persistentConditions?.some(c=>['Grabbed','Confused','Fleeing','Controlled','Blinded'].includes(c.name))&&!conditionRestrictions(effects,{id:'emergency-aid',traits:['manipulate']}).length;
}
function toolkit(pc:CharacterSheet){
 return ensureCharacterInventory(pc).some(i=>{
  if(i.quantity!==1||i.containerId||!['held','worn'].includes(i.carryState))return false;
  const source=resolveEquipmentReference(i.equipmentSourceId,[i.name],'equipment');
  return !!source&&canonical(source.n)==="healer's toolkit"&&(i.carryState==='held'||heldHands(pc)<2);
 });
}
const living=(pc:CharacterSheet)=>!pc.persistentConditions?.some(c=>c.name==='Dead')&&!(versatileHeritage(pc.heritage)?.voidHealing===true&&versatileHeritageAllowed(pc.ancestry,pc.heritage));
/** Use current session preparations/repertoire, not the base character's
 * spell list. Ordinary two-action cantrips do not spend spell slots. */
function stabilizeOptions(actor:CharacterSheet,casters:SpellcasterProfile[]|undefined){
 if(!casters||actor.persistentConditions?.some(c=>c.name==='Slowed'&&(c.value??1)>=2))return [];
 const effects=projectCombatConditions({conditions:actor.persistentConditions??[]});
 if(conditionRestrictions(effects,{id:'cast-a-spell',traits:['concentrate','manipulate']}).length)return [];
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
export function emergencyOptions(s:State):{action:EmergencyAction;label:string}[]{
 const live=projectSessionParty(s.party,s.hp,s.conditions),patients=live.filter(p=>p.currentHp===0&&!p.persistentConditions?.some(c=>c.name==='Dead'));
 return live.filter(canAssist).flatMap(actor=>{
  const stock=projectSessionConsumables(actor.consumables,s.used[actor.id]??[]);
  const physical=ordinaryCombatItems(actor),inventory=ensureCharacterInventory(actor);
  return patients.flatMap(patient=>{
   const rows:{action:EmergencyAction;label:string}[]=[];
   if(patient.persistentConditions?.some(c=>c.name==='Dying')&&toolkit(actor)&&actor.skills?.medicine&&[0,2,4,6,8].includes(actor.skills.medicine.profRank))rows.push({action:{actorId:actor.id,targetId:patient.id,kind:'first-aid'},label:actor.name+' — First Aid for '+patient.name});
   if(living(patient)&&patient.persistentConditions?.some(c=>c.name==='Dying'))for(const spell of stabilizeOptions(actor,s.casters?.[actor.id])){
    rows.push({action:{actorId:actor.id,targetId:patient.id,kind:'stabilize',itemId:spell.key},label:actor.name+' — Stabilize '+patient.name});
   }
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
 if(new Set(actions.map(a=>a.actorId)).size!==actions.length||new Set(actions.map(a=>a.targetId)).size!==actions.length||actions.some(a=>!options.some(o=>o.action.actorId===a.actorId&&o.action.targetId===a.targetId&&o.action.kind===a.kind&&o.action.itemId===a.itemId))||heroic.some(id=>actions.some(a=>a.targetId===id)))return;
 if(new Set(heroic).size!==heroic.length||heroic.some(id=>!s.party.some(pc=>pc.id===id&&s.hp[id]===0&&s.conditions[id]?.some(c=>c.name==='Dying')&&!s.conditions[id]?.some(c=>c.name==='Dead'))||!Number.isSafeInteger(s.heroPoints[id])||s.heroPoints[id]<1||s.heroPoints[id]>3))return;
 const hp={...s.hp},conditions={...s.conditions},used={...s.used},messages:string[]=[];
 for(const action of actions){
  const actor=projectSessionParty(s.party,s.hp,s.conditions).find(p=>p.id===action.actorId)!,target=s.party.find(p=>p.id===action.targetId)!;
  const before=sessionVitality(target,hp[target.id],conditions[target.id]??[]);
  let after:Vitality=before;
  if(action.kind==='first-aid'){
   const dc=sessionRecoveryDc(target,before.dying)+5,check=resolveCheck({baseModifier:challengeModifier(actor,'medicine'),dc},roll);
   if(check.degree==='success'||check.degree==='criticalSuccess')after={...before,dying:0,wounded:before.wounded+1};
   else if(check.degree==='criticalFailure')after=resolveRecovery(before,'failure',sessionDeathMaximum(target));
   messages.push(actor.name+' First Aid: '+check.total+' vs DC '+dc+' — '+check.degree);
  }else if(action.kind==='stabilize'){
   after={...before,dying:0,wounded:before.wounded+1};
   messages.push(actor.name+' casts Stabilize on '+target.name+'.');
  }else{
   const item=projectSessionConsumables(actor.consumables,used[actor.id]??[]).find(i=>i.id===action.itemId)!;
   if(!isOrdinaryHealingConsumable(item))throw Error('Invalid emergency dose');
   const amount=Math.max(0,rollReviewedFormula(item.healFormula,roll)-(item.category==='potion'?oracleCurseHealingPenalty({conditions:conditions[target.id]??[],level:target.level,className:target.className,playerSubclass:target.subclass,playerSpecials:target.specials,feats:target.feats,side:'pc'}):0));
   after=healHp(before,amount);used[actor.id]=[...(used[actor.id]??[]),exactConsumableUse(item)];
   messages.push(actor.name+' administers '+item.name+' to '+target.name+' ('+(after.hp-before.hp)+' HP).');
  }
  hp[target.id]=after.dead?0:after.hp;conditions[target.id]=projectSessionVitality(conditions[target.id]??[],after);
 }
 const recovery=planSessionRecoveryRound(s.party,hp,conditions,s.heroPoints,heroic,roll);
 if(!recovery&&!actions.length)return;
 return {hp,conditions:recovery?.conditions??conditions,heroPoints:recovery?.heroPoints??s.heroPoints,used,messages:[...messages,...(recovery?.messages??[])]};
}
