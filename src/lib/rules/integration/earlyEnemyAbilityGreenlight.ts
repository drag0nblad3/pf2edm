import {encounterOutcome} from '../combat/encounterOutcome';
import {settledEncounterVitality} from './sessionVitality';
import {advanceElapsedConditions} from './elapsedConditions';
import {isDniAbilityClause} from '../../compendium/contentDni';
import {reconcileLinkedCombatants} from './linkedCombatants';
import {incrementCumulativeDecay,shadowEnfeeblementPolicy} from '../effects/cumulativeDecay';
import type {Combatant,CombatEncounterData,EnemyAbility,GridTile} from '../../../types/pf2e';
import type {RandomSource} from '../core/contracts';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest,moveRequest,pairedActivityRequest,equipmentRequest} from './basicCombatActions';
import {hideRequest,ownsSlinkInShadows,encounterHideShelter} from './combatHide';
import {detectionFor} from '../combat/stealthDetection';
import {packSeekRequest} from './packAnimalSeek';
import {publishedMotionSenseRange,ownedSenseSource} from './publishedSenseSource';
import {publishedTremorsenseRange} from './impreciseGroundSense';
import {publishedWavesenseRange,publishedPreciseWavesenseRange} from './impreciseWaterSense';
import {ownsClingingSuckers,clingingHolderOffGuard,clingingCheckpointIssue} from './clingingAttachment';
import {monsterGrabRequest,reviewedGrabWeapon} from './monsterGrab';
import {reviewedBosunPike,reviewedBosunFist} from './bosunPike';
import {publishedPhysicalWeaponIssue} from './publishedReloadStock';
import {publishedAffliction} from '../imports/publishedAfflictions';
import {ownedStrikeAfflictionWeapon} from './strikeAffliction';
import {bindPublishedMonsterSave,publishedSaveAction} from './publishedMonsterSaveAbilities';
import {routeNativeDamageRequest} from './nativeDamageRequest';
import {reviewedSaveAbilityRequest} from './reviewedSaveAbility';
import {effectiveAfflictionSource} from './afflictionConditions';
import {isElementalResonanceRoot,elementalResonanceModifiers,elementalWispAidDegree} from './lowLevelMonsterPassives';
import {getEffectiveAC} from '../combat/statistics';
import {movementAllowanceFt} from '../combat/reachability';
import {unseenStateFor} from '../combat/conditionState';
import {buildTileMap,footprintWidth} from '../combat/gridGeometry';
import {monsterAbilityRuleKey} from '../../monsterRules';
import {instantiateCreature,lookupCreature} from '../../bestiary';
import {decideEnemyAction,type EnemyDecision} from '../combat/enemyAI';
import {initializeCombatants} from '../combat/encounterInitialization';
import {removeCondition} from '../combat/conditionState';
import {nativeEnemyDecisionRequest} from './enemyDecisionRequest';
import {immediateNativeFollowupHit} from './basicCombatActions';
import {animalShieldCover} from './animalShield';
import {embeddedTooth} from './embeddedInjury';
import {pharyngealJawsBonus} from './monsterGrab';
import {illuminationCondition,TORCH_SOURCE} from './illumination';

const maxRandom:RandomSource={next:()=>0.999999};
const minRandom:RandomSource={next:()=>0};
const midRandom:RandomSource={next:()=>0.5};

function probePc(actor:Combatant,x:number,y=actor.y):Combatant{
 return {
  id:'early-greenlight-probe',name:'Greenlight probe',side:'pc',x,y,zFt:0,level:actor.level,size:'Medium',
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:10+actor.level*2,speedFt:25,vision:'normal',initiative:1,
  perception:actor.level+3,saves:{fortitude:actor.level+3,reflex:actor.level+3,will:actor.level+3},skills:{stealth:0},
  traits:['humanoid'],immunities:[],resistances:[],weaknesses:[],
 } as unknown as Combatant;
}

function arena(encounter:CombatEncounterData,tiles:GridTile[]=[],ambientLight:CombatEncounterData['ambientLight']='bright'){
 const a={...encounter,gridWidth:Math.max(encounter.gridWidth??0,16),gridHeight:Math.max(encounter.gridHeight??0,16),ambientLight,terrainTiles:tiles} as CombatEncounterData;
 const tileMap=buildTileMap(tiles);
 return {encounter:a,tileMap,strike:{encounter:a,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'',defensiveWindows:true,outcomeWindows:true,nowSeconds:0}};
}

/** Exercise native PACK_SEEK for owned published Motion Sense, Tremorsense
 * and Wavesense through real transactions (never passive range checks). */
