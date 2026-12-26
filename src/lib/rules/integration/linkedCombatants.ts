import type {Combatant,CombatEncounterData,EnemyStatblock,GridTile,MonsterSaveRoot} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';
import {enemyCreatureSize,instantiateCreature} from '../../bestiary';
import {expectedMonsterSaveRoots} from '../imports/monsterSaveModifiers';
import {spawnEncounterEnemies} from '../combat/encounterEnemies';
import {footprintWidth,nearestLegalAnchor} from '../combat/gridGeometry';
import {compiledSplits} from '../imports/compiledCreatureStrikes';
import {shadowEnfeeblement,shadowEnfeeblementPolicy} from '../effects/cumulativeDecay';

/** Independent initiative actors linked to an ongoing source-owned condition.
 * Keep resolved/defeated entries in the roster so existing turn indexes and
 * placement identities never shift. Source data defines the lifecycle. */
const shadow={sourceId:shadowEnfeeblementPolicy.sourceId,creatorRoot:'pathfinder-monster-core:VotlWUsFKdOrHWF6',linkedRoot:'pathfinder-monster-core:clzHAfegb9Rn6DOe',releasedRoot:'pathfinder-monster-core:VotlWUsFKdOrHWF6',condition:shadowEnfeeblement,penalty:{name:'Clumsy' as const,value:2}} as const;
export interface LinkedCombatant {
 sourceId:string;creatorId:string;subjectId:string;occurrenceId:string;placementIndex:number;
 spawnX:number;spawnY:number;status:'linked'|'released'|'extinguished';
 /** Half of a split creature: the placement both halves come from. */
 splitFrom?:string;
 /** Called in this round of the fight, by an objective nobody sustained or by one of the enemies. */
 reinforces?:{objectiveId:string;round:number;stage:number};
}
const policyFor=(link:LinkedCombatant)=>link.sourceId===shadow.sourceId?shadow:undefined;
const placementId=(link:LinkedCombatant)=>'linked:'+link.occurrenceId;
const actorId=(link:LinkedCombatant)=>'comb-en-'+placementId(link)+'-'+link.placementIndex;
const reinforcements=(state:readonly Combatant[],objectiveId:string)=>state.filter(a=>a.linkedCombatant?.reinforces?.objectiveId===objectiveId);
type Waves=Pick<CombatEncounterData,'enemies'|'objectives'|'calls'>;
/** Who an unsustained objective or a caller brings in, in order. */
const waveOf=(encounter:Waves|undefined,id:string):readonly EnemyStatblock[]=>encounter?.objectives?.find(o=>o.id===id)?.reinforcements??encounter?.calls?.find(c=>c.id===id)?.creatures??[];
const rootFor=(link:LinkedCombatant)=>{const policy=policyFor(link);if(!policy)throw Error('Unknown linked creature source');return link.status==='released'?policy.releasedRoot:policy.linkedRoot;};
function placement(link:LinkedCombatant,encounter?:Waves):EnemyStatblock{
 if(link.reinforces){
  const {objectiveId,stage}=link.reinforces,wave=waveOf(encounter,objectiveId),template=wave[Math.min(stage,wave.length-1)];
  if(!template)throw Error('Unknown reinforcement source');
  return {...template,id:placementId(link),spawnX:link.spawnX,spawnY:link.spawnY,conditionalFlag:undefined,spawnOnlyIfFlag:undefined};
 }
 if(link.splitFrom!==undefined){
  const whole=encounter?.enemies.filter(e=>e.id===link.splitFrom)??[];
  if(whole.length!==1||compiledSplits.get(whole[0].compendiumId??'')?.sourceId!==link.sourceId)throw Error('Unknown split creature source');
  return {...whole[0],id:placementId(link),spawnX:link.spawnX,spawnY:link.spawnY,conditionalFlag:undefined,spawnOnlyIfFlag:undefined};
 }
 return instantiateCreature({compendiumId:rootFor(link),id:placementId(link),spawnX:link.spawnX,spawnY:link.spawnY});}
function marker(link:LinkedCombatant){return {...shadow.penalty,sourceId:link.sourceId+':linked-penalty',applicationId:link.occurrenceId+':linked-penalty'};}
/** Project only known source profiles, not saved stats. The creation receipt
 * is independently checked by checkpoint admission. */
