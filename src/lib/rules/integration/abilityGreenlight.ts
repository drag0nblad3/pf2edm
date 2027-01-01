import {npcPocketGrip} from './publishedNpcDoses';
import {weaponHeld} from '../../playerEquipmentRules';
import {equipmentRequest as pocketProbeEquipmentRequest} from './basicCombatActions';
import {creatureForm,creatureFormRequest} from './creatureForms';
import {publishedPreparedCandidates} from './publishedPreparedCandidates';
import {ownedPreparedCasts} from './publishedPreparedCast';
import {ownedWeaponDelivery} from './weaponDeliveredSave';
import {ownedApproachStrikeReaction} from './movementApproachStrikeReaction';
import {bindPublishedStrikeSeries,choosePublishedStrikeSeries,publishedStrikeSeriesRequest} from './publishedStrikeSeries';
import {chooseDiversionThenSneak,diversionThenSneakRequest,ownsDiversionThenSneak} from './diversionThenSneak';
import {backstabberPrecision} from './archetypePrecision';
import {isDniMonsterAbility} from '../../monsterSpells';
import {packSeekRequest} from './packAnimalSeek';
import {ownedCheckModifiers} from '../imports/ownedCheckRules';
import {looseItemGeometry} from './basicCombatActions';
import {resolveCombatPerceptionCheck} from '../combat/statistics';
import {bindPublishedObjectStrikeActivity} from './publishedObjectStrikeActivity';
import {heldItemVulnerability} from './heldItemVulnerability';
import {burrowRequest,undergroundFastHealing} from './burrowMovement';
import {projectConditionRecurringHealing} from './conditionRecurringHealing';
import {executeEndTurn,endTurnRequest} from './nativeTurnBoundary';
import {publishedSwallowWhole} from './publishedSwallowWhole';
import {chooseImprovedGrab,improvedGrabRequest,monsterGrabRequest,monsterHold,reviewedGrabWeapon} from './monsterGrab';
import {footprintWidth} from '../combat/gridGeometry';
import {publishedConditionImmunities} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {containmentRequest} from './internalContainmentActions';
import {containedById} from '../effects/internalContainment';
import {publishedMonsterCriticalDC} from './publishedWeaponSpecialization';
import {ownedEnemyPlacement,ruinousAcidStrike} from '../../bestiary';
import {ownsAutomaticShield,prepareAutomaticShieldBlock} from './automaticShieldBlock';
import {shieldRequest} from './basicCombatActions';
import {publishedTelepathyRange} from './publishedSenseSource';
import {findTelepathicAllies} from '../combat/enemyCombatBarks';
import {avengingBiteWeapon,AVENGING_BITE} from './retaliatoryStrike';
import {chooseAuthoredCharge,authoredChargeRequest} from './suddenCharge';
import {resumeCombatAction} from './basicCombatActions';
import {ownedInnateSelfSize,innateSelfSizeRequest} from './reviewedInnateSizeSpell';
import {meleeReachFt,sizeMeleeDamageBonus} from '../combat/sizeEffects';
import {ownedInnateAura} from './reviewedInnateAura';
import {chooseInnateAuraAction} from './reviewedInnateAuraAI';
import {executeReviewedPaidAuraCast} from './reviewedAuraCast';
import {reviewedAuraCheckClock} from './reviewedAuraBoundary';
import {liveCompiledModifiers} from './liveCompiledEffects';
import {innateTeleportGreenlightIssues} from './limitedActionGreenlight';
import {isDniAbilityClause} from '../../compendium/contentDni';
import {shadowStrikeLight,strikeDamageSource} from './strikeDamageSource';
import {resolveCombatDamageMitigation} from './combatDamageMitigation';
import type {Predicate,RandomSource} from '../core/contracts';
import {resolveRolledEffectSave} from '../combat/statistics';
import {constantAbilityRules,ROUND_FIRST_HIT,spendConstantStrikeHit} from '../imports/creatureConstants';
import {ALLY_REACTION_STRIKE_PREFIX,bindAllyReactionStrike,chooseAllyReactionStrike} from './allyReactionStrike';
import {initializeCombatants} from '../combat/encounterInitialization';
import {ownsOpeningDemoralize,settleOpeningDemoralize} from './openingDemoralize';
import {enemyModifierGreenlightIssues} from './enemyModifierActivity';
import {STRIKE_SAVE_PREFIX,bindStrikeSave,chooseStrikeSave} from './strikeSaveActivity';
import {enemyEphemeralAbilityFamily} from '../imports/enemyEphemeralOffGuard';
import {getEffectiveAC,getEffectiveSave,resolveWillDefenseDC,getEffectiveAttackBonus} from '../combat/statistics';
import {movementAllowanceFt} from '../combat/reachability';
import {tickConditionDurations} from '../combat/conditionState';
import {bosunCommandRequest,bosunCommandIssue,chooseBosunCommand,BOSUN_COMMAND} from './bosunCommand';
import {ordinaryDemoralizeEligible,resolveDemoralizeCheck,settleDemoralize} from './combatDemoralize';
import {applyCombatDamage} from './combatDamage';
import {monsterDamageHistoryModifiers} from './monsterDamageHistory';
import type {Combatant,CombatEncounterData,EnemyAbility,WeaponAttack} from '../../../types/pf2e';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from './basicCombatActions';
import {strikeGreenlightIssues} from './strikeGreenlight';
import {publishedPhysicalWeaponIssue} from './publishedReloadStock';
import {monsterAbilityRuleKey,monsterStrikeRiders,publishedMonsterStrikeRider} from '../../monsterRules';
import {enemySaveSpellId,isPreparedEnemySave} from './publishedEnemySaveSpells';
import {bindPublishedMonsterSave,publishedMonsterSaveCandidates,PUBLISHED_MONSTER_SAVE_PREFIX,authoredMonsterSaveId,routePublishedMonsterSave} from './publishedMonsterSaveAbilities';
import {routeNativeDamageRequest} from './nativeDamageRequest';
import {authoredEnemyHealingIssues} from './authoredEnemyHealing';
import {braveryGreenlightIssues,passiveVitalityGreenlightIssues} from './passiveVitalityGreenlight';
import {rollFormula} from '../../pf2eRules';
import {scaleAbilityDamage} from './reviewedSaveAbilitySettlement';
import {maneuverGreenlightIssues} from './maneuverGreenlight';
import {ruggedTravelGreenlightIssues,forestPassageGreenlightIssues} from './ruggedTravelGreenlight';
import {wispVisibilityGreenlightIssues} from './wispVisibilityGreenlight';
import {heldDamageGreenlightIssues} from './heldDamageGreenlight';
import {limitedActionGreenlightIssues,jetGreenlightIssues,wrigglingRushGreenlightIssues} from './limitedActionGreenlight';
import {keenEyesGreenlightIssues} from './keenEyesGreenlight';
import {damageReactionGreenlightIssues} from './damageReactionGreenlight';
import {enemyReactiveStrikeIssues} from './partyMovementReactionGreenlight';
import {dockhandActionGreenlightIssues} from './dockhandActionGreenlight';
import {enemyAbilityIssue} from '../combat/enemyAbilityLimits';
import {effectiveAfflictionSource} from './afflictionConditions';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import {castShadowStealthGreenlightIssues,senseSeekGreenlightIssues,clingingSuckersGreenlightIssues,pikeAndStrikeGreenlightIssues,strikeAfflictionGreenlightIssues,elementalWispPassiveGreenlightIssues,earlyOrdinaryAbilityIssues,playedAbilityIssues} from './earlyEnemyAbilityGreenlight';
import type {DegreeOfSuccess} from '../../../types/pf2e';

/** Automatic greenlight by execution for placed enemy abilities, grouped by
 * native primitive rather than by creature. An ability is turned on only when
 * a primitive family claims it AND its effect is observed in real native
 * execution from the production-spawned actor. `undefined` means no family
 * claims the ability yet (census keeps its prior disposition); an empty list
 * means greenlit; otherwise the issues block it.
 *
 * Family 1 — passive Strike damage riders (Sneak Attack, Pack Attack): the
 * whole published text must be the single rider clause the native Strike
 * damage plan consumes (`publishedMonsterStrikeRider`), every carrying Strike
 * must already be greenlit, and a native Strike with the rider's predicate
 * satisfied must deal exactly the rider's extra dice more than the same
 * Strike with the predicate unsatisfied. */
const PREFIX=/^Published rule \(manual unless separately automated\):\s*/i;
const RIDER_FAMILY=new Set(['sneak-attack','pack-attack']);

/** Every die rolls its maximum and every d20 is a natural 20, so both runs
 * critically hit and the damage difference is exactly twice the rider's
 * maximum. No sequence dependence between the compared runs. */
const maxRandom:RandomSource={next:()=>0.999999};

const probeTarget=(actor:Combatant,x:number,offGuard:boolean):Combatant=>({
 id:'greenlight-probe',name:'Greenlight probe',side:'pc',x,y:actor.y,zFt:actor.zFt??0,level:actor.level,
 actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:offGuard?[{name:'Off-Guard'}]:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:10+actor.level*2,speedFt:25,vision:'normal',initiative:1,skills:{},
} as unknown as Combatant);

