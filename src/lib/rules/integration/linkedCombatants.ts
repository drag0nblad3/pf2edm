import type {Combatant,CombatEncounterData,GridTile,MonsterSaveRoot} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';
import {instantiateCreature} from '../../bestiary';
import {spawnEncounterEnemies} from '../combat/encounterEnemies';
import {nearestLegalAnchor} from '../combat/gridGeometry';
import {shadowEnfeeblement,shadowEnfeeblementPolicy} from '../effects/cumulativeDecay';

/** Independent initiative actors linked to an ongoing source-owned condition.
 * Keep resolved/defeated entries in the roster so existing turn indexes and
 * placement identities never shift. Source data defines the lifecycle. */
const shadow={sourceId:shadowEnfeeblementPolicy.sourceId,creatorRoot:'pathfinder-monster-core:VotlWUsFKdOrHWF6',linkedRoot:'pathfinder-monster-core:clzHAfegb9Rn6DOe',releasedRoot:'pathfinder-monster-core:VotlWUsFKdOrHWF6',condition:shadowEnfeeblement,penalty:{name:'Clumsy' as const,value:2}} as const;
export interface LinkedCombatant {
 sourceId:string;creatorId:string;subjectId:string;occurrenceId:string;placementIndex:number;
 spawnX:number;spawnY:number;status:'linked'|'released'|'extinguished';
}
const policyFor=(link:LinkedCombatant)=>link.sourceId===shadow.sourceId?shadow:undefined;
const placementId=(link:LinkedCombatant)=>'linked:'+link.occurrenceId;
const actorId=(link:LinkedCombatant)=>'comb-en-'+placementId(link)+'-'+link.placementIndex;
const rootFor=(link:LinkedCombatant)=>{const policy=policyFor(link);if(!policy)throw Error('Unknown linked creature source');return link.status==='released'?policy.releasedRoot:policy.linkedRoot;};
function placement(link:LinkedCombatant){return instantiateCreature({compendiumId:rootFor(link),id:placementId(link),spawnX:link.spawnX,spawnY:link.spawnY});}
function marker(link:LinkedCombatant){return {...shadow.penalty,sourceId:link.sourceId+':linked-penalty',applicationId:link.occurrenceId+':linked-penalty'};}
/** Project only known source profiles, not saved stats. The creation receipt
 * is independently checked by checkpoint admission. */
export function projectLinkedCombatantEncounter(encounter:CombatEncounterData,state:readonly Combatant[]):CombatEncounterData{
 const links=state.flatMap(a=>a.linkedCombatant?[a.linkedCombatant]:[]).sort((a,b)=>a.placementIndex-b.placementIndex);
 if(!links.length)return encounter;
 const base=encounter.enemies.filter(e=>!links.some(l=>e.id===placementId(l)));
 if(links.some((l,i)=>l.placementIndex!==base.length+i))throw Error('Invalid linked creature placement order');
 return {...encounter,enemies:[...base,...links.map(placement)]};
}
export function planLinkedCombatant(state:readonly Combatant[],creator:Combatant,subject:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>,occurrenceId:string):LinkedCombatant|undefined{
 if(creator.monsterSaveRoot?.parentId!==shadow.creatorRoot||!occurrenceId||state.some(a=>a.linkedCombatant?.occurrenceId===occurrenceId||a.linkedCombatant?.subjectId===subject.id&&a.linkedCombatant.status==='linked'))return;
 const projected=projectLinkedCombatantEncounter(encounter,state);
 const pos=nearestLegalAnchor({x:subject.x,y:subject.y,size:'Medium'},encounter,tiles,state,1,false);
 if(!pos)return;
 return {sourceId:shadow.sourceId,creatorId:creator.id,subjectId:subject.id,occurrenceId,placementIndex:projected.enemies.length,spawnX:pos.x,spawnY:pos.y,status:'linked'};
}
/** Use the standard creature constructor for stats, abilities, IWR, movement
 * and token art. A spawn enters at the end of the existing initiative order
 * and receives its first actions at its normal turn boundary. */
export function createLinkedCombatant(state:readonly Combatant[],link:LinkedCombatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>):Combatant[]{
 const placed=placement(link),actors=[...state];
 const before=actors.length;
 spawnEncounterEnemies(actors,{...encounter,enemies:[placed]},[],new Set(),tiles,'none',false,false,()=>1);
 const created=actors[before],id=actorId(link);
 if(!created||actors.length!==before+1||state.some(a=>a.id===id)||created.x!==link.spawnX||created.y!==link.spawnY)throw Error('Invalid linked creature placement');
 const root=created.monsterSaveRoot;
 if(!root)throw Error('Missing linked creature source ownership');
 actors[before]={...created,id,monsterSaveRoot:{...root,actorId:id},linkedCombatant:link,initiative:Math.min(...state.map(a=>a.initiative))-1,actionsRemaining:0,reactionAvailable:false,conditions:[...created.conditions,marker(link)]};
 return actors;
}
/** Victim death releases an autonomous creature; complete recovery extinguishes
 * it. An incurable linked penalty is restored by the common mutation owner. */