export function projectLinkedCombatantEncounter(encounter:CombatEncounterData,state:readonly Combatant[]):CombatEncounterData{
 const links=state.flatMap(a=>a.linkedCombatant?[a.linkedCombatant]:[]).sort((a,b)=>a.placementIndex-b.placementIndex);
 if(!links.length)return encounter;
 const base=encounter.enemies.filter(e=>!links.some(l=>e.id===placementId(l)));
 if(links.some((l,i)=>l.placementIndex!==base.length+i))throw Error('Invalid linked creature placement order');
 return {...encounter,enemies:[...base,...links.map(l=>placement(l,{...encounter,enemies:base}))]};
}
export function planLinkedCombatant(state:readonly Combatant[],creator:Combatant,subject:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>,occurrenceId:string):LinkedCombatant|undefined{
 if(creator.monsterSaveRoot?.parentId!==shadow.creatorRoot||!occurrenceId||state.some(a=>a.linkedCombatant?.occurrenceId===occurrenceId||a.linkedCombatant?.subjectId===subject.id&&a.linkedCombatant.status==='linked'))return;
 const projected=projectLinkedCombatantEncounter(encounter,state);
 const pos=nearestLegalAnchor({x:subject.x,y:subject.y,size:'Medium'},encounter,tiles,state,1,false);
 if(!pos)return;
 return {sourceId:shadow.sourceId,creatorId:creator.id,subjectId:subject.id,occurrenceId,placementIndex:projected.enemies.length,spawnX:pos.x,spawnY:pos.y,status:'linked'};
}
/** A split creature's other half stands beside it, at its own place in the roster. */
export function planSplitCombatant(state:readonly Combatant[],whole:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>):LinkedCombatant|undefined{
 const rule=compiledSplits.get(whole.monsterSaveRoot?.parentId??''),projected=projectLinkedCombatantEncounter(encounter,state),splitFrom=whole.linkedCombatant?.splitFrom??whole.sourceEnemyId;
 if(!rule||!splitFrom||!projected.enemies.some(e=>e.id===splitFrom))return;
 const pos=nearestLegalAnchor({x:whole.x,y:whole.y,size:whole.size,spaceSquares:whole.spaceSquares},encounter,tiles,state,footprintWidth(whole),false);
 return pos&&{sourceId:rule.sourceId,creatorId:whole.id,subjectId:whole.id,occurrenceId:'split:'+splitFrom+':'+projected.enemies.length,placementIndex:projected.enemies.length,spawnX:pos.x,spawnY:pos.y,status:'released',splitFrom};
}
export function createSplitCombatant(state:readonly Combatant[],link:LinkedCombatant,hp:number,encounter:CombatEncounterData,tiles:Map<string,GridTile>):Combatant[]{
 return createLinkedCombatant(state,link,projectLinkedCombatantEncounter(encounter,state),tiles).map(a=>a.id===actorId(link)?{...a,currentHp:Math.min(a.maxHp,hp)}:a);
}
/** The next creature an unsustained objective or a caller brings in, at its authored place or the nearest free one. */
export function planReinforcement(state:readonly Combatant[],encounter:CombatEncounterData,objective:{id:string},round:number,tiles:Map<string,GridTile>):LinkedCombatant|undefined{
 const wave=waveOf(encounter,objective.id);
 if(!wave.length)return;
 const stage=reinforcements(state,objective.id).length,template=wave[Math.min(stage,wave.length-1)],placementIndex=projectLinkedCombatantEncounter(encounter,state).enemies.length;
 const body={x:template.spawnX,y:template.spawnY,size:enemyCreatureSize(template),spaceSquares:template.spaceSquares};
 const pos=nearestLegalAnchor(body,encounter,tiles,state);
 return pos&&{sourceId:'objective:'+objective.id,creatorId:'objective:'+objective.id,subjectId:'objective:'+objective.id,occurrenceId:'reinforcement:'+objective.id+':'+round,placementIndex,spawnX:pos.x,spawnY:pos.y,status:'released',reinforces:{objectiveId:objective.id,round,stage}};
}
export const createReinforcement=(state:readonly Combatant[],link:LinkedCombatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>):Combatant[]=>
 createLinkedCombatant(state,link,projectLinkedCombatantEncounter(encounter,state),tiles);
/** Use the standard creature constructor for stats, abilities, IWR, movement
 * and token art. A spawn enters at the end of the existing initiative order
 * and receives its first actions at its normal turn boundary. */