function arena(encounter:CombatEncounterData){
 const a={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'} as CombatEncounterData;
 const tileMap=new Map();
 return {encounter:a,tileMap,strike:{encounter:a,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'',defensiveWindows:true,outcomeWindows:true,nowSeconds:0}};
}

/** Damage dealt by one native Strike, or an issue string. */
function strikeDamage(attacker:Combatant,weapon:WeaponAttack,others:Combatant[],target:Combatant,encounter:CombatEncounterData):number|string{
 const g=arena(encounter);g.strike.turnOwnerId=attacker.id;
 try{
  let initial=initialCombatantSnapshot([attacker,target,...others]);
  if(npcPocketGrip(attacker)&&!weaponHeld(attacker,weapon)){
   const drawn=dispatchCombatAction(initial,pocketProbeEquipmentRequest('ability-greenlight:draw',attacker.id,'basic:draw',{kind:'weapon',weaponId:weapon.id}),initial.revision,g as never,maxRandom);
   if(drawn.route.route!=='resolver'||drawn.route.result.status!=='completed')return 'Native Draw unavailable';
   initial=drawn.snapshot;
  }
  const {route,snapshot}=dispatchCombatAction(initial,strikeRequest('ability-greenlight',attacker.id,target.id,weapon.id),initial.revision,g as never,maxRandom);
  if(route.route!=='resolver')return 'Strike routed to '+route.route;
  if(route.result.status!=='completed')return 'Native Strike '+route.result.status;
  const after=snapshot.state.find(c=>c.id===target.id);
  return after?target.currentHp-after.currentHp:'Probe target missing';
 }catch(e){return 'Native Strike threw: '+(e instanceof Error?e.message:String(e)).slice(0,120);}
}

function riderIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData,key:string):string[]{
 const text=ability.description.replace(PREFIX,'').trim();
 const rider=publishedMonsterStrikeRider(ability);
 if(!rider)return ['Rider clause not recognized'];
 if(text.split(/\.\s+(?=\S)/).length!==1)return ['Text beyond the rider clause'];
 if(!monsterStrikeRiders(actor).some(r=>r.formula===rider.formula&&r.predicate===rider.predicate))return ['Rider not projected on the spawned actor'];
 const melee=actor.weapons.filter(w=>!w.isRanged);
 const weapons=rider.predicate==='pack'?melee:actor.weapons;
 if(!weapons.length)return ['No Strike carries the rider'];
 const [count,sides]=rider.formula.split('d').map(Number);
 const expected=2*count*sides;
 const issues=new Set<string>();
 for(const w of weapons){
  const gate=strikeGreenlightIssues(actor,w.id,encounter);
  if(gate.length){issues.add('Carrying Strike not greenlit: '+gate[0]);continue;}
  const attacker={...actor,x:0,y:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]} as Combatant;
  const dx=w.isRanged?2:1;
  // Two allies within reach of the target, not flanking with the attacker.
  const allies=rider.predicate==='pack'?[0,1].map(i=>({...actor,id:actor.id+'-pack-probe-'+i,x:dx-1+i,y:1,conditions:[],actionsRemaining:3,attacksThisTurn:0}) as Combatant):[];
  const off=strikeDamage(attacker,w,[],probeTarget(attacker,dx,false),encounter);
  const on=rider.predicate==='pack'?strikeDamage(attacker,w,allies,probeTarget(attacker,dx,false),encounter):strikeDamage(attacker,w,[],probeTarget(attacker,dx,true),encounter);
  if(typeof off==='string'||typeof on==='string'){issues.add(typeof off==='string'?off:on as string);continue;}
  const totalExpected=expected+(rider.predicate==='off-guard'?2*backstabberPrecision(attacker,w,true):0);
  if(on-off!==totalExpected)issues.add(key+' rider delta '+(on-off)+', expected '+totalExpected);
 }
 return [...issues];
}

/** Family 2 — save abilities read from the pinned Foundry item
 * (compiled-entries.json). The spawned actor must bind the
 * ability by its placement root and name, the tactical chooser must aim it at
 * a probe, and one native execution per degree of success must settle that
 * degree's damage multiplier and conditions from the item's own table. */
const DEGREE_SHIFT:Record<DegreeOfSuccess,number>={criticalFailure:-21,failure:-12,success:-11,criticalSuccess:-1};
const footprint=(a:Combatant)=>({large:2,huge:3,gargantuan:4} as Record<string,number>)[String(a.size).toLowerCase()]??1;
const midRandom:RandomSource={next:()=>0.5};
/** Another of the same creature a few squares off, with a placement of its own. */
function kinAcross(origin:Combatant,g:{encounter:CombatEncounterData}):Combatant|undefined{
 const placed=g.encounter.enemies.find(e=>e.id===origin.sourceEnemyId),root=origin.monsterSaveRoot;
 if(!placed||!root)return;
 const id='greenlight-kin',actorId='comb-en-'+id+'-'+g.encounter.enemies.length;
 g.encounter={...g.encounter,enemies:[...g.encounter.enemies,{...placed,id}]};
 return {...origin,id:actorId,sourceEnemyId:id,monsterSaveRoot:{...root,actorId,placementId:id},x:origin.x+footprint(origin)+3};
}
function saveIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData,id:string):string[]{
 const g=arena({...encounter,gridWidth:Math.max(encounter.gridWidth??0,16),gridHeight:Math.max(encounter.gridHeight??0,16)}).strike;g.turnOwnerId=actor.id;
 const origin={...actor,x:1,y:6,actionsRemaining:3,attacksThisTurn:0,conditions:[],reactionAvailable:false,abilityResources:undefined} as Combatant;
 const d=bindPublishedMonsterSave(origin,id,g);
 if(!d)return ['Save ability not bound to the spawned actor'];
 // A line to its own kind needs a second one at the other end.
 const kin=d.toKin?kinAcross(origin,g):undefined;
 const issues:string[]=[];
 if(d.randomOutcomes)return ['Native shared rolled outcome and recharge bound; Charm attitude and Sleep perception/noise recovery remain partial'];
 if(Object.values(d.outcomes).some(o=>o.conditions.some(c=>c.compelledApproach)))issues.push('Native initial save, approach grant, compulsory Mount and ordinary movement bound; multi-action detours and shoreline transitions remain partial');
 const baseExposure=d.exposure&&publishedAfflictionByItem(d.exposure.sourceItemId);
 const exposure=baseExposure&&effectiveAfflictionSource(baseExposure,origin.effectiveCreatureTemplate??'none');
 if(d.exposure&&!exposure)return ['Occupied-space affliction source unavailable'];
 const holding=d.held&&origin.weapons.find(w=>reviewedGrabWeapon(origin,w));
 if(d.held&&!holding)return ['Holding weapon unavailable'];
 const grip=holding?[monsterHold(origin,holding,'Grabbed')]:[];
 for(const degree of Object.keys(DEGREE_SHIFT) as DegreeOfSuccess[]){
  // A natural 11 (midRandom) plus this modifier lands exactly on the degree.
  const save=d.dc+DEGREE_SHIFT[degree];
  // Adjacent first, then one square out, level with the footprint's middle.
  const fp=footprint(origin),spots=d.held?[[1+fp,6]]:d.exposure||d.sharesSpace?[[origin.x,origin.y],[origin.x+fp-1,origin.y+fp-1]]:[[1+fp,6],[1+fp,6+Math.floor(fp/2)],[2+fp,6],[2+fp,6+Math.floor(fp/2)]];
  // Bursts can hit their own caster. Probe at a safe distance if possible,
  // rather than requiring the AI to accept friendly fire against one foe.
  if(d.target.kind==='area'&&d.target.shape==='burst'){
   const x=origin.x+fp+Math.ceil(d.target.sizeFt/5)+1;
   if(x<g.encounter.gridWidth)spots.unshift([x,6]);
  }
  let target:Combatant|undefined,snapshot,request;
  for(const [x,y] of spots){
   target={...probeTarget(origin,x,false),y,saves:{fortitude:save,reflex:save,will:save,...(exposure?{[exposure.save]:exposure.dc+DEGREE_SHIFT.failure}:{})},immunities:[],resistances:[],weaknesses:[],...(d.held?{conditions:grip}:{}),...(d.drowns?{aquaticBreathing:'air',playerAttributes:{str:0,dex:0,con:1,int:0,wis:0,cha:0}}:{})} as unknown as Combatant;
   snapshot=initialCombatantSnapshot([origin,target,...(kin?[kin]:[])]);
   request=[...publishedMonsterSaveCandidates(snapshot,origin.id,'ability-greenlight:'+degree,g)].find(candidate=>candidate.actionId===id&&!candidate.choices?.deliveryWeaponId);
   if(request?.actionId===id)break;
  }
  try{
   if(!target||!snapshot||!request||request.actionId!==id){issues.push('No legal tactical candidate for '+ability.name);break;}
   const routed=routeNativeDamageRequest(snapshot,request,g,midRandom);
   if(routed?.route.kind!=='native'||routed.route.result.status!=='completed'){issues.push('Native save ability '+(routed?.route.kind==='native'?routed.route.result.status:'unrouted'));break;}
   const events=routed.route.result.receipt.events;
   const rolled=events.find(e=>e.type==='check.degree'&&e.targetIds[0]===target.id)?.data.degree;
   if(rolled!==degree){issues.push('Probe rolled '+String(rolled)+', expected '+degree);continue;}
   const outcome=d.outcomes[degree];
   const after=routed.route.result.snapshot.state.find(c=>c.id===target.id)!;
   const lost=target.currentHp-after.currentHp;
   const base=d.damage.map(p=>({type:p.type,amount:rollFormula(p.formula,sides=>Math.floor(sides/2)+1).total}));
   const expected=scaleAbilityDamage(base,outcome.damageMultiplier).reduce((sum,p)=>sum+p.amount,0);
   const exposureId=d.exposure?.sourceItemId;
   const damageEvent=events.find(e=>e.type==='damage.after'&&e.targetIds[0]===target.id&&(!exposureId||e.actionId!==exposureId));
   // HP-changing conditions may independently reduce HP. Damage receipt
   // must match the table exactly even in that case.
   const hpChanging=outcome.conditions.some(c=>c.name==='Drained');
   const secondary=exposureId?events.filter(e=>e.actionId===exposureId&&e.targetIds[0]===target.id):[];
   const afflictionLost=secondary.filter(e=>e.type==='damage.after').reduce((sum,e)=>sum+Number(e.data.hpLost??0),0);
   if((damageEvent?.data.amount??0)!==expected||(!hpChanging&&lost!==expected+afflictionLost))issues.push(degree+' HP loss '+lost+', damage receipt '+String(damageEvent?.data.amount??0)+', expected '+expected+' plus secondary HP loss '+afflictionLost);
   if(exposureId){
    const exposed=d.exposure!.anyResult||degree==='failure'||degree==='criticalFailure';
    const checks=secondary.filter(e=>e.type==='check.degree');
    const carrier=after.conditions.find(c=>c.name==='Affliction'&&c.affliction?.sourceItemId===exposureId);
    if(exposed){
     if(checks.length!==1||checks[0].data.degree!=='failure'||checks[0].data.saveType!==exposure!.save||carrier?.affliction?.occurrence.lifecycle.stage!==1)issues.push(degree+' missing exact secondary exposure and stage 1');
    }else if(checks.length||carrier||secondary.length)issues.push(degree+' unexpected secondary exposure');
   }
   const originAfter=routed.route.result.snapshot.state.find(c=>c.id===origin.id);
   if(originAfter?.actionsRemaining!==origin.actionsRemaining-d.actions)issues.push(degree+' action debit differs');
   if(d.authoredIndex!==undefined&&originAfter){
    if((ability.oncePerTargetPerEncounter||ability.frequency&&ability.frequency!=='unlimited')&&!originAfter.abilityResources?.entries.length)issues.push('Authored use not recorded');
    if(ability.oncePerTargetPerEncounter&&!enemyAbilityIssue(originAfter,ability,d.authoredIndex,encounter.id,g.round,target.id))issues.push('Target use not limited after save');
   }
   for(const p of outcome.persistent??[]){
    if(!after.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType===p.type&&c.damageFormula===p.formula))issues.push(degree+' missing persistent '+p.type);
   }
   const possible=new Set(Object.values(d.outcomes).flatMap(o=>o.conditions.map(c=>c.name)));
   const expectedConditions=new Set(outcome.conditions.map(c=>c.name));
   if(after.conditions.some(c=>possible.has(c.name)&&!expectedConditions.has(c.name)))issues.push(degree+' unexpected outcome condition');
   for(const c of outcome.conditions){
    const got=after.conditions.find(x=>x.name===c.name);
    if(!got||'value' in c&&got.value!==c.value)issues.push(degree+' did not apply '+c.name);
   }
  }catch(e){issues.push('Native save ability threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));break;}
 }
 return [...new Set(issues)];
}

/** Verify the target-local contribution at the shared attack statistic
 * boundary, then exercise the ordinary native Strike with that contribution. */
/** Exercise the full source predicate through attacker-relative AC and
 * a paid native Strike. Opening-turn state is explicit, not inferred from
 * initiative totals, and the independent control never owns the ability. */
function ephemeralAttackIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData,family:'frightened'|'opening'|'bleeding'):string[]{
 const attacker={...actor,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],
  firstRoundActive:family==='opening',firstTurnStarted:true} as Combatant;
 const control={...attacker,abilities:attacker.abilities?.filter(a=>a.name!==ability.name||a.ruleSlug!==ability.ruleSlug)};
 const base={...probeTarget(attacker,2,false),saves:{fortitude:0,reflex:0,will:0},skills:{},perception:0,size:'Medium' as const,
  firstRoundActive:family==='opening',firstTurnStarted:false};
 const target:Combatant={...base,conditions:family==='frightened'?[{name:'Frightened',value:1}]:
  family==='bleeding'?[{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}]:[]};
 const g=arena(encounter),ac=(a:Combatant,t:Combatant)=>getEffectiveAC(t,a,[a,t],g.tileMap,{ranged:false});
 const inactive:Combatant=family==='opening'?{...target,firstTurnStarted:true}:{...target,conditions:[]};
 if(ac(attacker,target).ac!==ac(control,target).ac-2||!ac(attacker,target).isOffGuard||ac(control,target).isOffGuard||
    ac(attacker,inactive).isOffGuard)return ['Conditional Off-Guard did not resolve in the shared attack statistic'];
 if(family==='opening'&&(ac({...attacker,firstRoundActive:false},{...target,firstRoundActive:false}).isOffGuard||
    ac(attacker,{...target,firstTurnStarted:undefined}).isOffGuard||
    getEffectiveAC(target,attacker,[target,attacker],g.tileMap,{ranged:false}).isOffGuard))
  return ['Opening Off-Guard survived the first-turn or initiative boundary'];
 if(family==='bleeding'&&ac(attacker,{...target,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'1d4'}]}).isOffGuard)
  return ['Bleeding predicate accepted other persistent damage'];
 const melee=attacker.weapons.filter(w=>!w.isRanged&&!strikeGreenlightIssues(actor,w.id,encounter).length);
 const weapon=melee.find(w=>!publishedPhysicalWeaponIssue(attacker,w))??melee[0];
 if(!weapon)return ['No ordinary native Strike to verify the contribution'];
 const calibrated={...target,ac:weapon.attackBonus+22};
 const without=strikeDamage(control,weapon,[],calibrated,encounter),withRule=strikeDamage(attacker,weapon,[],calibrated,encounter);
 if(typeof without!=='number'||typeof withRule!=='number')return ['Conditional attack probe: '+(typeof without==='string'?without:withRule)];
 if(withRule<=without)return ['Conditional Off-Guard did not improve native Strike outcome'];
 return [];
}

