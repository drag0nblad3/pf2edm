import type {Combatant,CombatEncounterData,EnemyAbility,WeaponAttack} from '../../../types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest,resumeCombatAction,equipmentRequest,strikeRequest} from './basicCombatActions';
import {collectActionGrants} from '../imports/actionGrants';
import {footprintWidth} from '../combat/gridGeometry';
import {lookupCreature} from '../../bestiary';
import {monsterAbilityRuleKey,publishedStandardReactiveStrike} from '../../monsterRules';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';
import {castTriggerIssues} from './partyCastReactionGreenlight';
import {grantGrindylowTurnReaction,grindylowExtraReactionEligible,GRINDYLOW_TENTACLE} from './grindylowReaction';

const REACTION='reaction:reactive-strike';
const rng={next:()=>0.999999};
import {sourceRecords} from '../imports/runtimeModifiers';
import catalog from '../../../data/compendium/runtime-feat-rules.json';
/** Native movement, equipment Manipulate and ordinary ranged Strikes are
 * independently executed. Other attack/Manipulate consumers remain blocked.
 * This probe never grants the reaction or fabricates a weapon for its owner. */
export function probeMovementReaction(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const grant=collectActionGrants(actorIn).find(g=>g.actionId===REACTION);
 if(!grant)return [];
 const issues:string[]=[];
 const result={sourceId:grant.source.id,...(grant.grantPath?{grantPath:grant.grantPath}:{}),route:REACTION,issues,verified:false};
 if(grant.provenance==='legacy-capability'||grant.provenance==='acquired-feat'&&!actorIn.feats?.some(f=>sourceRecords(f,catalog,{requireCompendiumId:true}).some(r=>r.id===grant.source.id)&&f.level<=actorIn.level)){
  issues.push('bind:reactive-strike-exact-source-not-owned');return [result];
 }
 return [runNativeReactiveStrikeProbe(actorIn,encounter,result)];
}

