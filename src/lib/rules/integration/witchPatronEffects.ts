import {applyCombatConditionGrants} from './combatConditionGrants';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant,ConditionName} from '../../../types/pf2e';
import {addOrUpdateCondition,cannotAct,removeCondition} from '../../combatEngine';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {witchPatron} from './witchPatrons';
import {hasConditionSustainClock} from '../effects/durations';

const supported=new Set(['Spinner of Threads','The Inscribed One','The Resentment','Faith’s Flamekeeper','Starless Shadow']);
const negativeTimed=new Set<ConditionName>([
 'Off-Guard','Frightened','Prone','Grabbed','Restrained','Sickened','Slowed','Stunned','Clumsy','Enfeebled','Dazzled',
 'Disarmed','Blinded','Confused','Controlled','Deafened','Doomed','Drained','Fascinated','Fatigued','Fleeing',
 'Immobilized','Paralyzed','Petrified','Stupefied','Unconscious','Encumbered','Lay on Hands Penalty','Frostbite Weakness','Chilling Spray','Baned',
]);
function livePatron(state:readonly Combatant[],casterId:string){
 const caster=state.find(c=>c.id===casterId);
 if(!caster||caster.className?.toLowerCase()!=='witch'||cannotAct(caster))return;
 const patron=witchPatron(caster.playerSubclass);
 if(!patron||!supported.has(patron.name))return;
 const familiar=state.find(c=>c.masterCombatantId===casterId&&c.companionKind==='familiar'&&!cannotAct(c));
 if(!familiar)return;
 return {caster,patron,familiar};
}
/** Opens an optional post-effect selection following a successful Cast or Sustain.
 * A new paid action or turn end closes the selection. It never renews the
 * once-per-round entitlement, even when multiple hexes are sustained. */
export function openWitchPatronTrigger(state:Combatant[],casterId:string,round:number):Combatant[]{
 const live=livePatron(state,casterId);
 if(!live||live.caster.witchPatronUsedRound===round)return state;
 return state.map(c=>c.id===casterId?{...c,witchPatronTriggerRound:round}:c);
}
export type PatronBenefit='luck-bonus'|'luck-penalty'|'flowing-script'|'ongoing-misery'|'restored-spirit'|'stalking-night';
export interface PatronVisibility { concealedToEnemy:(familiar:Combatant,enemy:Combatant)=>boolean }
export interface PatronChoice { targetId:string; targetName:string; benefit:PatronBenefit; conditionIndex?:number; conditionName?:ConditionName }
export function witchPatronChoices(state:readonly Combatant[],casterId:string,round:number,visibility?:PatronVisibility):PatronChoice[]{
 const live=livePatron(state,casterId);
 if(!live||live.caster.witchPatronUsedRound===round||live.caster.witchPatronTriggerRound!==round)return [];
 const {patron,familiar}=live;
 const nearby=state.filter(c=>!c.defeated&&!c.mergedFamiliar&&(familiar.mergedFamiliar?c.id===casterId:creatureDistanceFt(familiar,c)<=15));
 const choice=(c:Combatant,benefit:PatronBenefit)=>({targetId:c.id,targetName:c.name,benefit});
 if(patron.name==='Spinner of Threads')return nearby.flatMap(c=>[choice(c,'luck-bonus'),choice(c,'luck-penalty')]);
 if(patron.name==='The Inscribed One')return familiar.mergedFamiliar?[]:[choice(familiar,'flowing-script')];
 if(patron.name==='Faith’s Flamekeeper')return nearby.filter(c=>c.side===live.caster.side).map(c=>choice(c,'restored-spirit'));
 if(patron.name==='Starless Shadow')return nearby.filter(c=>c.side==='enemy'&&creatureDistanceFt(familiar,c)<=5&&visibility?.concealedToEnemy(familiar,c)&&!c.immunities?.some(i=>['fear','mental','frightened'].includes(i.toLowerCase()))).map(c=>choice(c,'stalking-night'));
 // Paizo Player Core spring 2026 errata: choose one timed negative
 // condition, and extend each case at most once. A sustained cast's
 // per-condition extension is not a fixed-duration increment; do not corrupt
 // its shared clock while that interaction awaits a reviewed policy.
 return nearby.filter(c=>!c.immunities?.some(i=>['curse','curses'].includes(i.toLowerCase()))).flatMap(c=>c.conditions.flatMap((k,conditionIndex)=>
  negativeTimed.has(k.name)&&(k.durationRounds??0)>0&&!k.miseryExtended&&!hasConditionSustainClock(k)?
   [{...choice(c,'ongoing-misery'),conditionIndex,conditionName:k.name}]:[]));
}
export function planWitchPatronBenefit(state:readonly Combatant[],casterId:string,turnOwnerId:string,round:number,targetId:string,benefit:PatronBenefit,conditionIndex?:number,visibility?:PatronVisibility):Combatant[]|null{
 const live=livePatron(state,casterId);
 if(!live||casterId!==turnOwnerId||!witchPatronChoices(state,casterId,round,visibility).some(c=>c.targetId===targetId&&c.benefit===benefit&&c.conditionIndex===conditionIndex))return null;
 return state.map(c=>{
  if(c.id===casterId)c={...c,witchPatronUsedRound:round,witchPatronTriggerRound:undefined};
  if(c.id!==targetId)return c;
  if(benefit==='ongoing-misery')return {...c,conditions:c.conditions.map((k,i)=>i===conditionIndex?{...k,durationRounds:k.durationRounds!+1,miseryExtended:true}:k)};
  if(benefit==='restored-spirit'){
   const value=2+Math.floor(live.caster.level/2);
   const source='restored-spirit:'+casterId;
   if(value<c.tempHp||value===c.tempHp&&c.temporaryHpSource!==source)return c;
   const condition={name:'Familiar Restored Spirit' as const,value,sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start' as const};
   return {...grantCombatTemporaryHp(c,value,source,true,{name:condition.name,sourceId:casterId}),conditions:addOrUpdateCondition(removeCondition(c.conditions,condition.name),condition)};
  }
  if(benefit==='stalking-night'){
   const condition={name:'Frightened' as const,value:1};
   return applyCombatConditionGrants(c,[condition]);
  }
  const name:ConditionName=benefit==='flowing-script'?'Familiar Flowing Script':benefit==='luck-bonus'?'Familiar Luck Bonus':'Familiar Luck Penalty';
  return applyCombatConditionGrants(c,[{name,value:1,refreshValue:'replace',sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'}]);
 });
}