/** Execute the actual encounter-start settlement for the bounded free
 * Demoralize source. The normal initiative statistic must not trigger it. */
function openingDemoralizeIssues(actor:Combatant,encounter:CombatEncounterData):string[]{
 if(!ownsOpeningDemoralize(actor))return ['Opening Demoralize source not acquired'];
 const origin:Combatant={...actor,x:1,y:1,zFt:0,conditions:[],demoralizedTargetIds:[],initiativeStatistic:'stealth'};
 const target:Combatant={...probeTarget(origin,2,false),skills:{},saves:{fortitude:0,reflex:0,will:-10},languages:origin.languages,traits:[],immunities:[]};
 const tiles=arena(encounter).tileMap;
 let rolls=0;
 const logs:{actorName:string;summary:string;detail:string}[]=[];
 try{
  const state=settleOpeningDemoralize([origin,target],tiles,()=>{rolls++;return 20;},logs);
  if(rolls!==1||logs.length!==1||state[0].actionsRemaining!==origin.actionsRemaining||
     state[0].attacksThisTurn!==origin.attacksThisTurn||state[0].reactionAvailable!==origin.reactionAvailable||
     !state[0].demoralizedTargetIds?.includes(target.id)||!state[1].conditions.some(c=>c.name==='Frightened'&&c.value===2))
   return ['Opening Demoralize did not settle the ordinary check, condition and free-action ledger'];
  settleOpeningDemoralize(state,tiles,()=>{throw Error('Repeated target');},[]);
  settleOpeningDemoralize([{...origin,initiativeStatistic:'perception'},target],tiles,()=>{throw Error('Wrong initiative statistic');},[]);
  return [];
 }catch(e){return ['Opening Demoralize probe failed: '+String(e).slice(0,120)];}
}
/** Probe the existing production activity with a real co-placed ally.
 * Never infer a missing allied weapon or invent a second enemy placement. */
function alliedStrikeActivityIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const placed=encounter.enemies.find(e=>e.id===actor.sourceEnemyId);
 if(!placed?.compendiumId)return;
 const actionId=ALLY_REACTION_STRIKE_PREFIX+JSON.stringify([placed.compendiumId,ability.ruleSlug??monsterAbilityRuleKey(ability)]);
 const g=arena(encounter).strike;g.turnOwnerId=actor.id;
 if(!bindAllyReactionStrike(actor,actionId,g))return;
 const origin:Combatant={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,lastStrikeHit:undefined};
 const target:Combatant={...probeTarget(origin,2,false),ac:10,size:'Medium',perception:0,skills:{},saves:{fortitude:0,reflex:0,will:0},immunities:[],resistances:[],weaknesses:[]};
 try{
  const allies=initializeCombatants([],encounter,[]).filter(c=>c.side===origin.side&&c.id!==origin.id);
  for(const candidate of allies){
   const ally:Combatant={...candidate,x:2,y:2,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true};
   const snapshot=initialCombatantSnapshot([origin,ally,target]);
   const request=chooseAllyReactionStrike(snapshot,origin.id,'ability-greenlight:allied-strike',g);
   if(!request||request.actionId!==actionId)continue;
   const routed=routeNativeDamageRequest(snapshot,request,g,maxRandom);
   if(routed?.route.kind!=='native'||routed.route.result.status!=='completed')return ['Allied reaction Strike failed to settle'];
   const {snapshot:after,receipt}=routed.route.result;
   const owner=after.state.find(c=>c.id===origin.id),reactor=after.state.find(c=>c.id===ally.id);
   const attacks=receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack');
   if(owner?.actionsRemaining!==1||owner.attacksThisTurn!==1||reactor?.actionsRemaining!==3||reactor.attacksThisTurn!==0||reactor.reactionAvailable!==false||
      attacks.length!==2||attacks[0].actorId!==origin.id||attacks[1].actorId!==ally.id)
    return ['Allied reaction Strike did not settle both attacks and separate costs'];
   return [];
  }
  return ['No legal co-placed allied reaction Strike candidate'];
 }catch(e){return ['Allied reaction Strike probe failed: '+String(e).slice(0,120)];}
}
/** Exercise the shared Will-defense and ordinary Demoralize settlement, not
 * a separate Mitflit check. Keep social-scene consumers outside the proof. */