/** Exercise the same native reaction windows for either faction. */
function runNativeReactiveStrikeProbe(actorIn:Combatant,encounter:CombatEncounterData,result:OwnedReactionProbe):OwnedReactionProbe{
 const issues=result.issues;
 const reactor={...actorIn,x:0,y:0,zFt:0,conditions:[],heroPoints:0,reactionAvailable:true,reserveReactiveStrike:false,attacksThisTurn:2,actionsRemaining:0} as Combatant;
 const mover={id:'movement-reaction-probe',name:'Probe mover',side:reactor.side==='enemy'?'pc':'enemy',x:footprintWidth(reactor),y:0,zFt:0,level:reactor.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:reactor.level+6,reflex:reactor.level+6,will:reactor.level+6}} as unknown as Combatant;
 const tileMap=new Map();
 const g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:mover.id,defensiveWindows:true,outcomeWindows:true}};
 function run(mode:'stride'|'step',accept:boolean,available:boolean){
  const req=moveRequest('reaction-probe',mover.id,mode,mover.x+1,0,[mover.x+',0',(mover.x+1)+',0']);
  let next=dispatchCombatAction(initialCombatantSnapshot([{...reactor,reactionAvailable:available},mover]),req,0,g,rng);
  let offered=false;
  for(let i=0;next.snapshot.pending&&i<20;i++){
   const p=next.snapshot.pending,choice=p.choices.find(c=>c.reactorId===reactor.id&&c.actionId===REACTION);
   if(choice)offered=true;
   next=resumeCombatAction(next.snapshot,{id:req.id+':decision:'+i,transactionId:req.id,windowId:p.windowId,choiceId:choice&&accept?choice.id:null},next.snapshot.revision,g,rng);
  }
  if(next.route.route!=='resolver'||next.route.result.status!=='completed'||next.snapshot.pending)throw Error('Native movement transaction did not settle');
  const a=next.snapshot.state.find(c=>c.id===reactor.id)!,t=next.snapshot.state.find(c=>c.id===mover.id)!;
  if(t.x!==mover.x+1||t.y!==0||t.actionsRemaining!==2)throw Error('Movement position or action debit mismatch');
  if(a.actionsRemaining!==0||a.attacksThisTurn!==2)throw Error('Reaction modified action pool or MAP');
  return {offered,lost:mover.currentHp-t.currentHp,available:a.reactionAvailable};
 }
 try{
  const declined=run('stride',false,true),accepted=run('stride',true,true),step=run('step',true,true),spent=run('stride',true,false);
  if(!declined.offered||!accepted.offered||declined.lost!==0||declined.available!==true||accepted.lost<=0||accepted.available!==false)
   issues.push('probe:reactive-strike-outcome-or-debit');
  if(step.offered||step.lost!==0||step.available!==true)issues.push('probe:reactive-strike-offered-on-step');
  if(spent.offered||spent.lost!==0||spent.available!==false)issues.push('probe:reactive-strike-offered-without-reaction');
  result.verified=issues.length===0;
 }catch(e){issues.push('probe:reactive-strike:'+ (e instanceof Error?e.message:String(e)));}
 // A separate real Interact path proves the equipment Manipulate window.
 // Only the triggering opponent is synthetic; the actual owner's weapons,
 // acquired action, and reaction resources are retained.
 try{
  const weapon:WeaponAttack={id:'probe-draw-weapon',name:'Probe dagger',group:'knife',weaponCategory:'simple',attackBonus:0,
    attackAttribute:'str',damageDice:1,damageDie:4,damageBonus:0,damageType:'piercing',propertyRunes:[],traits:[],isRanged:false,reachFt:5,reload:0,handsRequired:1,attackHands:1};
  const draw=(accept:boolean,available:boolean)=>{
   const actor={...mover,weapons:[weapon],heldWeaponHands:{},shieldHeld:false,freeHands:2};
   const request=equipmentRequest('reactive-interact-probe',actor.id,'basic:draw',{kind:'weapon',weaponId:weapon.id});
   let next=dispatchCombatAction(initialCombatantSnapshot([{...reactor,reactionAvailable:available},actor]),request,0,g,rng);
   let offered=false;
   for(let i=0;next.snapshot.pending&&i<20;i++){
    const p=next.snapshot.pending,choice=p.choices.find(c=>c.reactorId===reactor.id&&c.actionId===REACTION);
    if(choice)offered=true;
    next=resumeCombatAction(next.snapshot,{id:request.id+':decision:'+i,transactionId:request.id,windowId:p.windowId,choiceId:choice&&accept?choice.id:null},next.snapshot.revision,g,rng);
   }
   if(next.route.route!=='resolver'||!['completed','disrupted'].includes(next.route.result.status)||next.snapshot.pending)throw Error('Native Draw did not settle');
   const a=next.snapshot.state.find(c=>c.id===reactor.id)!,t=next.snapshot.state.find(c=>c.id===actor.id)!;
   if(t.actionsRemaining!==2||a.actionsRemaining!==0||a.attacksThisTurn!==2)throw Error('Interact reaction action or MAP debit mismatch');
   return {offered,status:next.route.result.status,held:!!t.heldWeaponHands?.[weapon.id],lost:actor.currentHp-t.currentHp,available:a.reactionAvailable};
  };
  const declined=draw(false,true),accepted=draw(true,true),spent=draw(true,false);
  if(!declined.offered||declined.status!=='completed'||!declined.held||declined.lost!==0||!declined.available)issues.push('probe:reactive-strike-manipulate-decline');
  if(!accepted.offered||accepted.status!=='disrupted'||accepted.held||accepted.lost<=0||accepted.available)issues.push('probe:reactive-strike-manipulate-critical-disruption');
  if(spent.offered||spent.status!=='completed'||!spent.held||spent.lost!==0||spent.available)issues.push('probe:reactive-strike-manipulate-spent');
 }catch(e){issues.push('probe:reactive-strike-manipulate:'+ (e instanceof Error?e.message:String(e)));}
 result.verified=result.verified||!issues.some(i=>i.startsWith('probe:reactive-strike-manipulate'));
 if(issues.some(i=>i.startsWith('probe:reactive-strike-manipulate')))issues.push('bind:reactive-strike-equipment-manipulate-unverified');
 // A loaded ordinary ranged attack uses the same root action and pre-roll
 // reaction scheduler as the board. Do not substitute a melee attack or
 // infer reaction success from a passive capability flag.
 try{
  const weapon:WeaponAttack={id:'probe-ranged-weapon',name:'Probe bow',group:'bow',weaponCategory:'simple',attackBonus:0,
   attackAttribute:'dex',damageDice:1,damageDie:4,damageBonus:0,damageType:'piercing',propertyRunes:[],traits:[],isRanged:true,reachFt:5,rangeIncrementFt:30,reload:1,loaded:true,handsRequired:2,attackHands:2};
  const ranged=(accept:boolean,available:boolean)=>{
   const shooter={...mover,weapons:[weapon]};
   const owner={...reactor,currentHp:999,maxHp:999,reactionAvailable:available};
   const request=strikeRequest('reactive-ranged-probe',shooter.id,owner.id,weapon.id);
   let next=dispatchCombatAction(initialCombatantSnapshot([owner,shooter]),request,0,g,rng);
   let offered=false;
   for(let i=0;next.snapshot.pending&&i<20;i++){
    const p=next.snapshot.pending,choice=p.choices.find(c=>c.reactorId===owner.id&&c.actionId===REACTION);
    if(choice){
     offered=true;
     const firing=p.workingState.find(c=>c.id===shooter.id)!;
     if(p.phase!=='start'||firing.actionsRemaining!==2||firing.attacksThisTurn!==0||firing.weapons[0].loaded!==true)throw Error('Ranged trigger was not before the roll and after payment');
    }
    next=resumeCombatAction(next.snapshot,{id:request.id+':decision:'+i,transactionId:request.id,windowId:p.windowId,choiceId:choice&&accept?choice.id:null},next.snapshot.revision,g,rng);
   }
   if(next.route.route!=='resolver'||next.route.result.status!=='completed'||next.snapshot.pending)throw Error('Native ranged Strike did not settle');
   const a=next.snapshot.state.find(c=>c.id===owner.id)!,t=next.snapshot.state.find(c=>c.id===shooter.id)!;
   if(t.actionsRemaining!==2||t.attacksThisTurn!==1||t.weapons[0].loaded!==false||a.actionsRemaining!==0||a.attacksThisTurn!==2)throw Error('Ranged reaction action, load or MAP debit mismatch');
   return {offered,lost:shooter.currentHp-t.currentHp,available:a.reactionAvailable};
  };
  const declined=ranged(false,true),accepted=ranged(true,true),spent=ranged(true,false);
  if(!declined.offered||declined.lost!==0||!declined.available)issues.push('probe:reactive-strike-ranged-decline');
  if(!accepted.offered||accepted.lost<=0||accepted.available)issues.push('probe:reactive-strike-ranged-response');
  if(spent.offered||spent.lost!==0||spent.available)issues.push('probe:reactive-strike-ranged-spent');
 }catch(e){issues.push('probe:reactive-strike-ranged:'+ (e instanceof Error?e.message:String(e)));}
 const rangedVerified=!issues.some(i=>i.startsWith('probe:reactive-strike-ranged'));
 result.verified=result.verified||rangedVerified;
 if(!rangedVerified)issues.push('bind:reactive-strike-ordinary-ranged-unverified');
 // Spellcasting is the remaining ordinary Manipulate trigger with its own
 // window. Other native Manipulate and subordinate ranged attack routes
 // refuse while a Reactive Strike threat exists, so none bypasses it.
 const cast=castTriggerIssues(actorIn,encounter);
 issues.push(...cast);
 if(cast.length)issues.push('bind:reactive-strike-other-manipulate-and-subordinate-ranged-triggers-unverified');
 return result;
}