export function createLinkedCombatant(state:readonly Combatant[],link:LinkedCombatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>):Combatant[]{
 const placed=placement(link,encounter),actors=[...state];
 const before=actors.length;
 spawnEncounterEnemies(actors,{...encounter,enemies:[placed]},[],new Set(),tiles,'none',false,false,()=>1);
 const created=actors[before],id=actorId(link);
 if(!created||actors.length!==before+1||state.some(a=>a.id===id)||created.x!==link.spawnX||created.y!==link.spawnY)throw Error('Invalid linked creature placement');
 const root=created.monsterSaveRoot;
 if(!root&&placed.compendiumId)throw Error('Missing linked creature source ownership');
 actors[before]={...created,id,monsterSaveRoot:root&&{...root,actorId:id},linkedCombatant:link,initiative:Math.min(...state.map(a=>a.initiative))-1,actionsRemaining:0,reactionAvailable:false,conditions:[...created.conditions,...(link.splitFrom===undefined&&!link.reinforces?[marker(link)]:[])]};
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
/** Each half must match the placement it came from; its Hit Points are the only thing of its own. */
function splitRoots(halves:readonly Combatant[],state:readonly Combatant[],encounter:CombatEncounterData,roots:ReadonlyMap<string,MonsterSaveRoot>|undefined){
 const expected=new Map(roots);
 for(const a of halves){
  const l=a.linkedCombatant!,whole=state.find(c=>c.id===l.creatorId),p=placement(l,encounter);
  if(!whole||whole.id===a.id||a.side!=='enemy'||a.id!==actorId(l)||a.sourceEnemyId!==placementId(l)||l.status!=='released'||l.subjectId!==l.creatorId||l.occurrenceId!=='split:'+l.splitFrom+':'+l.placementIndex||
   ![l.placementIndex,l.spawnX,l.spawnY].every(Number.isSafeInteger)||(whole.linkedCombatant?.splitFrom??whole.sourceEnemyId)!==l.splitFrom)throw Error('Invalid split creature');
  if(a.recallCreatureId!==p.compendiumId||a.level!==p.level||a.maxHp!==p.maxHp||a.ac!==p.ac||JSON.stringify(a.saves)!==JSON.stringify(p.saves))throw Error('Split creature profile differs from source');
  expected.set(a.id,{revision:whole.monsterSaveRoot!.revision,parentId:p.compendiumId!,actorId:a.id,placementId:placementId(l)});
 }
 return expected;
}
/** A reinforcement must be the one its objective calls next, unaltered. */
function reinforcementRoots(arrivals:readonly Combatant[],encounter:CombatEncounterData,roots:ReadonlyMap<string,MonsterSaveRoot>|undefined){
 const expected=new Map(roots),last=new Map<string,number>();
 for(const a of [...arrivals].sort((x,y)=>x.linkedCombatant!.placementIndex-y.linkedCombatant!.placementIndex)){
  const l=a.linkedCombatant!,{objectiveId,round,stage}=l.reinforces!,p=placement(l,encounter),earlier=arrivals.filter(b=>b.linkedCombatant!.reinforces!.objectiveId===objectiveId&&b.linkedCombatant!.placementIndex<l.placementIndex).length;
  const call=encounter.calls?.find(c=>c.id===objectiveId);
  if((call?stage>=call.creatures.length:encounter.objectives?.find(o=>o.id===objectiveId)?.kind!=='sustain_rounds')||stage!==earlier||!Number.isSafeInteger(round)||round<=(last.get(objectiveId)??0)||l.occurrenceId!=='reinforcement:'+objectiveId+':'+round||l.status!=='released'||
   a.side!=='enemy'||a.id!==actorId(l)||a.sourceEnemyId!==placementId(l)||![l.placementIndex,l.spawnX,l.spawnY].every(Number.isSafeInteger))throw Error('Invalid reinforcement');
  if(a.recallCreatureId!==p.compendiumId||a.level!==p.level||a.maxHp!==p.maxHp||a.ac!==p.ac||JSON.stringify(a.saves)!==JSON.stringify(p.saves)||JSON.stringify(a.abilities)!==JSON.stringify(p.abilities))throw Error('Reinforcement profile differs from source');
  last.set(objectiveId,round);
  const root=p.compendiumId?expectedMonsterSaveRoots([p],[]).values().next().value:undefined;
  if(root)expected.set(a.id,{...root,actorId:a.id,placementId:placementId(l)});
 }
 return expected;
}
/** Checkpoint roots are derived from paid creation evidence and the linked
 * lifecycle, not from the saved monsterSaveRoot. */
export function linkedCombatantCheckpoint(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData|undefined,roots:ReadonlyMap<string,MonsterSaveRoot>|undefined){
 const arrivals=snapshot.state.filter(a=>a.linkedCombatant?.reinforces),all=snapshot.state.filter(a=>a.linkedCombatant&&!a.linkedCombatant.reinforces),halves=all.filter(a=>a.linkedCombatant!.splitFrom!==undefined),links=all.filter(a=>a.linkedCombatant!.splitFrom===undefined);
 if(arrivals.length){if(!encounter)throw Error('Reinforcements require authoritative battlefield');roots=reinforcementRoots(arrivals,encounter,roots);}
 if(halves.length){if(!encounter)throw Error('Split combatants require authoritative battlefield');roots=splitRoots(halves,snapshot.state,encounter,roots);}
 if(!links.length&&halves.length&&!snapshot.receipts.some(r=>r.changes.some(c=>c.type==='condition.cumulative-elapsed'&&c.data.linkedCreature!==undefined)))return {encounter:projectLinkedCombatantEncounter(encounter!,snapshot.state),roots};
 if(!links.length){if(snapshot.receipts.some(r=>r.changes.some(c=>c.type==='condition.cumulative-elapsed'&&c.data.linkedCreature!==undefined)))throw Error('Missing linked creature');return {encounter:arrivals.length?projectLinkedCombatantEncounter(encounter!,snapshot.state):encounter,roots};}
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
