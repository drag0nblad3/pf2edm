import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,suddenChargeRequest,strikeRequest,viciousSwingRequest} from './basicCombatActions';
import {collectActionGrants} from '../imports/actionGrants';
import {suddenChargeStrikeChoices,SUDDEN_CHARGE} from './suddenCharge';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';
import {VICIOUS_SWING} from './atomicStrike';
import {lookupArchivedFeatMechanics} from '../../../data/compendium/feat-facts';
import links from '../../../data/compendium/feats-source-links.json';

/** Exact archived action identity, not admission to the passive-rule catalog. */
function ownedActionSource(feat:NonNullable<Combatant['feats']>[number]):string|undefined{
 const link=feat.sourceLink;
 if(link&&(link.revision!==links.revision||feat.publishedFeatSourceId&&feat.publishedFeatSourceId!==link.documentId))return;
 const sourceId=link?.documentId??feat.publishedFeatSourceId??(feat.id.startsWith('feats:')?feat.id:'feats:'+feat.id);
 const record=lookupArchivedFeatMechanics(sourceId);
 return record&&record.name.trim().toLowerCase()===feat.name.trim().toLowerCase()?sourceId:undefined;
}

const rng={next:()=>0.999999};
/** Probe both legal forms of the existing native sequential activity: two
 * Strides alone and two Strides followed by the optional subordinate Strike.
 * Do not fabricate a weapon or bypass the native activity's target planner. */
function probeSuddenCharge(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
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

/** Probe acquired Strike activities against their ordinary Strike control.
 * The owner retains the actual inventory and feat source; only the opponent
 * and deterministic dice are synthetic. */
function probeViciousSwing(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const feats=actorIn.feats?.filter(f=>['vicious swing','power attack'].includes(f.name.trim().toLowerCase())&&f.level<=actorIn.level)??[];
 return feats.flatMap(feat=>{
  const sourceId=ownedActionSource(feat);
  if(!sourceId)return [];
  const issues:string[]=[];
  const result={sourceId,route:VICIOUS_SWING,issues};
  const actor={...actorIn,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],heroPoints:0,flourishUsed:false,finisherUsed:false} as Combatant;
  const target={id:'swing-probe-foe',name:'Probe foe',side:'enemy',x:1,y:0,zFt:0,level:actor.level,
   actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
   reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
  const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
  const initial=initialCombatantSnapshot([actor,target]);
  const attempts:string[]=[];
  for(const weapon of actor.weapons.filter(w=>!w.isRanged)){
   try{
    // A natural 11, ordinary hit: match target AC to the weapon's effective
    // attack band and verify the actual degree before comparing damage.
    const defender={...target,ac:Math.max(1,weapon.attackBonus+6)};
    const snapshot=initialCombatantSnapshot([actor,defender]);
    const ordinary=strikeRequest('swing-control:'+weapon.id,actor.id,target.id,weapon.id);
    const special=viciousSwingRequest('swing-owned:'+weapon.id,actor.id,target.id,weapon.id);
    const run=(request:typeof ordinary,natural=11)=>{let rolls=0;return dispatchCombatAction(snapshot,request,0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});};
    const control=run(ordinary),swing=run(special);
    if(control.route.route!=='resolver'||control.route.result.status!=='completed'||swing.route.route!=='resolver'||swing.route.result.status!=='completed')throw Error('native Strike/activity unavailable');
    const damage=(s:typeof initial)=>s.receipts.at(-1)?.changes.find(c=>c.type==='strike.damage');
    const base=damage(control.snapshot),extra=damage(swing.snapshot);
    if(!base||!extra||base.data.critical!==false||extra.data.critical!==false)throw Error('comparable ordinary hits unavailable');
    const actual=swing.snapshot.state.find(a=>a.id===actor.id)!;
    const expected=(actor.level>=18?3:actor.level>=10?2:1)*(Math.floor(weapon.damageDie/2)+1);
    if(Number(extra.data.amount)-Number(base.data.amount)!==expected)throw Error('extra weapon dice mismatch');
    if(actual.actionsRemaining!==1||actual.attacksThisTurn!==2||!actual.flourishUsed)throw Error('action, MAP or Flourish mismatch');
    const check=(s:typeof initial)=>s.receipts.at(-1)?.changes.find(c=>c.type==='strike.check')?.data.degree;
    if(check(control.snapshot)!=='success'||check(swing.snapshot)!=='success')throw Error('ordinary success not verified');
    for(const natural of [1,20]){
     const normal=run(ordinary,natural),specialized=run(special,natural);
     if(normal.route.route!=='resolver'||normal.route.result.status!=='completed'||specialized.route.route!=='resolver'||specialized.route.result.status!=='completed')throw Error('degree probe did not settle');
     const degree=check(normal.snapshot),specialDegree=check(specialized.snapshot),after=specialized.snapshot.state.find(a=>a.id===actor.id)!;
     if(degree!==specialDegree||after.actionsRemaining!==1||after.attacksThisTurn!==2||!after.flourishUsed)throw Error('degree-specific action or MAP mismatch');
     if(natural===1){if(!['failure','criticalFailure'].includes(String(degree))||damage(specialized.snapshot))throw Error('miss inflicted damage');}
     else {
      const a=damage(normal.snapshot),b=damage(specialized.snapshot);
      if(degree!=='criticalSuccess'||!a||!b||Number(b.data.amount)-Number(a.data.amount)!==2*expected)throw Error('critical extra dice mismatch');
     }
    }
    for(const blocked of [{...actor,flourishUsed:true},{...actor,actionsRemaining:1},{...actor,finisherUsed:true},{...actor,feats:actor.feats?.filter(f=>!['vicious swing','power attack'].includes(f.name.trim().toLowerCase()))}]){
     const before=initialCombatantSnapshot([blocked,defender]);
     const rejected=dispatchCombatAction(before,special,0,geometry,{next:()=>{throw Error('rejected activity rolled');}});
     if(rejected.route.route!=='resolver'||rejected.route.result.status!=='rejected'||rejected.snapshot.revision!==0)throw Error('unavailable activity not rejected');
    }
    return [result];
   }catch(e){attempts.push(weapon.name+': '+(e instanceof Error?e.message:String(e)));}
  }
  issues.push('probe:vicious-swing:'+ (attempts.join('; ')||'no owned melee weapon').slice(0,300));
  return [result];
 });
}
export function probePartyActions(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 return [...probeSuddenCharge(actorIn,encounter),...probeViciousSwing(actorIn,encounter)];
}