export function senseSeekGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const key=monsterAbilityRuleKey(ability);
 const isMotion=key.startsWith('motion-sense');
 const isTremor=key.startsWith('tremorsense');
 const isWave=key==='wavesense'||key.startsWith('wavesense-');
 if(!isMotion&&!isTremor&&!isWave)return undefined;
 const source=ownedSenseSource(actor);
 if(!source)return ['Owned published sense source unavailable'];
 const range=isMotion?publishedMotionSenseRange(actor):isTremor?publishedTremorsenseRange(actor):publishedWavesenseRange(actor)??publishedPreciseWavesenseRange(actor);
 if(range===undefined)return ['Published sense range not bound on spawned actor'];
 const issues:string[]=[];
 const waterTiles:GridTile[]=isWave?Array.from({length:6},(_,i)=>({x:1+i,y:1,terrain:'water' as const})):[];
 const g=arena(encounter,waterTiles,'dark');
 const observer:Combatant={...actor,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,vision:'normal',conditions:[{name:'Blinded'}]};
 const control:Combatant={...observer,monsterSaveRoot:undefined,abilities:[]};
 g.strike.turnOwnerId=observer.id;
 try{
  const target:Combatant={...probePc(observer,3,1),skills:{stealth:-5},conditions:[{name:'Undetected',vsId:observer.id}]};
  const seek=(obs:Combatant,t:Combatant,geom=g)=>{
   geom.strike.turnOwnerId=obs.id;
   const run=dispatchCombatAction(initialCombatantSnapshot([obs,t]),packSeekRequest('sense-seek',obs.id),0,geom as never,maxRandom);
   if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('Native Seek did not complete');
   const nextObs=run.snapshot.state.find(c=>c.id===obs.id)!;
   const nextTarget=run.snapshot.state.find(c=>c.id===t.id)!;
   if(nextObs.actionsRemaining!==obs.actionsRemaining-1)throw Error('Native Seek did not debit 1 action');
   return unseenStateFor(nextTarget,nextObs);
  };
  const expected=isMotion||isWave&&publishedPreciseWavesenseRange(actor)!==undefined?null:'hidden';
  if(seek(observer,target)!==expected)issues.push(ability.name+' did not resolve expected Seek detection ('+String(expected)+')');
  // Imprecise senses must not upgrade Hidden to Observed without precise sight.
  if(!isMotion){
   const hiddenTarget:Combatant={...target,conditions:[{name:'Hidden',vsId:observer.id}]};
   if(expected==='hidden'&&seek(observer,hiddenTarget)!=='hidden')issues.push('Imprecise '+ability.name+' promoted Hidden to Observed without vision');
  }
  // Control without the sense cannot detect in darkness while Blinded.
  const controlTarget:Combatant={...target,conditions:[{name:'Undetected',vsId:control.id}]};
  if(seek(control,controlTarget)!=='undetected')issues.push('Blinded control detected target without '+ability.name);
  // Medium mismatch must fail closed (airborne for tremorsense; dry land for wavesense).
  if(isTremor){
   const airborne:Combatant={...target,conditions:[{name:'Undetected',vsId:observer.id},{name:'Flying'}]};
   if(seek(observer,airborne)!=='undetected')issues.push('Tremorsense detected airborne target');
  }
  if(isWave){
   const dry=arena(encounter,[],'dark');
   if(seek(observer,target,dry)!=='undetected')issues.push('Wavesense detected target without connected water');
  }
 }catch(e){issues.push('Native sense Seek probe failed: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return issues;
}

/** Exercise Grindylow Clinging Suckers: Tentacle hit -> native Grab attaches
 * without Immobilized, applies Off-Guard to Grindylow and -5 ft Speed to
 * Medium-or-smaller target, and translates Grindylow when target Strides. */
export function clingingSuckersGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 if(monsterAbilityRuleKey(ability)!=='clinging-suckers')return undefined;
 const tentacle=actor.weapons.find(w=>ownsClingingSuckers(actor,w));
 if(!tentacle||!reviewedGrabWeapon(actor,tentacle))return ['Exact owned Clinging Suckers tentacle unavailable'];
 const issues:string[]=[];
 const g=arena(encounter);
 const origin:Combatant={...actor,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:false,sourceScopedEffects:undefined,conditions:[]};
 const athletics=origin.skills?.athletics??0;
 const medium:Combatant={...probePc(origin,3,2),ac:5,size:'Medium',speedFt:25,saves:{fortitude:athletics+1,reflex:0,will:0}};
 const large:Combatant={...medium,id:'clinging-large',size:'Large'};
 g.strike.turnOwnerId=origin.id;
 try{
  const strike=dispatchCombatAction(initialCombatantSnapshot([origin,medium]),strikeRequest('clinging:strike',origin.id,medium.id,tentacle.id),0,g as never,maxRandom);
  if(strike.route.route!=='resolver'||strike.route.result.status!=='completed')return ['Tentacle Strike failed'];
  const grab=dispatchCombatAction(strike.snapshot,monsterGrabRequest('clinging:grab',origin.id,medium.id),strike.snapshot.revision,g as never,midRandom);
  if(grab.route.route!=='resolver'||grab.route.result.status!=='completed')return ['Native clinging Grab failed'];
  const attachedGrindy=grab.snapshot.state.find(c=>c.id===origin.id)!;
  const attachedTarget=grab.snapshot.state.find(c=>c.id===medium.id)!;
  const hold=attachedTarget.conditions.find(c=>c.name==='Grabbed'&&c.sourceId===origin.id);
  if(hold?.attachment!=='clinging-suckers')issues.push('Clinging Grab did not stamp clinging-suckers attachment');
  if(!clingingHolderOffGuard(attachedGrindy,grab.snapshot.state))issues.push('Attached Grindylow not Off-Guard');
  if(getEffectiveAC(attachedGrindy,attachedTarget,grab.snapshot.state,g.tileMap,{ranged:false}).ac!==getEffectiveAC(origin,medium,[origin,medium],g.tileMap,{ranged:false}).ac-2)
   issues.push('Attached Grindylow AC did not apply Off-Guard');
  if(movementAllowanceFt(attachedTarget,grab.snapshot.state,'stride')!==20)issues.push('Medium clinging victim did not take -5 ft Speed penalty');
  if(clingingCheckpointIssue(grab.snapshot.state))issues.push('Clinging checkpoint validation rejected live hold');
  // Target can still Stride (not Immobilized) and drags the attached Grindylow along.
  const moveGeom={...g,strike:{...g.strike,turnOwnerId:attachedTarget.id}};
  const moved=dispatchCombatAction(grab.snapshot,moveRequest('clinging:stride',attachedTarget.id,'stride',4,2),grab.snapshot.revision,moveGeom as never,midRandom);
  if(moved.route.route!=='resolver'||moved.route.result.status!=='completed')issues.push('Clinging victim could not Stride while attached');
  else{
   const movedGrindy=moved.snapshot.state.find(c=>c.id===origin.id)!;
   const movedTarget=moved.snapshot.state.find(c=>c.id===medium.id)!;
   if(movedTarget.x!==4||movedGrindy.x!==3||movedGrindy.y!==2)issues.push('Attached Grindylow did not translate with Striding victim');
  }
  // Large creature takes no Speed penalty while attached.
  const largeHold:Combatant={...large,conditions:hold?[hold]:[]};
  if(movementAllowanceFt(largeHold,[attachedGrindy,largeHold],'stride')!==25)issues.push('Large victim erroneously took clinging Speed penalty');
 }catch(e){issues.push('Clinging Suckers probe failed: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return issues;
}

/** Exercise Bosun Pike and Strike through real native pairedActivityRequest
 * for both the 5-ft reposition branch and the nonlethal fist follow-up branch. */
export function pikeAndStrikeGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 if(monsterAbilityRuleKey(ability)!=='pike-and-strike')return undefined;
 const pike=reviewedBosunPike(actor),fist=reviewedBosunFist(actor);
 if(!pike||!fist)return ['Exact Bosun pike or fist occurrence unavailable'];
 const issues:string[]=[];
 const g=arena(encounter);
 let origin:Combatant={...actor,x:3,y:3,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const target:Combatant={...probePc(origin,4,3),ac:10};
 g.strike.turnOwnerId=origin.id;
 try{
  if(publishedPhysicalWeaponIssue(origin,pike)){
   const draw=dispatchCombatAction(initialCombatantSnapshot([origin,target]),equipmentRequest('pike:draw',origin.id,'basic:draw',{kind:'weapon',weaponId:pike.id}),0,g as never,maxRandom);
   const owner=draw.snapshot.state.find(c=>c.id===origin.id);
   if(draw.route.route!=='resolver'||draw.route.result.status!=='completed'||!owner||owner.actionsRemaining!==2||publishedPhysicalWeaponIssue(owner,pike))return ['Native pike Draw unavailable'];
   origin=owner;
  }
  const remaining=origin.actionsRemaining-2;
  // Branch 1: Pike hit + 5-ft reposition within reach.
  const shiftHit=dispatchCombatAction(initialCombatantSnapshot([origin,target]),pairedActivityRequest('pike:shift-hit','pike-and-strike',origin.id,target.id,[pike.id]),0,g as never,maxRandom);
  if(shiftHit.route.route!=='resolver'||shiftHit.route.result.status!=='completed')issues.push('Pike reposition branch failed to settle');
  else{
   const o=shiftHit.snapshot.state.find(c=>c.id===origin.id)!,t=shiftHit.snapshot.state.find(c=>c.id===target.id)!;
   if(o.actionsRemaining!==remaining||o.attacksThisTurn!==1||t.currentHp>=target.currentHp||(t.x===target.x&&t.y===target.y))
    issues.push('Pike reposition hit did not debit 2 actions, damage, and shift target');
  }
  // Branch 1 miss: no reposition.
  const shiftMiss=dispatchCombatAction(initialCombatantSnapshot([origin,{...target,ac:40}]),pairedActivityRequest('pike:shift-miss','pike-and-strike',origin.id,target.id,[pike.id]),0,g as never,minRandom);
  if(shiftMiss.route.route==='resolver'&&shiftMiss.route.result.status==='completed'){
   const t=shiftMiss.snapshot.state.find(c=>c.id===target.id)!;
   if(t.x!==target.x||t.y!==target.y)issues.push('Pike miss erroneously repositioned target');
  }
  // Branch 2: Pike hit + Fist follow-up at shared initial MAP.
  const fistHit=dispatchCombatAction(initialCombatantSnapshot([origin,target]),pairedActivityRequest('pike:fist-hit','pike-and-strike',origin.id,target.id,[pike.id,fist.id]),0,g as never,maxRandom);
  if(fistHit.route.route!=='resolver'||fistHit.route.result.status!=='completed')issues.push('Pike fist follow-up branch failed to settle');
  else{
   const o=fistHit.snapshot.state.find(c=>c.id===origin.id)!,t=fistHit.snapshot.state.find(c=>c.id===target.id)!;
   const shiftDmg=shiftHit.route.route==='resolver'&&shiftHit.route.result.status==='completed'?target.currentHp-shiftHit.snapshot.state.find(c=>c.id===target.id)!.currentHp:0;
   if(o.actionsRemaining!==remaining||o.attacksThisTurn!==2||target.currentHp-t.currentHp<=shiftDmg)
    issues.push('Pike fist follow-up did not debit 2 actions, record 2 attacks, and deal follow-up damage');
  }
  // Branch 2 miss: Fist skipped, attacksThisTurn only 1.
  const fistMiss=dispatchCombatAction(initialCombatantSnapshot([origin,{...target,ac:40}]),pairedActivityRequest('pike:fist-miss','pike-and-strike',origin.id,target.id,[pike.id,fist.id]),0,g as never,minRandom);
  if(fistMiss.route.route==='resolver'&&fistMiss.route.result.status==='completed'){
   const o=fistMiss.snapshot.state.find(c=>c.id===origin.id)!;
   if(o.actionsRemaining!==remaining||o.attacksThisTurn!==1)issues.push('Pike miss did not skip fist follow-up');
  }
 }catch(e){issues.push('Pike and Strike probe failed: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return issues;
}

/** Exercise passive published Strike & Swarm afflictions (e.g. Putrid Plague,
 * Spider Swarm Venom) through real native Strike or Swarming Bites execution. */
export function strikeAfflictionGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const parentId=actor.monsterSaveRoot?.parentId;
 if(actor.side!=='enemy'||ability.type!=='passive'||!parentId)return undefined;
 const b=publishedAffliction(parentId);
 if(!b)return undefined;
 const root=lookupCreature(parentId);
 const match=root?.abilities.find(a=>a.name===ability.name&&a.action==='passive'&&a.traits.includes(b.review.definition.kind));
 if(!match||ability.description!=='Published rule (manual unless separately automated): '+match.text)return undefined;
 const sourceItemId=b.source.rootId+'/item:'+b.source.itemId;
 const eff=effectiveAfflictionSource(b,actor.effectiveCreatureTemplate??'none');
 const issues:string[]=[];
 const g=arena(encounter);
 const origin:Combatant={...actor,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 g.strike.turnOwnerId=origin.id;
 try{
  if('strikeId' in b.source){
   const {strikeId}=b.source,w=origin.weapons.find(v=>v.id===strikeId);
   if(!w||!ownedStrikeAfflictionWeapon(origin,w,encounter))return ['Published affliction Strike not bound'];
   // Hit + ordinary failed Fortitude save -> Stage 1 Affliction applied.
   const failTarget:Combatant={...probePc(origin,3,2),ac:5,saves:{fortitude:0,reflex:0,will:0,[eff.save]:eff.dc-12}};
   const failRun=dispatchCombatAction(initialCombatantSnapshot([origin,failTarget]),strikeRequest('affliction:fail',origin.id,failTarget.id,w.id),0,g as never,midRandom);
   if(failRun.route.route!=='resolver'||failRun.route.result.status!=='completed')return ['Affliction Strike did not settle'];
   const afterFail=failRun.snapshot.state.find(c=>c.id===failTarget.id)!;
   const carrier=afterFail.conditions.find(c=>c.name==='Affliction'&&c.affliction?.sourceItemId===sourceItemId);
   if(carrier?.affliction?.occurrence.lifecycle.stage!==1)issues.push(ability.name+' failed save did not apply Stage 1 Affliction');
   // Hit + succeeded Fortitude save -> Strike hits, no Affliction applied.
   const passTarget:Combatant={...probePc(origin,3,2),ac:5,saves:{fortitude:0,reflex:0,will:0,[eff.save]:eff.dc+20}};
   const passRun=dispatchCombatAction(initialCombatantSnapshot([origin,passTarget]),strikeRequest('affliction:pass',origin.id,passTarget.id,w.id),0,g as never,maxRandom);
   if(passRun.route.route!=='resolver'||passRun.route.result.status!=='completed')issues.push('Affliction Strike pass probe did not settle');
   else if(passRun.snapshot.state.find(c=>c.id===passTarget.id)?.conditions.some(c=>c.name==='Affliction'))issues.push(ability.name+' applied Affliction on successful save');
   // Immune target skips exposure while still taking Strike damage.
   const immuneTarget:Combatant={...failTarget,immunities:[b.review.definition.kind]};
   const immRun=dispatchCombatAction(initialCombatantSnapshot([origin,immuneTarget]),strikeRequest('affliction:immune',origin.id,immuneTarget.id,w.id),0,g as never,maxRandom);
   if(immRun.route.route==='resolver'&&immRun.route.result.status==='completed'){
    const afterImm=immRun.snapshot.state.find(c=>c.id===immuneTarget.id)!;
    if(afterImm.currentHp>=immuneTarget.currentHp||afterImm.conditions.some(c=>c.name==='Affliction'))issues.push(ability.name+' immune target handling differs');
   }
   return issues;
  }
  if('abilityItemId' in b.source){
   const actionId=publishedSaveAction(parentId+'/item:'+b.source.abilityItemId);
   if(!actionId)return ['Swarm affliction carrier ability not bound'];
   const bound=bindPublishedMonsterSave(origin,actionId,g.strike);
   if(!bound||bound.exposure?.sourceItemId!==sourceItemId)return ['Swarm affliction carrier ability not bound'];
   const failTarget:Combatant={...probePc(origin,origin.x,origin.y),saves:{fortitude:0,reflex:0,will:0,[bound.save]:bound.dc-12,[eff.save]:eff.dc-12}};
   const req=reviewedSaveAbilityRequest('swarm-aff:fail',origin.id,actionId,{kind:'area'});
   const run=routeNativeDamageRequest(initialCombatantSnapshot([origin,failTarget]),req,g.strike,midRandom);
   if(run?.route.kind!=='native'||run.route.result.status!=='completed')return ['Swarm affliction carrier failed to settle'];
   const afterFail=run.route.result.snapshot.state.find(c=>c.id===failTarget.id)!;
   if(afterFail.conditions.find(c=>c.name==='Affliction'&&c.affliction?.sourceItemId===sourceItemId)?.affliction?.occurrence.lifecycle.stage!==1)
    issues.push(ability.name+' failed swarm save did not apply Stage 1 Affliction');
   const immTarget:Combatant={...failTarget,immunities:[b.review.definition.kind]};
   const immRun=routeNativeDamageRequest(initialCombatantSnapshot([origin,immTarget]),reviewedSaveAbilityRequest('swarm-aff:imm',origin.id,actionId,{kind:'area'}),g.strike,midRandom);
   if(immRun?.route.kind==='native'&&immRun.route.result.status==='completed'){
    if(immRun.route.result.snapshot.state.find(c=>c.id===immTarget.id)?.conditions.some(c=>c.name==='Affliction'))issues.push(ability.name+' applied to immune target');
   }
   return issues;
  }
 }catch(e){issues.push('Affliction probe failed: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return issues;
}

/** Exercise Earth/Fire/Water Wisp Resonance aura and In Concert Aid upgrade. */
export function elementalWispPassiveGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const parentId=actor.monsterSaveRoot?.parentId;
 if(!parentId||!isElementalResonanceRoot(parentId))return undefined;
 const key=monsterAbilityRuleKey(ability);
 if(key==='in-concert'){
  const control:Combatant={...actor,abilities:actor.abilities?.filter(a=>a.name!==ability.name)};
  const issues:string[]=[];
  if(elementalWispAidDegree(actor,'criticalFailure')!=='failure'||elementalWispAidDegree(actor,'success')!=='criticalSuccess'||
     elementalWispAidDegree(actor,'failure')!=='failure'||elementalWispAidDegree(actor,'criticalSuccess')!=='criticalSuccess')
   issues.push('In Concert Aid degree upgrade differs');
  if(elementalWispAidDegree(control,'criticalFailure')!=='criticalFailure'||elementalWispAidDegree(control,'success')!=='success')
   issues.push('In Concert leaked to control without ability');
  return issues;
 }
 if(key==='resonance'){
  const element=(ability.traits??[]).find(t=>['earth','fire','water'].includes(t.toLowerCase()))?.toLowerCase();
  if(!element)return ['Resonance element trait missing'];
  const issues:string[]=[];
  const g=arena(encounter);
  const wisp:Combatant={...actor,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  const ally:Combatant={...probePc(wisp,5,2),id:'res-ally',traits:['humanoid']};
  const far:Combatant={...ally,id:'res-far',x:12,y:2};
  const state=[wisp,ally,far];
  if(elementalResonanceModifiers(wisp,state,[],g.tileMap).reduce((n,m)=>n+m.value,0)!==1)issues.push('Resonance did not empower matching elemental wisp');
  if(elementalResonanceModifiers(ally,state,[element],g.tileMap).reduce((n,m)=>n+m.value,0)!==1)issues.push('Resonance did not empower matching-element effect within 30 ft');
  if(elementalResonanceModifiers(ally,state,['cold'],g.tileMap).length)issues.push('Resonance leaked to unrelated effect trait');
  if(elementalResonanceModifiers(far,state,[element],g.tileMap).length)issues.push('Resonance exceeded 30-ft aura range');
  const w=wisp.weapons.find(v=>!v.isRanged);
  if(w){
   const control:Combatant={...wisp,abilities:wisp.abilities?.filter(a=>a.name!==ability.name)};
   const strikeDmg=(attacker:Combatant,ac:number)=>{
    const t:Combatant={...probePc(attacker,3,2),ac,currentHp:200,maxHp:200};
    g.strike.turnOwnerId=attacker.id;
    const run=dispatchCombatAction(initialCombatantSnapshot([attacker,t]),strikeRequest('res:strike',attacker.id,t.id,w.id),0,g as never,midRandom);
    if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('Resonance Strike did not settle');
    return 200-run.snapshot.state.find(c=>c.id===t.id)!.currentHp;
   };
   if(strikeDmg(control,w.attackBonus+12)!==0||strikeDmg(wisp,w.attackBonus+12)<=0)
    issues.push('Resonance did not add +1 status bonus to native Strike attack');
   if(strikeDmg(wisp,w.attackBonus+5)!==strikeDmg(control,w.attackBonus+5)+1)
    issues.push('Resonance did not add +1 status bonus to native Strike damage');
  }
  return issues;
 }
 return undefined;
}


/** Native paid Hide and Sneak from the actual owned creature. The small
 * test arena supplies a local light and objects, not fabricated creature
 * statistics, and verifies the existing observer-relative detection owner. */
export function castShadowStealthGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 if(monsterAbilityRuleKey(ability)!=='slink-in-shadows')return;
 if(!ownsSlinkInShadows(actor))return ['Unbound Slink in Shadows'];
 const a={...actor,x:3,y:3,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const target={...probePc(a,8,3),vision:'darkvision' as const,perception:0};
 const crates:GridTile[]=Array.from({length:footprintWidth(a)},(_,i)=>({x:2,y:3+i,terrain:'cover',objectKind:'crate'}));
 const g=arena(encounter,crates,'dark');
 const lamp={id:'stealth-probe-light',label:'Lamp',x:0,y:3,brightRadiusFt:30,dimRadiusFt:40};
 const geometry={...g,strike:{...g.strike,turnOwnerId:a.id,lightSources:[lamp]}};
 try{
  const state=[a,target];
  if(!encounterHideShelter(state,a,geometry.strike)(target).specialShelter)return ['Cast object shadow unavailable'];
  const hide=dispatchCombatAction(initialCombatantSnapshot(state),hideRequest('slink-hide-probe',a.id),0,geometry,maxRandom);
  if(hide.route.route!=='resolver'||hide.route.result.status!=='completed'||hide.snapshot.state[0].actionsRemaining!==2||detectionFor(hide.snapshot.state[0].conditions,target.id)!=='hidden')return ['Native Hide did not establish detection'];
  const sneak=dispatchCombatAction(hide.snapshot,moveRequest('slink-sneak-probe',a.id,'sneak',6,3),hide.snapshot.revision,geometry,maxRandom);
  if(sneak.route.route!=='resolver'||sneak.route.result.status!=='completed'||sneak.snapshot.state[0].actionsRemaining!==1||sneak.snapshot.state[0].x!==6||detectionFor(sneak.snapshot.state[0].conditions,target.id)!=='undetected')return ['Native Fly-Speed Sneak did not settle detection'];
  return [];
 }catch(e){return ['Cast-shadow stealth: '+String(e).slice(0,120)];}
}

import {spellEffectImmunity} from './spellDisruption';
import {ordinaryDemoralizeEligible} from './combatDemoralize';
import {ordinaryFeintAvailable,demoralizeRequest,feintRequest} from './ordinaryTacticalActions';
import {chooseAstralPounce,astralPounceRequest,ownsAstralPounce} from './astralPounce';
import {ownedStrikeSaveRider} from './strikeSaveRider';
import {chooseStealShadow,stealShadowRequest} from './stealShadow';

/** Ordinary early encounter routes already owned by the native registry.
 * Preserve partial status when a published clause still cannot execute. */
export function earlyOrdinaryAbilityIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const sourceKey=monsterAbilityRuleKey(ability);
 const key=sourceKey==='mutilating-bite'?'loathsome-bite':sourceKey;
 if(!['swarm-mind','astral-pounce','loathsome-bite','steal-shadow','shadow-spawn'].includes(key))return;
 const g=arena(encounter),a={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,abilityResources:undefined};
 const t={...probePc(a,2,1),ac:5,saves:{fortitude:-20,reflex:-20,will:-20},skills:{stealth:0,intimidation:10,deception:10}};
 g.strike.turnOwnerId=a.id;
 try{
  if(key==='swarm-mind'){
   if(!a.immunities?.includes('swarm-mind'))return ['Conditional mental immunity not projected'];
   const hero={...t,actionsRemaining:3};
   g.strike.turnOwnerId=hero.id;
   const control={...a,immunities:a.immunities.filter(i=>i!=='swarm-mind')};
   if(ordinaryDemoralizeEligible(hero,a)||!ordinaryDemoralizeEligible(hero,control)||ordinaryFeintAvailable([hero,a],hero.id,a.id,g.strike)||!ordinaryFeintAvailable([hero,control],hero.id,control.id,g.strike))return ['Limited mental skill immunity differs'];
   if(!spellEffectImmunity(a,{id:'swarm-direct',traits:['mental'],targetType:'singleEnemy'}).includes('swarm-mind')||spellEffectImmunity(a,{id:'swarm-area',traits:['mental'],targetType:'aoeBurst'}).includes('swarm-mind'))return ['Mental spell targeting scope differs'];
   const start=initialCombatantSnapshot([hero,a]);
   for(const req of [demoralizeRequest('swarm:demoralize',hero.id,a.id),feintRequest('swarm:feint',hero.id,a.id)]){
    const run=dispatchCombatAction(start,req,0,g,{next:()=>{throw Error('Immune target rolled');}});
    if(run.snapshot.revision!==0)return ['Immune mental skill action debited a resource'];
   }
   // The generic condition/save leaves still require callers to supply
   // targeting scope; preserve partial classification for those routes.
   return ['Limited mental spell, Feint and Demoralize immunity verified; unscoped primitive effect callers remain'];
  }
  if(key==='astral-pounce'){
   if(!ownsAstralPounce(a))return ['Exact Astral Pounce source unavailable'];
   const target={...t,x:5},start=initialCombatantSnapshot([a,target]);
   const selection=chooseAstralPounce(a,start.state,target,g);
   if(!selection)return ['No legal native Astral Pounce candidate'];
   const r=dispatchCombatAction(start,astralPounceRequest('pounce:probe',selection),0,g,maxRandom);
   if(r.route.route!=='resolver'||r.route.result.status!=='completed'||r.snapshot.state[0].actionsRemaining!==1||r.snapshot.state[0].attacksThisTurn!==1||r.snapshot.state[1].currentHp>=target.currentHp)return ['Native Astral Pounce move/Strike/move did not settle'];
   const hidden:Combatant={...a,conditions:[{name:'Hidden',vsId:target.id}]};
   const hiddenStart=initialCombatantSnapshot([hidden,target]);
   const hiddenResult=dispatchCombatAction(hiddenStart,astralPounceRequest('pounce:hidden-probe',selection),0,g,maxRandom);
   const ac=(result:typeof r)=>Number(result.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='strike.check')?.data.ac);
   if(hiddenResult.route.route!=='resolver'||hiddenResult.route.result.status!=='completed'||hiddenResult.snapshot.state[0].actionsRemaining!==1||hiddenResult.snapshot.state[0].attacksThisTurn!==1||hiddenResult.snapshot.state[0].conditions.some(c=>c.name==='Hidden')||ac(hiddenResult)!==ac(r)-2)return ['Hidden-start retention through Strike did not settle'];
   return [];
  }
  const weapon=a.weapons.find(w=>key==='loathsome-bite'?ownedStrikeSaveRider(a,w)?.name===ability.name:w.id==='x47iDfIE9albveGl');
  if(!weapon)return ['Exact carrying Strike unavailable'];
  const preexisting=key==='shadow-spawn'?incrementCumulativeDecay([incrementCumulativeDecay([],shadowEnfeeblementPolicy,0)!],shadowEnfeeblementPolicy,0):undefined;
  const start=initialCombatantSnapshot([a,preexisting?{...t,conditions:[preexisting]}:t]);
  let rolls=0;
  const strike=dispatchCombatAction(start,strikeRequest('early:rider',a.id,t.id,weapon.id),0,g,{next:()=>rolls++===0?.999999:0});
  if(strike.route.route!=='resolver'||strike.route.result.status!=='completed')return ['Native carrying Strike did not finish'];
  if(key==='loathsome-bite')return strike.snapshot.state[1].conditions.some(c=>c.name==='Loathsome Bite'&&c.value===1)?[]:['Native failed-save penalty did not settle'];
  const origin=strike.snapshot.state[0],victim=strike.snapshot.state[1];
  if(chooseStealShadow(origin,strike.snapshot.state,g.strike)!==victim.id)return ['No native Steal Shadow continuation'];
  const r=dispatchCombatAction(strike.snapshot,stealShadowRequest('shadow:probe',origin.id,victim.id),strike.snapshot.revision,g,midRandom);
  if(r.route.route!=='resolver'||r.route.result.status!=='completed'||r.snapshot.state[0].actionsRemaining!==1||!r.snapshot.state[1].conditions.some(c=>c.name==='Enfeebled'&&c.value===(key==='shadow-spawn'?3:1)))return ['Native Steal Shadow did not settle'];
  if(key==='shadow-spawn'){
   const spawn=r.snapshot.state.find(c=>c.linkedCombatant?.subjectId===victim.id);
   if(!spawn||!spawn.conditions.some(c=>c.name==='Clumsy'&&c.value===2)||spawn.abilities?.some(a=>a.name==='Steal Shadow'))return ['Linked Shadow Spawn profile did not settle'];
   const recovered=reconcileLinkedCombatants(r.snapshot.state.map(c=>c.id===victim.id?{...c,conditions:[]}:c));
   const dead=reconcileLinkedCombatants(r.snapshot.state.map(c=>c.id===victim.id?{...c,defeated:true,currentHp:0}:c));
   if(!recovered.find(c=>c.id===spawn.id)?.defeated||!dead.find(c=>c.id===spawn.id)?.abilities?.some(a=>a.name==='Steal Shadow'))return ['Linked Shadow Spawn recovery or autonomy did not settle'];
   const creatorDefeated=r.snapshot.state.map(c=>c.id===origin.id?{...c,defeated:true,currentHp:0}:c);
   const allDefeated=creatorDefeated.map(c=>c.id===spawn.id?{...c,defeated:true,currentHp:0}:c);
   if(encounterOutcome(creatorDefeated,encounter,[])!=='active'||encounterOutcome(allDefeated,encounter,[])!=='victory')return ['Linked actor elimination victory gate differs'];
   const carried=settledEncounterVitality(allDefeated.find(c=>c.id===victim.id)!).conditions;
   if(!carried.some(c=>c.name==='Enfeebled'&&c.value===3)||!advanceElapsedConditions(carried,3600).some(c=>c.name==='Enfeebled'&&c.value===2))return ['Linked subject elapsed condition did not survive settlement'];
   // The actual encounter's elimination contract keeps living linked or
   // released actors in combat. Escape-objective encounters can leave a
   // living linked creature; that clause is certified only when DNI excludes
   // cross-encounter persistence.
   if(encounter.objectives?.some(o=>o.endsCombatOnComplete)&&!isDniAbilityClause(a.monsterSaveRoot?.parentId??'',ability.name,'cross-encounter-persistence'))return ['Objective victory may leave a living linked creature; cross-encounter linked creature persistence not modeled'];
   return [];

  }
  return [];

 }catch(e){return ['Early ordinary action probe failed: '+String(e).slice(0,120)];}
}

type PlayedState={before:Combatant;after:Combatant;prey:Combatant;preyBefore:Combatant;ally?:Combatant;state:Combatant[]};
interface PlayedAbility {
 /** What its own turn must decide, after a Strike that sets the ability up when it needs one. */
 readonly decision:EnemyDecision['type'];readonly strikeFirst?:true;readonly cost:number;
 readonly heldPrey?:true;readonly animalAlly?:true;readonly water?:true;
 readonly self?:Partial<Combatant>;readonly prey?:(prey:Combatant)=>Partial<Combatant>;
 played(s:PlayedState):boolean;
 /** A printed clause the engine still does not play. */
 readonly open?:string;
}
const has=(c:Combatant,name:string)=>c.conditions.some(x=>x.name===name);
/** Abilities of placed enemies that the enemy's own turn must choose and the
 * live registry must settle, by published name. */
const playedAbilities:Readonly<Record<string,PlayedAbility>>={
 'Blood Drain':{decision:'blood-drain',cost:1,heldPrey:true,prey:()=>({className:'Sorcerer'}),played:s=>s.prey.currentHp<s.preyBefore.currentHp&&has(s.prey,'Drained')&&s.after.tempHp>0},
 'Pharyngeal Jaws':{decision:'moray-jaws',cost:2,heldPrey:true,played:s=>s.prey.currentHp<s.preyBefore.currentHp&&pharyngealJawsBonus(s.after,s.prey)===2},
 'Death Roll':{decision:'held-strike',cost:1,heldPrey:true,played:s=>s.prey.currentHp<s.preyBefore.currentHp&&has(s.prey,'Prone')&&has(s.prey,'Grabbed')},
 'Poison Tooth':{decision:'poison-tooth',cost:1,strikeFirst:true,played:s=>s.prey.conditions.some(embeddedTooth)&&has(s.prey,'Persistent Damage')&&removeCondition(s.prey.conditions,'Drained').some(c=>c.name==='Drained')},
 'Push or Pull 5 feet':{decision:'radial-followup',cost:1,strikeFirst:true,self:{actionsRemaining:2},/* A critical success doubles the distance. */played:s=>[1,2].includes(Math.max(Math.abs(s.prey.x-s.preyBefore.x),Math.abs(s.prey.y-s.preyBefore.y)))},
 'Animal Shield':{decision:'animal-shield',cost:1,animalAlly:true,self:{actionsRemaining:1},prey:p=>({x:p.x+2}),played:s=>animalShieldCover(s.after,s.state)===2},
 'Swim Together':{decision:'swim-together',cost:2,animalAlly:true,water:true,prey:p=>({x:p.x+8}),played:s=>s.after.x!==s.before.x&&!!s.ally&&Math.max(Math.abs(s.after.x-s.ally.x),Math.abs(s.after.y-s.ally.y))<=footprintWidth(s.ally)},
 'Hidden Pockets':{decision:'draw',cost:0,self:{currentHp:20},played:s=>Object.keys(s.after.heldItemHands??{}).length===1,open:'Elixir and smoke ball drawn free, once a round; Arsenic and the tools are not carried'},
 'Drench':{decision:'drench',cost:1,self:{actionsRemaining:1,attacksThisTurn:2},prey:p=>({conditions:[illuminationCondition({sourceId:TORCH_SOURCE,ownerId:p.id,brightRadiusFt:20,dimRadiusFt:40,magical:false,heldHands:1},'played:torch',500)]}),
  played:s=>!s.prey.conditions.some(c=>c.sourceId===TORCH_SOURCE),open:'Ordinary fires go out; magical fire is not counteracted'},
};
export function playedAbilityIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const row=Object.hasOwn(playedAbilities,ability.name)?playedAbilities[ability.name]:undefined;
 if(!row)return;
 const tiles:GridTile[]=row.water?Array.from({length:256},(_,i)=>({x:i%16,y:Math.floor(i/16),terrain:'water'} as GridTile)):[];
 // A stand-in animal for a creature whose own encounter places none beside it.
 const placement=row.animalAlly?instantiateCreature({compendiumId:'pathfinder-monster-core:WamGnH8v0QHz8NFr',id:'played-animal',spawnX:1,spawnY:1}):undefined;
 const g=arena(placement?{...encounter,enemies:[...encounter.enemies,placement]}:encounter,tiles);g.strike.turnOwnerId=actor.id;g.strike.defensiveWindows=false;g.strike.outcomeWindows=false;
 const a:Combatant={...actor,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,...row.self};
 const base=probePc(a,a.x+footprintWidth(a),a.y);
 const prey:Combatant={...base,ac:5,saves:{fortitude:0,reflex:0,will:0},...(row.heldPrey?{conditions:[{name:'Grabbed',sourceId:a.id,expiresOnId:a.id,expiresAt:'end' as const,durationRounds:2}]}:{}),...row.prey?.(base)};
 const spawned=placement&&initializeCombatants([],{...g.encounter,enemies:[placement]},[])[0];
 const ally=spawned&&{...spawned,x:4,y:4+footprintWidth(a),zFt:0,conditions:[],reactionAvailable:false};
 try{
  let snapshot=initialCombatantSnapshot([a,prey,...(ally?[ally]:[])]);
  const find=(id:string)=>snapshot.state.find(c=>c.id===id)!;
  for(let n=0;n<(row.strikeFirst?2:1);n++){
   const before=find(a.id),preyBefore=find(prey.id),strike={...g.strike,immediateFollowupHit:immediateNativeFollowupHit(snapshot)},geometry={...g,strike};
   // The opening Strike is the likeliest choice, not the only one: an animal may also growl, feint or grab.
   const decision=decideEnemyAction(before,[...snapshot.state],g.encounter,g.tileMap,1,[],[],geometry,()=>row.strikeFirst&&!n?0:.5),want=row.strikeFirst&&!n?'strike':row.decision;
   if(decision.type!==want)return [ability.name+': its turn chose '+decision.type+', expected '+want];
   const request=nativeEnemyDecisionRequest('played:'+n,before,decision);
   const run=request&&dispatchCombatAction(snapshot,request,snapshot.revision,geometry,midRandom);
   if(run?.route.route!=='resolver'||run.route.result.status!=='completed')return [ability.name+': '+want+' did not settle'];
   snapshot=run.snapshot;
   if(want==='strike')continue;
   const after=find(a.id);
   if(before.actionsRemaining-after.actionsRemaining!==row.cost)return [ability.name+': cost '+(before.actionsRemaining-after.actionsRemaining)+' actions, printed '+row.cost];
   if(!row.played({before,after,prey:find(prey.id),preyBefore,ally:ally&&find(ally.id),state:[...snapshot.state]}))return [ability.name+': the printed result did not settle'];
  }
  return row.open?[row.open]:[];
 }catch(e){return [ability.name+' probe failed: '+String(e).slice(0,120)];}
}
