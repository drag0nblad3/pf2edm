import type {Combatant,ConditionName} from '../../../types/pf2e';
import {addOrUpdateCondition,cannotAct} from '../../combatEngine';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {witchPatron} from './witchPatrons';

const supported=new Set(['Spinner of Threads','The Inscribed One','The Resentment']);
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
export type PatronBenefit='luck-bonus'|'luck-penalty'|'flowing-script'|'ongoing-misery';
export function witchPatronChoices(state:readonly Combatant[],casterId:string,round:number){
 const live=livePatron(state,casterId);
 if(!live||live.caster.witchPatronUsedRound===round||live.caster.witchPatronTriggerRound!==round)return [];
 const {patron,familiar}=live;
 const nearby=state.filter(c=>!c.defeated&&creatureDistanceFt(familiar,c)<=15);
 const choice=(c:Combatant,benefit:PatronBenefit)=>({targetId:c.id,targetName:c.name,benefit});
 if(patron.name==='Spinner of Threads')return nearby.flatMap(c=>[choice(c,'luck-bonus'),choice(c,'luck-penalty')]);
 if(patron.name==='The Inscribed One')return [choice(familiar,'flowing-script')];
 return nearby.filter(c=>!c.immunities?.some(i=>['curse','curses'].includes(i.toLowerCase()))&&c.conditions.some(k=>negativeTimed.has(k.name)&&(k.durationRounds??0)>0))
  .map(c=>choice(c,'ongoing-misery'));
}
export function planWitchPatronBenefit(state:readonly Combatant[],casterId:string,turnOwnerId:string,round:number,targetId:string,benefit:PatronBenefit):Combatant[]|null{
 if(casterId!==turnOwnerId||!witchPatronChoices(state,casterId,round).some(c=>c.targetId===targetId&&c.benefit===benefit))return null;
 return state.map(c=>{
  if(c.id===casterId)c={...c,witchPatronUsedRound:round,witchPatronTriggerRound:undefined};
  if(c.id!==targetId)return c;
  if(benefit==='ongoing-misery')return {...c,conditions:c.conditions.map(k=>negativeTimed.has(k.name)&&(k.durationRounds??0)>0?{...k,durationRounds:k.durationRounds!+1}:k)};
  const name:ConditionName=benefit==='flowing-script'?'Familiar Flowing Script':benefit==='luck-bonus'?'Familiar Luck Bonus':'Familiar Luck Penalty';
  return {...c,conditions:addOrUpdateCondition(c.conditions,{name,value:1,sourceId:casterId,durationRounds:1,expiresOnId:casterId,expiresAt:'start'})};
 });
}
