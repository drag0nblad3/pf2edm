import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {battleMedicineRequest,dispatchCombatAction,initialCombatantSnapshot} from './basicCombatActions';
import {previewBattleMedicine} from './battleMedicinePlan';
import {battleMedicineImmune} from '../exploration/medicineFeats';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';

const sourceId='feats:wYerMk6F1RZb0Fwt';
/** Actual projected feat, toolkit, skill and hand state; a missing kit is
 * an actionable finding, not something the probe is allowed to fabricate. */
export function probeBattleMedicine(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const owns=actorIn.feats?.some(f=>(f.sourceLink?.documentId??f.publishedFeatSourceId)===sourceId&&f.level<=actorIn.level);
 if(!owns)return [];
 const result:OwnedReactionProbe={sourceId,route:'skill:battle-medicine',issues:[],verified:false};
 const actor={...actorIn,x:0,y:0,zFt:0,actionsRemaining:3,conditions:[],heroPoints:0,defeated:false,currentHp:Math.max(1,actorIn.maxHp-12),tempHp:0};
 const tileMap=new Map(),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
 try{
  const preview=previewBattleMedicine(actor,actor,tileMap,1);
  if(!preview.ok){result.issues.push('bind:battle-medicine:'+preview.reason);return [result];}
  const initial=initialCombatantSnapshot([actor]);
  const run=dispatchCombatAction(initial,battleMedicineRequest('medicine-probe',actor.id,actor.id,15),0,g,{next:()=>0.999999});
  if(run.route.route!=='resolver'||run.route.result.status!=='completed'){result.issues.push('probe:battle-medicine-not-settled');return [result];}
  const after=run.snapshot.state.find(c=>c.id===actor.id);
  if(!after||after.currentHp<=actor.currentHp||after.actionsRemaining!==2||!battleMedicineImmune(after,actor.id,1)){
   result.issues.push('probe:battle-medicine-healing-debit-or-immunity');return [result];
  }
  result.verified=true;
  // Ordinary self-treatment is proven; other recipients and alternate
  // proficiency tiers are not certified by this single probe.
  result.issues.push('bind:battle-medicine-additional-recipient-and-tier-verification');
 }catch(e){result.issues.push('probe:battle-medicine:'+String(e).slice(0,200));}
 return [result];
}