/** Claim only the exact owned, standard published enemy reaction. The
 * shared native probe keeps unsupported trigger families visible instead
 * of promoting a capability flag to whole-source automation. */
export function enemyReactiveStrikeIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const placements=encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 const placement=placements.length===1?placements[0]:undefined;
 const source=placement?.compendiumId?lookupCreature(placement.compendiumId):undefined;
 const tentacle=actor.weapons.find(w=>w.id===GRINDYLOW_TENTACLE);
 const granted=tentacle?grantGrindylowTurnReaction({...actor,sourceScopedEffects:undefined},encounter.id):undefined;
 const isGrindylowSpecial=!!tentacle&&!!granted&&grindylowExtraReactionEligible(granted,tentacle,encounter.id);
 if(actor.side!=='enemy'||monsterAbilityRuleKey(ability)!=='reactive-strike'||!source||
   (!isGrindylowSpecial&&(!publishedStandardReactiveStrike(placement?.abilities??[],source)||!publishedStandardReactiveStrike(actor.abilities??[],source)))||
   actor.abilities?.filter(a=>a.name===ability.name&&a.description===ability.description&&a.actions===ability.actions&&a.type===ability.type).length!==1)
  return ['Exact standard published Reactive Strike source unavailable'];
 if(!actor.hasReactiveStrike)return ['Reactive Strike not projected from acquired source'];
 const result=runNativeReactiveStrikeProbe({...actor,sourceScopedEffects:undefined},encounter,{sourceId:source.id,route:REACTION,issues:[],verified:false});
 if(isGrindylowSpecial&&granted&&tentacle){
  // Verify the turn-start extra tentacle reaction fires even when the ordinary reaction is spent, then expends itself.
  const reactor:Combatant={...granted,x:0,y:0,zFt:0,conditions:[],heroPoints:0,reactionAvailable:false,reserveReactiveStrike:false,attacksThisTurn:2,actionsRemaining:0};
  const mover={id:'grindylow-extra-probe',name:'Probe mover',side:'pc' as const,x:footprintWidth(reactor),y:0,zFt:0,level:reactor.level,
   actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
   reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal' as const,initiative:1} as unknown as Combatant;
  const tileMap=new Map();
  const g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:mover.id,defensiveWindows:true,outcomeWindows:true}};
  const req=moveRequest('grindylow-extra-move',mover.id,'stride',mover.x+1,0,[mover.x+',0',(mover.x+1)+',0']);
  let next=dispatchCombatAction(initialCombatantSnapshot([reactor,mover]),req,0,g,rng);
  let offered=false;
  for(let i=0;next.snapshot.pending&&i<20;i++){
   const p=next.snapshot.pending,choice=p.choices.find(c=>c.reactorId===reactor.id&&c.actionId===REACTION);
   if(choice)offered=true;
   next=resumeCombatAction(next.snapshot,{id:req.id+':d:'+i,transactionId:req.id,windowId:p.windowId,choiceId:choice?.id??null},next.snapshot.revision,g,rng);
  }
  const after=next.snapshot.state.find(c=>c.id===reactor.id)!;
  const victim=next.snapshot.state.find(c=>c.id===mover.id)!;
  if(!offered||next.route.route!=='resolver'||next.route.result.status!=='completed'||victim.currentHp>=mover.currentHp||grindylowExtraReactionEligible(after,tentacle,encounter.id))
   result.issues.push('probe:grindylow-extra-tentacle-reaction');
 }
 return result.issues;
}