export function reconcileLinkedCombatants(state:Combatant[]):Combatant[]{
 if(!state.some(a=>a.linkedCombatant))return state;
 return state.map(a=>{
  const link=a.linkedCombatant;if(!link||link.status!=='linked')return a;
  const subject=state.find(t=>t.id===link.subjectId),policy=policyFor(link);
  if(!subject||!policy)throw Error('Missing linked creature subject or policy');
  if(subject.defeated&&subject.currentHp===0){
   const released={...link,status:'released' as const},p=placement(released);
   return {...a,linkedCombatant:released,name:p.name,recallCreatureId:p.compendiumId,abilities:p.abilities,monsterSaveRoot:a.monsterSaveRoot?{...a.monsterSaveRoot,parentId:policy.releasedRoot}:undefined,conditions:a.conditions.filter(c=>c.applicationId!==marker(link).applicationId)};
  }
  if(!subject.conditions.some(policy.condition))return {...a,linkedCombatant:{...link,status:'extinguished'},currentHp:0,defeated:true,actionsRemaining:0,reactionAvailable:false};
  const pen=marker(link),rows=a.conditions.filter(c=>c.applicationId===pen.applicationId);
  return rows.length===1&&JSON.stringify(rows[0])===JSON.stringify(pen)?a:{...a,conditions:[...a.conditions.filter(c=>c.applicationId!==pen.applicationId),pen]};
 });
}
/** Checkpoint roots are derived from paid creation evidence and the linked
 * lifecycle, not from the saved monsterSaveRoot. */
export function linkedCombatantCheckpoint(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData|undefined,roots:ReadonlyMap<string,MonsterSaveRoot>|undefined){
 const links=snapshot.state.filter(a=>a.linkedCombatant);
 if(!links.length){if(snapshot.receipts.some(r=>r.changes.some(c=>c.type==='condition.cumulative-elapsed'&&c.data.linkedCreature!==undefined)))throw Error('Missing linked creature');return {encounter,roots};}
 if(!encounter)throw Error('Linked combatants require authoritative battlefield');
 const expected=new Map(roots);
 const allCreations=snapshot.receipts.flatMap(r=>r.changes.filter(c=>c.type==='condition.cumulative-elapsed'&&c.data.linkedCreature!==undefined).map(c=>({r,c})));
 if(allCreations.length!==links.length)throw Error('Linked creature creation inventory differs');
 for(const a of links){
  const l=a.linkedCombatant!,policy=policyFor(l),creator=snapshot.state.find(c=>c.id===l.creatorId),subject=snapshot.state.find(c=>c.id===l.subjectId);
  const matches=allCreations.filter(({c,r})=>c.id===l.occurrenceId&&r.request.actorId===l.creatorId&&r.request.targetIds.length===1&&r.request.targetIds[0]===l.subjectId&&r.request.actionId==='creature:steal-shadow');
  if(!policy||!creator||creator.monsterSaveRoot?.parentId!==policy.creatorRoot||!subject||subject.side!=='pc'||a.side!=='enemy'||a.id!==actorId(l)||a.sourceEnemyId!==placementId(l)||!['linked','released','extinguished'].includes(l.status)||!Number.isSafeInteger(l.placementIndex)||!Number.isSafeInteger(l.spawnX)||!Number.isSafeInteger(l.spawnY)||matches.length!==1)throw Error('Invalid linked creature identity');
  const recorded=matches[0].c.data.linkedCreature;
  if(JSON.stringify(recorded)!==JSON.stringify({...l,status:'linked'}))throw Error('Linked creature creation differs from receipt');
  if(l.status==='linked'&&(!subject.conditions.some(policy.condition)||subject.defeated)||l.status==='released'&&subject.currentHp===0&&!subject.defeated||l.status==='extinguished'&&!a.defeated)throw Error('Invalid linked creature lifecycle');
  const p=placement(l);
  if(a.recallCreatureId!==p.compendiumId||a.level!==p.level||a.maxHp!==p.maxHp||a.ac!==p.ac||JSON.stringify(a.saves)!==JSON.stringify(p.saves)||JSON.stringify(a.abilities)!==JSON.stringify(p.abilities))throw Error('Linked creature profile differs from source');
  if(l.status==='linked'&&a.conditions.filter(c=>c.applicationId===marker(l).applicationId&&c.name==='Clumsy'&&c.value===2).length!==1)throw Error('Missing permanent linked penalty');
  expected.set(a.id,{revision:creator.monsterSaveRoot.revision,parentId:rootFor(l),actorId:a.id,placementId:placementId(l)});
 }
 return {encounter:projectLinkedCombatantEncounter(encounter,snapshot.state),roots:expected};
}
