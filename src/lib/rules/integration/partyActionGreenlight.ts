import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,suddenChargeRequest} from './basicCombatActions';
import {collectActionGrants} from '../imports/actionGrants';
import {suddenChargeStrikeChoices,SUDDEN_CHARGE} from './suddenCharge';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';

const rng={next:()=>0.999999};
/** Probe both legal forms of the existing native sequential activity: two
 * Strides alone and two Strides followed by the optional subordinate Strike.
 * Do not fabricate a weapon or bypass the native activity's target planner. */
export function probePartyActions(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const grant=collectActionGrants(actorIn).find(g=>g.actionId===SUDDEN_CHARGE);
 if(!grant)return [];
 const issues:string[]=[];
 const actor={...actorIn,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],heroPoints:0,flourishUsed:false} as Combatant;
 const target={id:'charge-probe-foe',name:'Probe foe',side:'enemy',x:3,y:0,zFt:0,level:actor.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const tileMap=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
 const selection={actorId:actor.id,first:{x:1,y:0},second:{x:2,y:0}};
 const initial=initialCombatantSnapshot([actor,target]);
 try{
  const choice=suddenChargeStrikeChoices(initial.state,selection,geometry)[0];
  if(!choice)issues.push('bind:no-legal-sudden-charge-strike');
  for(const strike of [undefined,...(choice?[{targetId:choice.targetId,weaponId:choice.weaponId}]:[])]){
   const request=suddenChargeRequest('owned-action-probe:'+String(!!strike),{...selection,...(strike?{strike}:{})});
   const run=dispatchCombatAction(initial,request,initial.revision,geometry,rng);
   if(run.route.route!=='resolver'||run.route.result.status!=='completed'){
    issues.push('probe:sudden-charge-'+(run.route.route==='resolver'?run.route.result.status:run.route.route));continue;
   }
   const a=run.snapshot.state.find(c=>c.id===actor.id)!;
   const t=run.snapshot.state.find(c=>c.id===target.id)!;
   if(a.x!==2||a.y!==0||a.actionsRemaining!==1||!a.flourishUsed)issues.push('probe:sudden-charge-movement-or-debit');
   if(a.attacksThisTurn!==Number(!!strike)|| (strike?t.currentHp>=target.currentHp:t.currentHp!==target.currentHp))
    issues.push('probe:sudden-charge-subordinate-strike');
  }
  const exhausted=initialCombatantSnapshot([{...actor,flourishUsed:true},target]);
  const rejected=dispatchCombatAction(exhausted,suddenChargeRequest('owned-action-probe:spent',selection),0,geometry,rng);
  if(rejected.route.route==='resolver'&&rejected.route.result.status==='completed')issues.push('probe:sudden-charge-flourish-reuse');
 }catch(e){issues.push('probe:sudden-charge:'+ (e instanceof Error?e.message:String(e)));}
 return [{sourceId:grant.source.id,route:SUDDEN_CHARGE,issues:[...new Set(issues)]}];
}
