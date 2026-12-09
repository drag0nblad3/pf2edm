import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest,resumeCombatAction} from './basicCombatActions';
import {collectActionGrants} from '../imports/actionGrants';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';

const REACTION='reaction:reactive-strike';
const rng={next:()=>0.999999};
const exactFeatId=(f:NonNullable<Combatant['feats']>[number])=>f.sourceLink?.documentId??f.publishedFeatSourceId??f.id;
/** Native movement-triggered Reactive Strike is only one trigger family.
 * Manipulate and ranged-attack interruptions still need native ownership.
 * This probe never grants the reaction or fabricates a weapon for its owner. */
export function probeMovementReaction(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const grant=collectActionGrants(actorIn).find(g=>g.actionId===REACTION);
 if(!grant)return [];
 const issues:string[]=[];
 const result={sourceId:grant.source.id,route:REACTION,issues,verified:false};
 if(grant.provenance==='legacy-capability'||grant.provenance==='acquired-feat'&&!actorIn.feats?.some(f=>exactFeatId(f)===grant.source.id&&f.level<=actorIn.level)){
  issues.push('bind:reactive-strike-exact-source-not-owned');return [result];
 }
 const reactor={...actorIn,x:0,y:0,zFt:0,conditions:[],heroPoints:0,reactionAvailable:true,reserveReactiveStrike:false,attacksThisTurn:2,actionsRemaining:0} as Combatant;
 const mover={id:'movement-reaction-probe',name:'Probe mover',side:'enemy',x:1,y:0,zFt:0,level:reactor.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const tileMap=new Map();
 const g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:mover.id,defensiveWindows:true,outcomeWindows:true}};
 function run(mode:'stride'|'step',accept:boolean,available:boolean){
  const req=moveRequest('reaction-probe',mover.id,mode,2,0,['1,0','2,0']);
  let next=dispatchCombatAction(initialCombatantSnapshot([{...reactor,reactionAvailable:available},mover]),req,0,g,rng);
  let offered=false;
  for(let i=0;next.snapshot.pending&&i<20;i++){
   const p=next.snapshot.pending,choice=p.choices.find(c=>c.reactorId===reactor.id&&c.actionId===REACTION);
   if(choice)offered=true;
   next=resumeCombatAction(next.snapshot,{id:req.id+':decision:'+i,transactionId:req.id,windowId:p.windowId,choiceId:choice&&accept?choice.id:null},next.snapshot.revision,g,rng);
  }
  if(next.route.route!=='resolver'||next.route.result.status!=='completed'||next.snapshot.pending)throw Error('Native movement transaction did not settle');
  const a=next.snapshot.state.find(c=>c.id===reactor.id)!,t=next.snapshot.state.find(c=>c.id===mover.id)!;
  if(t.x!==2||t.y!==0||t.actionsRemaining!==2)throw Error('Movement position or action debit mismatch');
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
 issues.push('bind:reactive-strike-manipulate-and-ranged-triggers-unverified');
 return [result];
}
