import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,suddenChargeRequest,strikeRequest,viciousSwingRequest} from './basicCombatActions';
import {collectActionGrants} from '../imports/actionGrants';
import {suddenChargeStrikeChoices,SUDDEN_CHARGE} from './suddenCharge';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';
import {probeDoubleSlice} from './partyPairedGreenlight';
import {probeBattleMedicine} from './partyMedicineGreenlight';
import {VICIOUS_SWING} from './atomicStrike';
import {strikeVariantRequest} from './strikeVariants';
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
const INTIMIDATING_STRIKE='feats:lkcM4V3VDAtjlR9P';
function probeStrikeActivity(actorIn:Combatant,encounter:CombatEncounterData,route:typeof VICIOUS_SWING|typeof INTIMIDATING_STRIKE):OwnedReactionProbe[]{
 const swing=route===VICIOUS_SWING;
 const names=swing?['vicious swing','power attack']:['intimidating strike'];
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const feats=actorIn.feats?.filter(f=>names.includes(f.name.trim().toLowerCase())&&f.level<=actorIn.level)??[];
 return feats.flatMap(feat=>{
  const sourceId=ownedActionSource(feat);
  if(!sourceId)return [];
  const issues:string[]=[];
  const result={sourceId,route,issues};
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
    const special=swing?viciousSwingRequest('owned-strike:'+weapon.id,actor.id,target.id,weapon.id):strikeVariantRequest('owned-strike:'+weapon.id,actor.id,route,target.id,weapon.id);
    const run=(request:typeof ordinary,natural=11,start=snapshot)=>{let rolls=0;return dispatchCombatAction(start,request,0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});};
    const control=run(ordinary),activity=run(special);
    if(control.route.route!=='resolver'||control.route.result.status!=='completed'||activity.route.route!=='resolver'||activity.route.result.status!=='completed')throw Error('native Strike/activity unavailable');
    const damage=(s:typeof initial)=>s.receipts.at(-1)?.changes.find(c=>c.type==='strike.damage');
    const base=damage(control.snapshot),extra=damage(activity.snapshot);
    if(!base||!extra||base.data.critical!==false||extra.data.critical!==false)throw Error('comparable ordinary hits unavailable');
    const actual=activity.snapshot.state.find(a=>a.id===actor.id)!;
    const expected=swing?(actor.level>=18?3:actor.level>=10?2:1)*(Math.floor(weapon.damageDie/2)+1):0;
    const frightened=(s:typeof initial)=>s.state.find(c=>c.id===target.id)?.conditions.find(c=>c.name==='Frightened')?.value??0;
    const validDebit=(a:Combatant)=>a.actionsRemaining===1&&a.attacksThisTurn===(swing?2:1)&&!!a.flourishUsed===swing;
    if(Number(extra.data.amount)-Number(base.data.amount)!==expected)throw Error('extra weapon dice mismatch');
    if(!validDebit(actual))throw Error('action, MAP or Flourish mismatch');
    if(!swing&&(frightened(control.snapshot)!==0||frightened(activity.snapshot)!==1))throw Error('success fear rider mismatch');
    const check=(s:typeof initial)=>s.receipts.at(-1)?.changes.find(c=>c.type==='strike.check')?.data.degree;
    if(check(control.snapshot)!=='success'||check(activity.snapshot)!=='success')throw Error('ordinary success not verified');
    for(const natural of [1,20]){
     const normal=run(ordinary,natural),specialized=run(special,natural);
     if(normal.route.route!=='resolver'||normal.route.result.status!=='completed'||specialized.route.route!=='resolver'||specialized.route.result.status!=='completed')throw Error('degree probe did not settle');
     const degree=check(normal.snapshot),specialDegree=check(specialized.snapshot),after=specialized.snapshot.state.find(a=>a.id===actor.id)!;
     if(degree!==specialDegree||!validDebit(after))throw Error('degree-specific action or MAP mismatch');
     if(natural===1){if(!['failure','criticalFailure'].includes(String(degree))||damage(specialized.snapshot)||!swing&&frightened(specialized.snapshot)!==0)throw Error('miss inflicted damage or fear');}
     else {
      const a=damage(normal.snapshot),b=damage(specialized.snapshot);
      if(degree!=='criticalSuccess'||!a||!b||Number(b.data.amount)-Number(a.data.amount)!==2*expected)throw Error('critical damage delta mismatch');
      if(!swing&&frightened(specialized.snapshot)!==2)throw Error('critical fear rider mismatch');
     }
    }
    if(!swing){
     for(const immunity of ['fear','mental',weapon.damageType]){
      const resistant=initialCombatantSnapshot([actor,{...defender,immunities:[immunity]}]);
      const settled=run(special,11,resistant);
      if(settled.route.route!=='resolver'||settled.route.result.status!=='completed'||frightened(settled.snapshot)!==0)throw Error('immune target gained fear');
      if(immunity!==weapon.damageType&&settled.snapshot.state.find(c=>c.id===target.id)!.currentHp>=defender.currentHp)throw Error('fear immunity erased Strike damage');
     }
    }
    for(const blocked of [...(swing?[{...actor,flourishUsed:true}]:[]),{...actor,actionsRemaining:1},{...actor,finisherUsed:true},{...actor,feats:actor.feats?.filter(f=>!names.includes(f.name.trim().toLowerCase()))}]){
     const before=initialCombatantSnapshot([blocked,defender]);
     const rejected=dispatchCombatAction(before,special,0,geometry,{next:()=>{throw Error('rejected activity rolled');}});
     if(rejected.route.route!=='resolver'||rejected.route.result.status!=='rejected'||rejected.snapshot.revision!==0)throw Error('unavailable activity not rejected');
    }
    return [result];
   }catch(e){attempts.push(weapon.name+': '+(e instanceof Error?e.message:String(e)));}
  }
  issues.push('probe:'+route+':'+ (attempts.join('; ')||'no owned melee weapon').slice(0,300));
  return [result];
 });
}
export function probePartyActions(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 return [...probeDoubleSlice(actorIn,encounter),...probeBattleMedicine(actorIn,encounter),...probeSuddenCharge(actorIn,encounter),...probeStrikeActivity(actorIn,encounter,VICIOUS_SWING),...probeStrikeActivity(actorIn,encounter,INTIMIDATING_STRIKE)];
}