function willDefenseIssues(actor:Combatant,ability:EnemyAbility):string[]{
 const a:Combatant={...actor,x:1,y:1,zFt:0,conditions:[]};
 const control={...a,abilities:a.abilities?.filter(v=>v.name!==ability.name)};
 const ordinary=10+getEffectiveSave(a,'will');
 const issues:string[]=[];
 for(const action of ['coerce','demoralize','make-an-impression','request'] as const){
  if(resolveWillDefenseDC(a,action)!==ordinary-4||resolveWillDefenseDC(control,action)!==ordinary)issues.push(action+': exact Will DC contribution differs');
 }
 if(getEffectiveSave(control,'will')!==getEffectiveSave(a,'will'))issues.push('Will DC modifier leaked into ordinary saves');
 const t:Combatant={...probeTarget(a,2,false),skills:{intimidation:ordinary-13},saves:{fortitude:0,reflex:0,will:0},perception:0,size:'Medium',languages:a.languages,immunities:[],resistances:[],weaknesses:[]};
 try{
  if(!ordinaryDemoralizeEligible(t,a))return [...issues,'No ordinary Demoralize probe target'];
  // Set the roll total to the unmodified DC minus 3, taking ordinary
  // language/condition modifiers into account through the shared check.
  const natural=10;
  const baseline=resolveDemoralizeCheck([t,control],t,control,()=>natural);
  const speaker:Combatant={...t,skills:{...t.skills,intimidation:t.skills.intimidation!+ordinary-3-baseline.total}};
  const base=settleDemoralize([speaker,control],speaker.id,control.id,natural,'will-defense-control');
  const active=settleDemoralize([speaker,a],speaker.id,a.id,natural,'will-defense-active');
  if(base.check.degree!=='failure'||active.check.degree!=='success'||!active.state.find(c=>c.id===a.id)?.conditions.some(c=>c.name==='Frightened'&&c.value===1)||!active.state.find(c=>c.id===t.id)?.demoralizedTargetIds?.includes(a.id))issues.push('Ordinary Demoralize outcome or use ledger differs: '+JSON.stringify({control:base.check.degree,active:active.check.degree,controlTotal:base.check.total,activeTotal:active.check.total,ordinary,frightened:active.state.find(c=>c.id===a.id)?.conditions.some(c=>c.name==='Frightened'),used:active.state.find(c=>c.id===t.id)?.demoralizedTargetIds?.includes(a.id)}));
 }catch(e){issues.push('Will defense probe failed: '+String(e).slice(0,120));}
 // Coerce, Impression and Request DC readers are checked above, but the
 // campaign social scene ownership and settlement are not proved here.
 if(!isDniAbilityClause(a.monsterSaveRoot?.parentId??'',ability.name,'noncombat-social-settlement'))issues.push('Noncombat social action settlement not verified');
 return issues;
}
/** Positive attributed damage must actually establish the history; only
 * the attacker receives the typed Strike damage bonus. Narrative torment
 * remains a separate unmodeled trigger. */
function damageHistoryIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const a:Combatant={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,damageSourceIdsThisEncounter:undefined};
 const t:Combatant={...probeTarget(a,2,false),ac:10,size:'Medium',perception:0,skills:{},saves:{fortitude:0,reflex:0,will:0},immunities:[],resistances:[],weaknesses:[]};
 const w=a.weapons.find(w=>!w.isRanged&&!strikeGreenlightIssues(actor,w.id,encounter).length);
 if(!w)return ['No native Strike for damage-history proof'];
 try{
  const hit=applyCombatDamage([a,t],{targetId:a.id,rawDamage:1,damageType:'piercing',extra:{attackerId:t.id}},t.id,()=>10);
  const angry=hit.state.find(c=>c.id===a.id)!;
  const restored=JSON.parse(JSON.stringify(angry)) as Combatant;
  const inactive={...restored,abilities:restored.abilities?.filter(v=>v.name!==ability.name)};
  const other={...t,id:'history-other'};
  const frightened:Combatant={...restored,conditions:[...restored.conditions,{name:'Frightened',value:1}]};
  if(!restored.damageSourceIdsThisEncounter?.includes(t.id)||monsterDamageHistoryModifiers(a,t).length||
     monsterDamageHistoryModifiers(restored,other).length||monsterDamageHistoryModifiers(inactive,t).length||monsterDamageHistoryModifiers(frightened,t).length||
     !monsterDamageHistoryModifiers(restored,t).some(m=>m.type==='status'&&m.value===2))return ['Damage history predicate or ownership differs'];
  const normal=strikeDamage(a,w,[],t,encounter),active=strikeDamage(restored,w,[],t,encounter);
  if(typeof normal!=='number'||typeof active!=='number'||active-normal!==4)return ['Native critical Strike damage-history contribution differs'];
  return isDniAbilityClause(a.monsterSaveRoot?.parentId??'',ability.name,'narrative-torment-trigger')?[]:['Combat damage trigger verified; narrative torment trigger remains unsupported'];
 }catch(e){return ['Damage history probe failed: '+String(e).slice(0,120)];}
}
/** Verify the existing command transaction on an actual co-placed ally.
 * The ordinary auditory route uses the shared open-air path. */
function commandIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(actor.abilities?.filter(v=>v.name===ability.name&&v.description===ability.description&&v.actions===ability.actions).length!==1)return ['Exact command occurrence unavailable'];
 const g=arena(encounter);g.strike.turnOwnerId=actor.id;
 const a:Combatant={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,abilityResources:undefined};
 const clock={encounterId:encounter.id,round:1};
 try{
  const flags=[...new Set(encounter.enemies.flatMap(e=>e.conditionalFlag?[e.conditionalFlag]:[]))];
  const candidates=[...initializeCombatants([],encounter,[]),...(flags.length?initializeCombatants([],encounter,flags):[])]
   .filter(c=>c.id!==a.id&&c.side===a.side).map(c=>({...c,x:2,y:1,zFt:0,conditions:[],attacksThisTurn:0}));
  const ally=candidates.find(c=>c.weapons.some(w=>!w.isRanged)&&!bosunCommandIssue(a,c,'attack',clock,g.tileMap,g.encounter));
  if(!ally){
   // A command that cannot legally target anyone in this particular
   // encounter must be rejected, not treated as a missing combat route.
   // Only accept explicit language mismatch (including all conditional
   // spawns); absent language source facts or acoustic uncertainty remain gaps.
   if(!a.languages?.length||!candidates.length||candidates.some(c=>!c.languages?.length||a.languages!.some(l=>c.languages!.includes(l))))return ['No eligible co-placed command recipient'];
   if(bosunCommandIssue(a,a,'attack',clock,g.tileMap,g.encounter)!=='No eligible hearing, language-sharing ally')return ['Exact command owner unavailable'];
   for(const c of candidates){
    if(chooseBosunCommand(a,[a,c],clock,g.tileMap,g.encounter))return ['AI selected an ineligible command recipient'];
    for(const mode of ['attack','speed'] as const){
     const start=initialCombatantSnapshot([a,c]);
     const attempt=dispatchCombatAction(start,bosunCommandRequest('command-greenlight:ineligible:'+mode,a.id,c.id,mode),0,g,midRandom);
     if(attempt.snapshot.revision!==start.revision)return ['Ineligible command spent a resource or granted an effect'];
    }
   }
   return [];
  }
  const w=ally.weapons.find(w=>!w.isRanged)!;
  const attack=(c:Combatant)=>getEffectiveAttackBonus(c,w,null,0).bonus;
  const speed=(c:Combatant)=>movementAllowanceFt(c,[a,c],'stride');
  const target:Combatant={...probeTarget(a,3,false),size:'Medium',saves:{fortitude:0,reflex:0,will:0},skills:{},perception:0,immunities:[]};
  const issues=new Set<string>();
  for(const mode of ['attack','speed'] as const){
   const start=initialCombatantSnapshot([a,ally]);
   const request=bosunCommandRequest('command-greenlight:'+mode,a.id,ally.id,mode);
   const run=dispatchCombatAction(start,request,0,g,midRandom);
   if(run.route.route!=='resolver'||run.route.result.status!=='completed'){issues.add(mode+': native command unavailable');continue;}
   const owner=run.snapshot.state.find(c=>c.id===a.id)!,received=run.snapshot.state.find(c=>c.id===ally.id)!;
   const name=mode==='attack'?'Bosun Command Attack':'Bosun Command Speed';
   const effect=received.conditions.find(c=>c.name===name);
   if(owner.actionsRemaining!==2||owner.attacksThisTurn!==0||owner.abilityResources?.entries.find(e=>e.key===BOSUN_COMMAND)?.lastRound!==1||
      effect?.durationRounds!==1||effect.expiresOnId!==ally.id||effect.expiresAt!=='end')issues.add(mode+': cost, ledger or duration differs');
   if(attack(received)-attack(ally)!==(mode==='attack'?2:0)||speed(received)-speed(ally)!==(mode==='speed'?10:0))issues.add(mode+': shared statistic contribution differs');
   if(effect?.sourceId!==a.id||effect.applicationId!==BOSUN_COMMAND)issues.add(mode+': source ownership differs');
   if(!bosunCommandIssue(owner,received,mode,clock,g.tileMap,g.encounter)||bosunCommandIssue(owner,received,mode,{...clock,round:2},g.tileMap,g.encounter))issues.add(mode+': frequency boundary differs');
   // A still-active status bonus is not a RAW prohibition on reissuing the
   // command. The AI can skip it, but the native action must accept a legal
   // next-round refresh and retain a single same-source condition slot.
   const nextGeometry={...g,strike:{...g.strike,round:2}};
   const refresh=dispatchCombatAction(run.snapshot,bosunCommandRequest('command-greenlight:refresh:'+mode,a.id,ally.id,mode),run.snapshot.revision,nextGeometry,midRandom);
   const refreshed=refresh.snapshot.state.find(c=>c.id===ally.id);
   const refreshedOwner=refresh.snapshot.state.find(c=>c.id===a.id);
   if(refresh.route.route!=='resolver'||refresh.route.result.status!=='completed'||refreshedOwner?.actionsRemaining!==1||
      refreshedOwner.abilityResources?.entries.find(e=>e.key===BOSUN_COMMAND)?.lastRound!==2||
      refreshed?.conditions.filter(c=>c.name===name&&c.sourceId===a.id).length!==1||
      !refreshed||attack(refreshed)-attack(ally)!==(mode==='attack'?2:0)||speed(refreshed)-speed(ally)!==(mode==='speed'?10:0))issues.add(mode+': legal reissue or nonstacking refresh differs');
   if(chooseBosunCommand(owner,mode==='attack'?[owner,received,target]:[owner,received],{...clock,round:2},g.tileMap,g.encounter))issues.add(mode+': AI repeated an already-active bonus');
   const tick=(state:Combatant[],ids:string[])=>tickConditionDurations(state,ids,'end').combatants;
   const afterOrigin=tick(run.snapshot.state,[a.id]);
   if(!afterOrigin.find(c=>c.id===ally.id)?.conditions.some(c=>c.name===name)||tick(afterOrigin,[ally.id]).find(c=>c.id===ally.id)?.conditions.some(c=>c.name===name))issues.add(mode+': recipient turn expiration differs');
  }
  if(chooseBosunCommand(a,[a,ally,target],clock,g.tileMap,g.encounter)?.mode!=='attack'||chooseBosunCommand(a,[a,ally],clock,g.tileMap,g.encounter)?.mode!=='speed')issues.add('Tactical attack/speed selection differs');
  for(const invalid of [{...ally,languages:[]},{...ally,side:'pc' as const},{...ally,conditions:[{name:'Deafened' as const}]}])if(!bosunCommandIssue(a,invalid,'attack',clock,g.tileMap,g.encounter))issues.add('Invalid command recipient admitted');
  if(!bosunCommandIssue({...a,abilities:[]},ally,'attack',clock,g.tileMap,g.encounter))issues.add('Unowned command admitted');
  // A wall between the participants blocks a straight ray, but a route
  // around one end of the wall carries ordinary speech. A sealed partition
  // does not. Use the production transaction in both cases.
  const remote={...ally,x:3,y:1};
  const partition=new Map<string,import('../../../types/pf2e').GridTile>();
  for(let y=0;y<g.encounter.gridHeight;y++)partition.set('2,'+y,{x:2,y,terrain:'wall'});
  const gap=new Map(partition);gap.delete('2,0');
  for(const [tiles,allowed] of [[gap,true],[partition,false]] as const){
   const geometry={...g,tileMap:tiles,strike:{...g.strike,tileMap:tiles}};
   const start=initialCombatantSnapshot([a,remote]);
   const attempt=dispatchCombatAction(start,bosunCommandRequest('command-sound:'+allowed,a.id,remote.id,'attack'),0,geometry,midRandom);
   if((attempt.snapshot.revision!==start.revision)!==allowed)issues.add('Open-air command path differs');
   if(!!chooseBosunCommand(a,[a,remote],clock,tiles,g.encounter)!==allowed)issues.add('Tactical sound path differs');
  }
  return [...issues];
 }catch(e){return ['Command probe failed: '+String(e).slice(0,120)];}
}
/** A constant ability from its compiled entry: every Strike it covers deals its
 * dice exactly when the target qualifies, and its saves change degree only for
 * the effects it names. Each probe runs beside the same creature without it. */
function constantAbilityIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const a:Combatant={...actor,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]},without:Combatant={...a,monsterSneakFormula:undefined,abilities:a.abilities?.filter(v=>v.name!==ability.name)};
 const rules=constantAbilityRules(actor,ability),issues=new Set<string>(),dice=rules.filter(r=>r.type==='DamageDice');
 const optionsOf=(p:Predicate|undefined):string[]=>!p?[]:'all' in p?p.all.flatMap(optionsOf):'any' in p?p.any.flatMap(optionsOf):'option' in p?[p.option]:[];
 const target=(x:number,option?:string):Combatant=>{
  const [,kind,name]=option?.split(':')??[],condition=kind==='condition'?name.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('-'):undefined;
  return {...probeTarget(a,x,name==='off-guard'),ac:5,size:'Medium',perception:0,skills:{},saves:{fortitude:0,reflex:0,will:0},immunities:[],resistances:[],weaknesses:[],
   traits:kind==='mode'?[name==='undead'?'undead':'humanoid']:['construct',...(kind==='trait'?[name]:[])],
   ...(condition&&name!=='off-guard'?{conditions:[{name:condition,value:1}]}:{})} as unknown as Combatant;
 };
 let carried=0;
 for(const w of dice.length?a.weapons:[]){
  const named=dice.flatMap(r=>optionsOf(r.predicate)).filter(o=>o.startsWith('item:slug:')),slug=w.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-');
  const ranged=dice.flatMap(r=>optionsOf(r.predicate)).find(o=>o==='item:melee'||o==='item:ranged');
  if(named.length&&!named.includes('item:slug:'+slug)||ranged&&ranged!==(w.isRanged?'item:ranged':'item:melee'))continue;
  carried++;
  const gate=strikeGreenlightIssues(actor,w.id,encounter);
  if(gate.length){issues.add('Carrying Strike not greenlit: '+gate[0]);continue;}
  const x=w.isRanged?3:2,limited=dice.filter(r=>optionsOf(r.predicate).includes(ROUND_FIRST_HIT));
  if(limited.length){
   const clock={encounterId:encounter.id,round:1},spent=spendConstantStrikeHit(a,w,clock);
   const hit=strikeDamage(a,w,[],target(x),encounter),repeat=strikeDamage(spent,w,[],target(x),encounter);
   const expected=limited.reduce((n,r)=>n+2*Number(r.data.count)*Number(r.data.sides),0);
   if(typeof hit!=='number'||typeof repeat!=='number'||hit-repeat!==expected)issues.add(w.name+': first-hit damage mismatch ('+hit+' versus '+repeat+')');
   continue;
  }
  const cases:[string|undefined,number][]=[[undefined,0]];
  for(const r of dice)for(const o of optionsOf(r.predicate).filter(o=>o.startsWith('target:')))cases.push([o,r.data.category==='persistent'?0:2*Number(r.data.count)*Number(r.data.sides)]);
  for(const [option,delta] of cases){
   const hit=strikeDamage(a,w,[],target(x,option),encounter),plain=strikeDamage(without,w,[],target(x,option),encounter);
   if(typeof hit!=='number'||typeof plain!=='number'){issues.add(typeof hit==='string'?hit:String(plain));continue;}
   if(hit-plain!==delta)issues.add(w.name+' '+(option??'unqualified target')+': delta '+(hit-plain)+', expected '+delta);
  }
 }
 if(dice.length&&!carried)issues.add('No Strike carries the ability');
 for(const save of ['fortitude','reflex','will'] as const){
  const mine=rules.filter(r=>r.type==='AdjustDegreeOfSuccess'&&r.data.selector===save);
  if(!mine.length)continue;
  const named=mine.flatMap(r=>optionsOf(r.predicate)).map(o=>o.replace('item:trait:','')),adjustment=mine[0].data.adjustment as Record<string,string>;
  for(const traits of [[],['mental'],...named.map(t=>[t])]){
   const total=resolveRolledEffectSave(a,save,10,10,traits).rollTotal;
   for(const offset of [10,1,0,-10]){
    const result=resolveRolledEffectSave(a,save,10,total+offset,traits),other=resolveRolledEffectSave(without,save,10,total+offset,traits);
    const change=!named.length||named.some(t=>traits.includes(t))?adjustment[other.degree]:undefined;
    const expected=change==='one-degree-better'?'criticalSuccess':change?.startsWith('to-')?change.slice(3).replace(/-(.)/g,(_,c:string)=>c.toUpperCase()):other.degree;
    if(result.degree!==expected||result.rollTotal!==other.rollTotal)issues.add(save+' '+traits.join()+' '+other.degree+' became '+result.degree);
   }
  }
 }
 return [...issues];
}
/** The light-dependent damage-source owner is already used by native
 * Strikes. Compare its ordinary dark and magical-light cases on this actor. */
function magicalLightDefenseIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 if(actor.abilities?.filter(a=>a.name===ability.name&&a.description===ability.description).length!==1)return ['Exact light vulnerability unavailable'];
 const target={...actor,x:3,y:1,zFt:0,conditions:[]};
 const attacker={...probeTarget(actor,2,false),x:2,y:1,zFt:0,conditions:[]};
 const enc={...arena(encounter).encounter,ambientLight:'dark' as const};
 const tiles=new Map();
 const lamp={id:'magic-light-probe',label:'Magical light',x:2,y:1,brightRadiusFt:10,dimRadiusFt:20,magical:true as const};
 const weapon:WeaponAttack={id:'light-probe-weapon',name:'Steel sword',group:'other',attackBonus:5,damageDice:1,damageDie:6,damageBonus:0,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[],potency:0,striking:0,damageSourceInventory:{materials:[],propertyRunesKnown:true}};
 const fact=(lights:typeof lamp[])=>shadowStrikeLight(attacker,target,[attacker,target],enc,tiles,lights,[]);
 const dark=fact([]),lit=fact([lamp]);
 if(dark!==false||lit!==true)return ['Magical illumination source not established'];
 const hit=(magicalLight:boolean)=>resolveCombatDamageMitigation([target,attacker],target,{targetId:target.id,rawDamage:20,damageType:'slashing',extra:{attackerId:attacker.id,damageSource:strikeDamageSource(attacker,weapon,{magicalLight,targetId:target.id})}});
 try{
  const plain=hit(dark),magical=hit(lit);
  if(plain.total!==10||magical.total!==15||!plain.resistances.some(r=>r.type==='all-damage'&&r.value===10)||!magical.resistances.some(r=>r.type==='all-damage'&&r.value===5))return ['Magical light did not change native damage mitigation'];
  return [];
 }catch(e){return ['Light vulnerability probe failed: '+String(e).slice(0,120)];}
}
export function abilityGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 if(isDniMonsterAbility(actor.monsterSaveRoot?.parentId??actor.recallCreatureId,ability))return ['DNI: excluded from gameplay; no replacement required'];
 if(ability.name==='Faithful'&&publishedConditionImmunities(actor).length){
  const grants=[{name:'Confused' as const},{name:'Controlled' as const},{name:'Off-Guard' as const}];
  const settled=settleCombatConditionGrants([actor],actor.id,grants)[0];
  const without={...actor,abilities:actor.abilities?.filter(a=>a!==ability)};
  const comparison=settleCombatConditionGrants([without],without.id,grants)[0];
  return !settled.conditions.some(c=>c.name==='Confused'||c.name==='Controlled')&&settled.conditions.some(c=>c.name==='Off-Guard')&&comparison.conditions.some(c=>c.name==='Confused')&&comparison.conditions.some(c=>c.name==='Controlled')?['Native campaign condition immunity verified; creator commands and the uncontrollable state are not modeled']:['Native conditional immunity did not settle or failed source ownership'];
 }
 if(ability.name==='Change Shape'&&creatureForm(actor)){
  const geo=arena(encounter);geo.strike.turnOwnerId=actor.id;
  const a={...actor,x:4,y:4,zFt:0,actionsRemaining:3,conditions:[]};
  const result=dispatchCombatAction(initialCombatantSnapshot([a]),creatureFormRequest('form-probe',a.id,'humanoid','Small'),0,geo,midRandom);
  if(result.route.route==='resolver'&&result.route.result.status==='completed'&&result.snapshot.state[0].size==='Small'&&result.snapshot.state[0].actionsRemaining===2)return ['Native form and legal size transition verified; noncombat impersonation appearance not modeled'];
  return ['Native form transition failed'];
 }
 if(ability.name==='Spellbound Strike'){
  const geo=arena(encounter).strike;
  const a={...actor,x:4,y:4,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  geo.turnOwnerId=a.id;geo.defensiveWindows=false;geo.outcomeWindows=false;
  if(ownedWeaponDelivery(a,geo)?.name===ability.name){
   const t={...probeTarget(a,7,false),saves:{fortitude:0,reflex:0,will:0}};
   try{
    const snap=initialCombatantSnapshot([a,t]);
    const request=[...publishedMonsterSaveCandidates(snap,a.id,'weapon-delivery-probe',geo)].find(r=>r.choices?.deliveryWeaponId);
    if(!request)return ['Native weapon delivery has no legal spell candidate'];
    const result=routePublishedMonsterSave(snap,request,geo,{next:()=>.5});
    if(result.kind!=='native'||result.result.status!=='completed'||result.result.snapshot.state[0].actionsRemaining!==0||result.result.snapshot.state[0].attacksThisTurn!==2||result.result.snapshot.state[1].currentHp>=t.currentHp||!result.result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='ability.save-outcome'))return ['Native weapon delivery probe failed'];
    return ['Native single-target save spell delivery verified; area, spell-attack and pre-Strike Counterspell remain partial'];
   }catch(e){return ['Weapon delivery probe failed: '+String(e).slice(0,120)];}
  }
 }
 if(ability.type==='manual'){
  const geo=arena(encounter).strike;geo.turnOwnerId=actor.id;geo.defensiveWindows=false;geo.outcomeWindows=false;
  if(ownedPreparedCasts(actor,geo).some(row=>row.spell.name===ability.name)){
   const a={...actor,x:4,y:4,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
   const target={...probeTarget(a,7,false),saves:{fortitude:0,reflex:0,will:0}};
   const initial=initialCombatantSnapshot([a,target]);
   try{
    const request=publishedPreparedCandidates(initial,a.id,'prepared-cast-probe',geo,ability.name).next().value;
    if(request){
     const routed=routeNativeDamageRequest(initial,request,geo,midRandom)?.route;
     if(routed?.kind==='native'&&routed.result.status==='completed')return ['Native ordinary compiled cast verified; matching prepared Counterspell window remains partial'];
     return ['Native compiled cast did not complete: '+ability.name+' ('+(!routed?'unbound':routed.kind==='native'?routed.result.status+(routed.result.status==='rejected'?': '+routed.result.issues[0]?.message:''):routed.reason)+')'];
    }
   }catch(e){return ['Compiled cast probe failed: '+String(e).slice(0,120)];}
  }
 }
 if(ownedApproachStrikeReaction(actor)?.name===ability.name)return ['Native detection-gated passing reaction and paid Swim/Strike bound; nested movement reactions remain partial'];
 const seriesGeometry=(ability.name==='Dual Disarm'||ability.name==='Full Bore')?arena(encounter):undefined;
 if(seriesGeometry)seriesGeometry.strike.turnOwnerId=actor.id;
 const series=seriesGeometry&&bindPublishedStrikeSeries(actor,seriesGeometry.strike);
 if(seriesGeometry&&series?.sharedShot&&series.name===ability.name){
  const a={...actor,x:4,y:4,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  const t={...probeTarget(a,5,false),y:4,zFt:0,ac:20};
  const u={...t,id:t.id+'-second',x:6};
  seriesGeometry.strike.defensiveWindows=false;seriesGeometry.strike.outcomeWindows=false;
  try{
   const choice=choosePublishedStrikeSeries(a,[a,t,u],seriesGeometry.strike);
   if(!choice)return ['No legal shared-shot targets'];
   const result=dispatchCombatAction(initialCombatantSnapshot([a,t,u]),publishedStrikeSeriesRequest('shared-shot-probe',a.id,choice),0,seriesGeometry,{next:()=>.5});
   const after=result.snapshot.state;
   if(result.route.route!=='resolver'||result.route.result.status!=='completed'||after[0].actionsRemaining!==1||after[0].attacksThisTurn!==2||after[1].currentHp>=t.currentHp||after[1].currentHp!==after[2].currentHp||after[0].weapons.find(w=>w.id===series.weaponIds[0])?.loaded!==false)return ['Shared-shot payment or damage probe failed'];
   return ['Native ordinary shared attack and damage verified; shared-shot reaction and fortune permutations remain partial'];
  }catch(e){return ['Shared shot probe: '+String(e)];}
 }
 if(seriesGeometry&&series?.followup==='disarm'&&series.name===ability.name){
  const a={...actor,x:4,y:4,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  const t={...probeTarget(a,5,false),y:4,zFt:0,ac:10,saves:{fortitude:0,reflex:0,will:0},weapons:[a.weapons[0]]};
  seriesGeometry.strike.defensiveWindows=false;seriesGeometry.strike.outcomeWindows=false;
  try{
   const choice=choosePublishedStrikeSeries(a,[a,t],seriesGeometry.strike);
   if(!choice)return ['No legal paired Strike targets'];
   const result=dispatchCombatAction(initialCombatantSnapshot([a,t]),publishedStrikeSeriesRequest('disarm-series-probe',a.id,choice),0,seriesGeometry,maxRandom);
   const after=result.snapshot.state;
   return result.route.route==='resolver'&&result.route.result.status==='completed'&&after[0].actionsRemaining===1&&after[0].attacksThisTurn===3&&after[1].conditions.some(c=>c.name==='Disarmed')?[]:['Strike series with conditional native Disarm failed'];
  }catch(e){return ['Strike series with conditional Disarm: '+String(e)];}
 }
 if(ability.name==='Distracting Escape'&&ownsDiversionThenSneak(actor)){
  const a={...actor,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:1,abilityResources:undefined};
  const t={...probeTarget(a,5,false),y:4,zFt:0,perception:0,languages:a.languages};
  const base=arena(encounter);base.strike.turnOwnerId=a.id;
  const g={...base,movementConsequences:{encounterLevel:a.level,hazardsDisabled:false,turnOwnerId:a.id}};
  try{
   const selection=chooseDiversionThenSneak(a,[a,t],g);
   if(!selection)return ['No legal native Diversion/Sneak choice'];
   const result=dispatchCombatAction(initialCombatantSnapshot([a,t]),diversionThenSneakRequest('diversion-sneak-probe',a.id,selection),0,g,{next:()=>.95});
   const after=result.snapshot.state[0];
   if(result.route.route!=='resolver'||result.route.result.status!=='completed'||after.actionsRemaining!==2||after.x!==selection.x||after.y!==selection.y||chooseDiversionThenSneak(after,result.snapshot.state,g))return ['Native escape payment, movement or round limit failed'];
   return ['Native spoken Diversion and Sneak verified; nonverbal Diversion and optional stationary choice not bound'];
  }catch(e){return ['Native escape probe: '+String(e)];}
 }
 if(ability.name==='+1 Bonus on Perception to Find Concealed Objects'){
  const a={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3};
  if(!ownedCheckModifiers(a,{kind:'perception',statistic:'perception',action:'seek',finding:'concealed-object'}).some(m=>m.value===1))return ['Exact source of concealed-object modifier unavailable'];
  const control={...a,abilities:a.abilities?.filter(v=>v.name!==ability.name)};
  const dc=10+resolveCombatPerceptionCheck(control,{action:'seek',findingConcealedObject:true}).total+1;
  const fixture={...encounter,terrainTiles:[],unattendedItems:[{id:'concealed-object-probe',name:'Concealed object',hands:1 as const,x:2,y:1,zFt:0,concealmentDC:dc}]};
  const g=arena(fixture);g.strike.turnOwnerId=a.id;
  try{
   const found=(owner:Combatant)=>{
    const run=dispatchCombatAction(initialCombatantSnapshot([owner]),packSeekRequest('concealed-object-probe',owner.id),0,g,{next:()=>.45});
    return run.snapshot.state[0].actionsRemaining===2&&looseItemGeometry(run.snapshot,g).unattendedItemLocations?.[0].knownTo?.includes(owner.id)===true;
   };
   if(!found(a)||found(control)||resolveCombatPerceptionCheck(a,{action:'seek'}).total!==resolveCombatPerceptionCheck(control,{action:'seek'}).total)return ['Scoped native concealed-object Seek outcome differs'];
   return [];
  }catch(e){return ['Concealed-object Seek probe failed: '+String(e)];}
 }
 if(ability.ruleSlug==='graveknight-weapon-master'&&actor.abilities?.includes(ability)){
   const w=actor.weapons.find(w=>publishedMonsterCriticalDC(actor,w)!==undefined);
   if(w){
    const a={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
    const t={...probeTarget(a,2,false),ac:1,saves:{fortitude:-20,reflex:0,will:0}};
    const g=arena(encounter);g.strike.turnOwnerId=a.id;g.strike.defensiveWindows=false;g.strike.outcomeWindows=false;
    try{
     const hit=dispatchCombatAction(initialCombatantSnapshot([a,t]),strikeRequest('weapon-master:probe',a.id,t.id,w.id),0,g,{next:()=>0.5});
     if(hit.route.route!=='resolver'||hit.route.result.status!=='completed'||!hit.snapshot.state[1].conditions.some(c=>c.name==='Prone')||
       !hit.snapshot.receipts.at(-1)?.events.some(e=>e.actionId==='critical-specialization'&&e.type==='check.after'&&e.data.dc===publishedMonsterCriticalDC(actor,w)))return ['Native weapon critical specialization probe failed'];
     return [];
    }catch(e){return ['Weapon Master probe: '+String(e)];}
   }
 }
 if(ability.ruleSlug==='graveknight-ruinous-weapons'&&actor.abilities?.includes(ability)){
   const placed=ownedEnemyPlacement(actor,encounter);
   if(placed?.compendiumId&&placed.abilities.some(a=>a.ruleSlug===ability.ruleSlug&&a.description===ability.description)){
    const weapons=actor.weapons.filter(w=>ruinousAcidStrike(placed.compendiumId,w.id));
    if(weapons.length===2&&weapons.every(w=>w.damageDice===2&&w.damageComponents?.some(p=>p.type==='acid'&&p.formula==='1d6')&&!strikeGreenlightIssues(actor,w.id,encounter).length))
     return ['Native printed striking dice, magical accuracy and separate acid damage verified; corrosive critical shield damage supported; worn armor durability remains unsupported'];
   }
 }
 if(ability.ruleSlug==='graveknight-graveknights-shield'&&actor.abilities?.includes(ability)&&ownsAutomaticShield(actor,{encounter})){
   const a={...actor,x:2,y:2,zFt:0,conditions:[],actionsRemaining:3};
   const g=arena(encounter);g.strike.turnOwnerId=a.id;
   try{
    const raise=dispatchCombatAction(initialCombatantSnapshot([a]),shieldRequest('shield:probe',a.id),0,g,maxRandom);
    if(raise.route.route!=='resolver'||raise.route.result.status!=='completed'||raise.snapshot.state[0].actionsRemaining!==2)return ['Native Raise Shield probe failed'];
    const after=raise.snapshot.state[0],attacker={...probeTarget(a,1,false),y:2};
    const input={targetId:a.id,damageType:'slashing',rawDamage:20,extra:{attackerId:attacker.id,strike:true,physicalAttack:true}};
    const first=prepareAutomaticShieldBlock([after,attacker],input,g.strike);
    if(!first.applied||first.state[0].shield?.currentHp!==after.shield!.currentHp-12||first.state[0].reactionAvailable!==after.reactionAvailable||
       first.input.extra?.blockHardness!==8||prepareAutomaticShieldBlock(first.state,input,g.strike).applied)return ['Automatic physical Shield Block probe failed'];
    return isDniAbilityClause(actor.monsterSaveRoot?.parentId??'',ability.name,'post-encounter-rejuvenation')?[]:['Native Raise Shield and automatic physical Strike and single-target spell-attack Shield Block verified; post-encounter shield rejuvenation not modeled'];
   }catch(e){return ['Native shield probe: '+String(e)];}
 }
 if(ability.name==='Wreck'&&bindPublishedObjectStrikeActivity(actor,encounter))return ['Native unattended durable-object Strikes and combined Hardness wired; held mirror inventory durability remains unsupported'];
 if(ability.name==='Hatred of Mirrors'){
  const holder={...probeTarget(actor,2,false),carriedItems:[{id:'probe-mirror',name:'Mirror',equipmentSourceId:'equipment:6cyw0yK91cNsbvSK',hands:1 as const,drawAllowed:true}],heldItemHands:{'probe-mirror':1}};
  if(heldItemVulnerability(actor,[actor,holder],{kind:'attack',attackerId:holder.id}))return ['Held-mirror Strike and single-target spell attack damage, adjacent end-turn damage, and visible paid mirror Interact penalty wired; unattended mirror objects remain unsupported'];
 }
 if(ability.ruleSlug==='telepathy'&&actor.abilities?.includes(ability)){
   const range=publishedTelepathyRange(actor);
   if(range){
     const source={...actor,x:1,y:1,zFt:0,conditions:[]};
     const ally={...probeTarget(source,2,false),id:'telepathy-probe',side:source.side,x:2,y:1,zFt:0,
       languages:source.languages,conditions:[{name:'Deafened' as const}]};
     const matched=findTelepathicAllies(source,[source,ally],new Map());
     if(matched.length!==1||findTelepathicAllies(source,[source,{...ally,x:range/5+3}],new Map()).length||
       findTelepathicAllies(source,[source,{...ally,languages:[]}],new Map()).length)return ['Native telepathy coordination probe failed'];
     return isDniAbilityClause(actor.monsterSaveRoot?.parentId??'',ability.name,'noncombat-telepathic-dialogue')?[]:['Native tactical communication verified; general noncombat dialogue not modeled'];
   }
 }
 const modifier=enemyModifierGreenlightIssues(actor,ability,encounter);
 if(modifier!==undefined)return modifier;
 const ephemeral=enemyEphemeralAbilityFamily(actor,ability);
 if(ephemeral)return ephemeralAttackIssues(actor,ability,encounter,ephemeral);
 const healing=authoredEnemyHealingIssues(actor,ability,encounter);
 if(healing!==undefined)return healing;
 const allyActivity=alliedStrikeActivityIssues(actor,ability,encounter);
 if(allyActivity!==undefined)return allyActivity;
 const key=monsterAbilityRuleKey(ability);
 if(ability.name==='Bane'&&ownedInnateAura(actor,encounter)){
   const a={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,abilityResources:undefined};
   const target={...probeTarget(a,2,false),traits:['humanoid'],saves:{fortitude:0,reflex:0,will:0}};
   const g=arena({...encounter,terrainTiles:[]});g.strike.turnOwnerId=a.id;
   const value={snapshot:initialCombatantSnapshot([a,target]),authority:{groups:[],applications:[],nowSeconds:0}};
   try{
    const choice=chooseInnateAuraAction(a,value,g);
    if(choice?.kind!=='cast')return ['Native innate aura AI did not choose a legal cast'];
    const result=executeReviewedPaidAuraCast(value,0,'bane-probe',choice.selection,choice.review,g,{next:()=>0});
    if(result.status!=='completed')return ['Native innate aura cast failed: '+('reason' in result?result.reason:result.status)];
    const after=result.value.snapshot.state[0],recipient=result.value.snapshot.state[1];
    const clock=reviewedAuraCheckClock(result.value.snapshot.state,g.encounter,g.tileMap,result.value.authority);
    if(after.actionsRemaining!==1||after.abilityResources?.entries[0]?.uses.length!==1||result.value.authority.groups.length!==1||
     !liveCompiledModifiers(recipient,'attack',undefined,clock).some(m=>m.type==='status'&&m.value===-1))return ['Native aura debit or save-gated modifier missing'];
    // The shared aura regression covers sustain, counteraction in both directions and checkpoint restoration.
    return [];
   }catch(e){return ['Native innate aura probe: '+String(e)];}
 }
 if(ability.name==='Enlarge (Self Only)'&&ownedInnateSelfSize(actor,encounter)){
   const a={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,abilityResources:undefined};
   const g=arena(encounter);g.strike.turnOwnerId=a.id;
   const initial=initialCombatantSnapshot([a]);
   try{
    const cast=dispatchCombatAction(initial,innateSelfSizeRequest('size-probe',a.id),initial.revision,g,{next:()=>{throw Error('Unexpected size spell roll');}});
    const after=cast.snapshot.state[0];
    if(cast.route.route!=='resolver'||cast.route.result.status!=='completed'||after.size!=='Large'||after.actionsRemaining!==1||after.attacksThisTurn!==0||sizeMeleeDamageBonus(after)!==2||meleeReachFt(after)!==meleeReachFt(a)+5||after.conditions.find(c=>c.name==='Enlarged')?.durationRounds!==50||after.abilityResources?.entries[0]?.uses.length!==1)return ['Native self-Enlarge probe failed'];
    return ['Native self-Enlarge and shared casting disruption/Manipulate reaction windows verified; complex reaction-window contexts remain partial'];
   }catch(e){return ['Native self-Enlarge probe: '+String(e)];}
 }
 if(ability.name==='Overclocked Mauling Charge'){
   const a={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
   const t={...probeTarget(a,6,false),ac:22,currentHp:100,maxHp:100};
   const g=arena(encounter);g.strike.turnOwnerId=a.id;
   try{
    const choice=chooseAuthoredCharge(a,[a,t],t,g);
    if(!choice)return ['No native charge selection'];
    const initial=initialCombatantSnapshot([a,t]),run=dispatchCombatAction(initial,authoredChargeRequest('charge-probe',choice),initial.revision,g,{next:()=>0.5});
    const after=run.snapshot.state[0],victim=run.snapshot.state[1];
    return run.route.route==='resolver'&&run.route.result.status==='completed'&&after.actionsRemaining===1&&after.attacksThisTurn===1&&victim.currentHp===82&&victim.conditions.some(c=>c.name==='Off-Guard'&&c.sourceId===a.id)?[]:['Native stride/Strike or hit condition did not settle'];
   }catch(e){return ['Native charge probe: '+String(e)];}
 }
 if(ability.ruleSlug==='fast-healing'&&undergroundFastHealing(actor)){
  const a:Combatant={...actor,x:2,y:2,zFt:0,actionsRemaining:1,currentHp:Math.max(1,actor.maxHp-3),conditions:[]};
  const g=arena(encounter);g.strike.turnOwnerId=a.id;
  try{
   const t={...probeTarget(a,6,false),reactionAvailable:false};
   const r=dispatchCombatAction(initialCombatantSnapshot([a,t]),burrowRequest('underground-healing-probe',a.id,2,2,false),0,g,maxRandom);
   if(r.route.route!=='resolver'||r.route.result.status!=='completed'||r.snapshot.state[0].actionsRemaining!==0||r.snapshot.state[0].burrowDepthFt!==5)return ['Native burrow did not settle'];
   const amount=undergroundFastHealing(a)!;
   const grant=projectConditionRecurringHealing(r.snapshot.state,[a.id],'before-duration','fast-healing');
   if(!grant.some(g=>g.amount===amount)||projectConditionRecurringHealing([a,t],[a.id],'before-duration','fast-healing').some(g=>g.amount===amount)||undergroundFastHealing({...a,monsterSaveRoot:undefined})!==undefined)return ['Underground healing grant or surface/source control failed'];
   const boundary=executeEndTurn(r.snapshot,endTurnRequest('underground-healing-turn',t.id),{turnOwnerId:t.id,round:1,sizeGeometry:{encounter:g.encounter,tileMap:g.tileMap}},r.snapshot.revision,{next:()=>0.5});
   const healed=boundary.snapshot.state.find(c=>c.id===a.id)!;
   if(healed.currentHp!==Math.min(a.maxHp,a.currentHp+amount)||healed.burrowDepthFt!==5)return ['Native underground start-turn healing did not settle'];
   const surfaced=dispatchCombatAction(boundary.snapshot,burrowRequest('underground-healing-surface',a.id,2,2,true),boundary.snapshot.revision,g,maxRandom);
   if(surfaced.route.route!=='resolver'||surfaced.route.result.status!=='completed'||surfaced.snapshot.state.find(c=>c.id===a.id)?.burrowDepthFt||projectConditionRecurringHealing(surfaced.snapshot.state,[a.id],'before-duration','fast-healing').some(g=>g.amount===amount))return ['Surfacing did not remove underground healing'];
   return [];
  }catch(e){return ['Underground healing probe: '+String(e)];}
 }
 if(ability.name==='Swallow Whole'&&publishedSwallowWhole(actor)){
  const a:Combatant={...actor,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  const t:Combatant={...probeTarget(a,2+footprintWidth(a),false),size:'Small',ac:10,saves:{fortitude:0,reflex:0,will:0},aquaticBreathing:'air'};
  const weapon=a.weapons.find(w=>reviewedGrabWeapon(a,w)&&(!a.weapons.some(v=>v.name==='Jaws')||w.name==='Jaws'));
  const g=arena(encounter);g.strike.turnOwnerId=a.id;
  if(!weapon)return ['No owned swallowing hold attack'];
  try{
   let snapshot=initialCombatantSnapshot([a,t]);
   const strike=dispatchCombatAction(snapshot,strikeRequest('swallow-probe-strike',a.id,t.id,weapon.id),snapshot.revision,g,maxRandom);
   if(strike.route.route!=='resolver'||strike.route.result.status!=='completed')return ['Native Swallow Whole sequence rejected at Strike'];
   snapshot=strike.snapshot;
   const free=chooseImprovedGrab(snapshot.state[0],snapshot.state,g.strike)===t.id;
   const hold=dispatchCombatAction(snapshot,(free?improvedGrabRequest:monsterGrabRequest)('swallow-probe-hold',a.id,t.id),snapshot.revision,g,maxRandom);
   if(hold.route.route!=='resolver'||hold.route.result.status!=='completed')return ['Native Swallow Whole sequence rejected at hold'];
   snapshot=hold.snapshot;
   const hp=snapshot.state[1].currentHp,policy=publishedSwallowWhole(a)!;
   const result=dispatchCombatAction(snapshot,containmentRequest('swallow-probe',a.id,t.id),snapshot.revision,g,maxRandom);
   if(result.route.route!=='resolver'||result.route.result.status!=='completed')return ['Native Swallow Whole sequence rejected at containment'];
   snapshot=result.snapshot;
   const damage=policy.damage.dice*policy.damage.die+policy.damage.bonus+(policy.damage.also?policy.damage.also.dice*policy.damage.also.die:0);
   if(containedById(snapshot.state[1])!==a.id||snapshot.state[0].actionsRemaining!==(free?1:0)||hp-snapshot.state[1].currentHp!==damage)return ['Native containment or typed damage did not settle'];
   return ['Ordinary native swallow, Strike and single-settlement spell rupture, Escape, turn damage and paid corpse rescue implemented; multi-effect spell damage pooling and smaller-prey multiple capacity remain unsupported'];
  }catch(e){return ['Swallow Whole execution probe: '+String(e)];}
 }
 if(ability.name==='Avenging Bite'&&avengingBiteWeapon(actor)){
   const warg={...actor,x:1,y:1,zFt:0,conditions:[],reactionAvailable:true,actionsRemaining:0,attacksThisTurn:2};
   const ally={...probeTarget(warg,2,false),id:'avenging-ally',name:'Ally',side:'enemy' as const,y:2,ac:100};
   const weapon:WeaponAttack={id:'probe-fist',name:'Fist',group:'brawling',attackBonus:0,damageDice:1,damageDie:4,damageBonus:0,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:['unarmed']};
   const attacker={...probeTarget(warg,2,false),ac:10,weapons:[weapon],saves:{fortitude:0,reflex:0,will:0}};
   const g=arena(encounter);g.strike.turnOwnerId=attacker.id;
   try{
    const start=initialCombatantSnapshot([warg,ally,attacker]),request=strikeRequest('avenging-probe',attacker.id,ally.id,weapon.id);
    const miss=dispatchCombatAction(start,request,start.revision,g,{next:()=>0.5}).snapshot;
    const p=miss.pending,choice=p?.choices.find(c=>c.actionId===AVENGING_BITE&&c.reactorId===warg.id);
    if(!p||!choice)return ['Native ally-attack reaction did not open on miss'];
    const result=resumeCombatAction(miss,{id:'accept-bite',transactionId:p.request.id,windowId:p.windowId,choiceId:choice.id},miss.revision,g,maxRandom);
    const after=result.snapshot.state[0],hit=result.snapshot.state[2];
    if(result.route.route!=='resolver'||result.route.result.status!=='completed'||after.reactionAvailable||after.actionsRemaining!==0||after.attacksThisTurn!==2||hit.currentHp>=attacker.currentHp)return ['Native Avenging Bite reaction did not settle'];
    return ['Ordinary root Strike reaction verified; paired/sequential Strikes and completed single-target native spell attacks regression-covered; reaction attacks, splash and unsupported attack routes remain'];
   }catch(e){return ['Native Avenging Bite probe: '+String(e)];}
 }
 const teleport=innateTeleportGreenlightIssues(actor,ability,encounter);
 if(teleport!==undefined)return teleport;
 const played=playedAbilityIssues(actor,ability,encounter);
 if(played!==undefined)return played;
 const ordinary=earlyOrdinaryAbilityIssues(actor,ability,encounter);
 if(ordinary!==undefined)return ordinary;
 if(key==="bandit's-ambush")return openingDemoralizeIssues(actor,encounter);
 if(key==='reactive-strike')return enemyReactiveStrikeIssues(actor,ability,encounter);
 if(key==='swig'||key==='heft-crate')return dockhandActionGreenlightIssues(actor,ability,encounter);
 if(key==='void-healing')return passiveVitalityGreenlightIssues(actor,ability,encounter);
 if(key==='bravery')return braveryGreenlightIssues(actor,ability,encounter);
 if(ability.name==="Bosun's Command")return commandIssues(actor,ability,encounter);
 if(key==='slink-in-shadows')return castShadowStealthGreenlightIssues(actor,ability,encounter);
 if(key==='light-vulnerability')return magicalLightDefenseIssues(actor,ability,encounter);
 if(key==='self-loathing')return willDefenseIssues(actor,ability);
 if(key==='vengeful-anger')return damageHistoryIssues(actor,ability,encounter);
 const maneuver=maneuverGreenlightIssues(actor,ability,encounter);
 if(maneuver!==undefined)return maneuver;
 if(key==='forest-passage')return forestPassageGreenlightIssues(actor,ability,encounter);
 if(key==='rugged-travel')return ruggedTravelGreenlightIssues(actor,ability,encounter);
 if(key==='glow'||key==='go-dark')return wispVisibilityGreenlightIssues(actor,ability,encounter);
 if(key==='worry')return heldDamageGreenlightIssues(actor,ability,encounter);
 if(key==='jet')return jetGreenlightIssues(actor,ability,encounter);
 if(key==='wriggling-rush')return wrigglingRushGreenlightIssues(actor,ability,encounter);
 if(key==='astral-blink'||key==='feed-on-fear')return limitedActionGreenlightIssues(actor,ability,encounter);
 if(key==='keen-eyes')return keenEyesGreenlightIssues(actor,ability,encounter);
 if(key==='ferocity'||key==='bone-armor')return damageReactionGreenlightIssues(actor,ability,encounter);
 const sense=senseSeekGreenlightIssues(actor,ability,encounter);
 if(sense!==undefined)return sense;
 const clinging=clingingSuckersGreenlightIssues(actor,ability,encounter);
 if(clinging!==undefined)return clinging;
 const pike=pikeAndStrikeGreenlightIssues(actor,ability,encounter);
 if(pike!==undefined)return pike;
 const affliction=strikeAfflictionGreenlightIssues(actor,ability,encounter);
 if(affliction!==undefined)return affliction;
 const wispPassive=elementalWispPassiveGreenlightIssues(actor,ability,encounter);
 if(wispPassive!==undefined)return wispPassive;
 if(ability.type==='passive'&&constantAbilityRules(actor,ability).length)return constantAbilityIssues(actor,ability,encounter);
 if(ability.type==='passive'&&RIDER_FAMILY.has(key))return riderIssues(actor,ability,encounter,key);
 const placed=encounter.enemies.find(e=>e.id===actor.sourceEnemyId);
 if(placed){
  if(placed.compendiumId){
   const g=arena(encounter).strike;g.turnOwnerId=actor.id;
   const id=STRIKE_SAVE_PREFIX+JSON.stringify([placed.compendiumId,ability.ruleSlug??key]);
   const bound=bindStrikeSave(actor,id,g);
   if(bound){
    const origin={...actor,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
    const target={...probeTarget(origin,3,false),ac:10,saves:{fortitude:0,reflex:0,will:0},immunities:[],resistances:[],weaknesses:[]};
    const initial=initialCombatantSnapshot([origin,target]);
    const request=chooseStrikeSave(initial,origin.id,'strike-save-greenlight',g);
    if(!request||request.actionId!==id)return ['No native Strike/save candidate'];
    try{
     let rolls=0;
     const routed=routeNativeDamageRequest(initial,request,g,{next:()=>rolls++===0?.999999:0});
     if(routed?.route.kind!=='native'||routed.route.result.status!=='completed')return ['Native Strike/save did not complete'];
     const result=routed.route.result,after=result.snapshot.state.find(c=>c.id===target.id),owner=result.snapshot.state.find(c=>c.id===origin.id);
     if(!after||after.currentHp>=target.currentHp||!after.conditions.some(c=>c.name==='Stunned')||owner?.actionsRemaining!==1||owner.attacksThisTurn!==1)return ['Strike/save ordinary outcome differs'];
     return [];
    }catch(e){return ['Native Strike/save failed: '+String(e).slice(0,120)];}
   }
  }
  const index=actor.abilities?.indexOf(ability)??-1;
  const id=placed.compendiumId?(ability.type==='spell'&&(ability.spell?.isInnate||isPreparedEnemySave(ability))?enemySaveSpellId(placed.id,ability):PUBLISHED_MONSTER_SAVE_PREFIX+placed.compendiumId+'/'+ability.ruleSlug):index>=0?authoredMonsterSaveId(placed.id,index):undefined;
  if(id&&bindPublishedMonsterSave(actor,id,arena(encounter).strike))return saveIssues(actor,ability,encounter,id);
 }
 return undefined;
}
