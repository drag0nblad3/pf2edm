import {ensureDailyResources} from '../src/lib/dailyResources';
import {resolveReviewedMonsterDamage} from '../src/lib/rules/imports/monsterDamageDefenses';
import {combatTerrainRoster,temporaryTerrainMovementKeys,advanceCombatTerrain,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {bloodInfusionActive,projectDamageImmunities} from '../src/lib/rules/effects/damageImmunitySuppression';
import {damageTypeImmunity,resolveDamagePackets} from '../src/lib/damagePackets';
import assert from 'node:assert/strict';
import type {CharacterBuilderDraft} from '../src/lib/characterBuilderDraft';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {CREATE_THRALL,advanceLiveThralls,liveThrallCheckpointIssue,thrallProfile,ownsCommandThrall} from '../src/lib/rules/integration/thrallLifecycle';
import {COMMAND_THRALL,THRALL_CHARGE,CONSUME_THRALL,DEAD_WEIGHT,NECROTIC_BOMB,BONE_SPEAR,LIFE_TAP,BLOOD_INFUSION,thrallActionRequest,thrallCombatProjection} from '../src/lib/rules/integration/thrallCommands';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {settledEncounterVitality} from '../src/lib/rules/integration/sessionVitality';
function withNecromancerChoices(draft:CharacterBuilderDraft,method:'Reaper'|'Puppeteer',fascination:'Bone'|'Blood'|'Flesh'|'Spirit'):CharacterBuilderDraft{
 return {...draft,taggedClassChoices:(draft.taggedClassChoices??[]).map(c=>c.flag==='fatalMethod'?{...c,value:method}:c.flag==='grimFascination'?{...c,value:fascination}:c)};
}

{
 const draft=createRecommendedDraft('Necromancer',1);
 const pc=buildCharacterSheetFromDraft(withNecromancerChoices(draft,'Puppeteer','Blood'));
 const owner:Combatant={ac:17,perception:5,saves:{fortitude:5,reflex:5,will:7},hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,hasChampionsReaction:false,hasBattleMedicine:false,hasGangUp:false,hasCatFall:false,hasBravery:false,battleMedicineUsedOn:[],sneakAttackDice:0,tokenColor:'#fff',subtitle:'Necromancer',id:'necromancer',name:'Necromancer',side:'pc',className:'Necromancer',level:1,x:0,y:0,zFt:0,size:'Medium',currentHp:10,maxHp:20,tempHp:0,conditions:[],feats:pc.feats,focusSpells:pc.focusSpells,focusPointsCurrent:2,spellcasters:pc.spellcasters,weapons:[],skills:{},vision:'normal',initiative:20,speedFt:25,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,heroPoints:0,defeated:false};
 assert.ok(thrallProfile(owner));assert.ok(ownsCommandThrall(owner));
 const encounter={id:'live-thralls',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
 const tileMap=new Map(),strike={encounter,tileMap,turnOwnerId:owner.id,round:1,lightSources:[],darknessZones:[]},g={encounter,tileMap,strike};
 // Blood Infusion: ordinary rank scaling, all four degrees, actual ownership,
 // immunity suppression applies before persistent admission and ends at the clock.
 for(const level of [1,4]){
  const blood=buildCharacterSheetFromDraft(withNecromancerChoices(createRecommendedDraft('Necromancer',level),'Puppeteer','Blood'));
  const actor:Combatant={...owner,level,feats:blood.feats,focusSpells:blood.focusSpells,spellcasters:blood.spellcasters,focusPointsCurrent:1};
  const dc=blood.spellcasters.find(c=>c.tradition==='occult')!.spellDC,rank=Math.ceil(level/2);
  const foe:Combatant={...owner,id:'blood-target',side:'enemy',className:undefined,feats:[],focusSpells:[],x:3,y:0,traits:['undead'],immunities:['bleed','poison'],saves:{fortitude:dc-10,reflex:0,will:0}};
  const bg={...g,strike:{...strike,nowSeconds:1000}};
  const placed=dispatchCombatAction(initialCombatantSnapshot([actor,foe]),thrallActionRequest('blood-create',actor.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'},{x:0,y:1,size:'Medium'}]}),0,bg,{next:()=>{throw Error('Placement does not roll');}}).snapshot;
  assert.equal(placed.receipts.at(-1)?.status,'completed');
  for(const [natural,formula] of [[20,undefined],[10,String(rank)],[5,rank+'d6'],[1,2*rank+'d6']] as const){
   const req=thrallActionRequest('blood-'+natural,actor.id,BLOOD_INFUSION,{sacrificeThrallId:placed.state[0].thralls![0].id,saveTargetId:foe.id});
   let draws=0;
   const result=dispatchCombatAction(placed,req,placed.revision,bg,{next:()=>{draws++;return (natural-.5)/20;}});
   assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
   const [caster,target]=result.snapshot.state;
   assert.equal(draws,1);assert.equal(caster.actionsRemaining,0);assert.equal(caster.focusPointsCurrent,0);assert.equal(caster.thralls?.length,1);
   assert.equal(target.currentHp,foe.currentHp);assert.deepEqual(target.immunities,['bleed','poison']);
   assert.equal(target.conditions.find(c=>c.name==='Persistent Damage')?.damageFormula,formula);
   assert.equal(bloodInfusionActive(target.conditions),!!formula);
   assert.equal(damageTypeImmunity(target,'bleed'),formula?undefined:'bleed');
   assert.equal(damageTypeImmunity(target,'poison'),'poison');
   assert.equal(resolveDamagePackets(target,[{type:'bleed',amount:3}]).total,formula?3:0);
   // Independently reviewed monster IWR must not bypass the shared projection.
   const shadow={...target,sourceEnemyId:'blood-shadow',monsterSaveRoot:{actorId:target.id,placementId:'blood-shadow',parentId:'pathfinder-monster-core:VotlWUsFKdOrHWF6',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'} as NonNullable<Combatant['monsterSaveRoot']>};
   assert.equal(resolveReviewedMonsterDamage(shadow,[{type:'bleed',amount:10}],{magical:true,ghostTouch:false})?.total,formula?5:0);
   if(formula){
    const persisted=settledEncounterVitality(target).conditions;
    assert.ok(bloodInfusionActive(advanceElapsedConditions(persisted,1059)));
    const expired={...target,conditions:advanceElapsedConditions(target.conditions,1060)};
    assert.equal(damageTypeImmunity(expired,'bleed'),'bleed');
    assert.equal(resolveDamagePackets(expired,[{type:'bleed',amount:3}]).total,0);
    assert.deepEqual(projectDamageImmunities(['all-damage','bleed','poison'],target.conditions),['all-damage','poison']);
   }
  }
  const deniedFlesh=dispatchCombatAction(placed,thrallActionRequest('blood-not-flesh',actor.id,BLOOD_INFUSION,{sacrificeThrallId:placed.state[0].thralls![0].id,saveTargetId:foe.id,leaveTerrain:true}),placed.revision,bg,{next:()=>{throw Error('Unowned terrain must not roll');}}).snapshot;
  assert.equal(deniedFlesh.revision,placed.revision);
  const denied=dispatchCombatAction(placed,thrallActionRequest('blood-no-clock',actor.id,BLOOD_INFUSION,{sacrificeThrallId:placed.state[0].thralls![0].id,saveTargetId:foe.id}),placed.revision,g,{next:()=>{throw Error('Missing clock must not roll');}}).snapshot;
  assert.equal(denied.revision,placed.revision);
 }
 // Dead Weight at levels 1 and 4: actual Flesh grant, exact secondary
 // target, four degree outcomes, one Focus/two actions, one destruction.
 for(const level of [1,4]){
  const flesh=buildCharacterSheetFromDraft(withNecromancerChoices(createRecommendedDraft('Necromancer',level),'Puppeteer','Flesh'));
  const actor:Combatant={...owner,level,feats:flesh.feats,focusSpells:flesh.focusSpells,spellcasters:flesh.spellcasters,focusPointsCurrent:1};
  const dc=flesh.spellcasters.find(c=>c.tradition==='occult')!.spellDC;
  const foe:Combatant={...owner,id:'dead-weight-target',side:'enemy',className:undefined,feats:[],focusSpells:[],x:3,y:0,saves:{fortitude:dc-10,reflex:0,will:0}};
  const begin=initialCombatantSnapshot([actor,foe]);
  const placed=dispatchCombatAction(begin,thrallActionRequest('dead-weight-create',actor.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'},{x:0,y:1,size:'Medium'}]}),0,g,{next:()=>{throw Error('Placement does not roll');}}).snapshot;
  assert.equal(placed.receipts.at(-1)?.status,'completed');
  const terrainCast=dispatchCombatAction(placed,thrallActionRequest('flesh-terrain',actor.id,DEAD_WEIGHT,{sacrificeThrallId:placed.state[0].thralls![0].id,saveTargetId:foe.id,leaveTerrain:true}),placed.revision,g,{next:()=>.475}).snapshot;
  assert.equal(terrainCast.receipts.at(-1)?.status,'completed');
  const zones=combatTerrainRoster(terrainCast.state,encounter);assert.equal(zones.length,1);assert.equal(zones[0].duration.remaining,100);
  assert.ok(temporaryTerrainMovementKeys(terrainCast.state,encounter,tileMap)?.has('1,0'));
  validateCombatTerrainHistory(terrainCast.state,terrainCast.receipts,encounter);
  const tampered=terrainCast.state.map(c=>c.id===actor.id?{...c,temporaryTerrain:c.temporaryTerrain!.map(t=>({...t,cells:t.cells.map(k=>({...k,x:k.x+1}))}))}:c);
  assert.throws(()=>validateCombatTerrainHistory(tampered,terrainCast.receipts,encounter));
  const expired=advanceCombatTerrain(terrainCast.state,encounter,Array.from({length:100},()=>({kind:'turn' as const,actorId:actor.id,boundary:'start' as const})));
  assert.equal(combatTerrainRoster(expired,encounter).length,0);
  for(const [natural,slowed,off] of [[20,0,false],[10,0,true],[5,1,true],[1,2,true]] as const){
   const req=thrallActionRequest('dead-weight-'+natural,actor.id,DEAD_WEIGHT,{sacrificeThrallId:placed.state[0].thralls![0].id,saveTargetId:foe.id});
   const result=dispatchCombatAction(placed,req,placed.revision,g,{next:()=>(natural-.5)/20});
   assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,0);assert.equal(result.snapshot.state[0].focusPointsCurrent,0);assert.equal(result.snapshot.state[0].thralls?.length,1);
   assert.equal(combatTerrainRoster(result.snapshot.state,encounter).length,0);
   assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'),off);
   assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Slowed')?.value??0,slowed);
  }
 }
 // The same optional fixed-cell grant works when destruction is a free daily
 // resource activity or the end of a moving Strike, rather than a grave save.
 {
  const flesh=buildCharacterSheetFromDraft(withNecromancerChoices(createRecommendedDraft('Necromancer',1),'Puppeteer','Flesh'));
  const actor:Combatant={...owner,id:'comb-pc-'+flesh.id,sourceCharacterId:flesh.id,feats:flesh.feats,focusSpells:flesh.focusSpells,spellcasters:flesh.spellcasters,focusPointsMax:flesh.focusPointsMax,focusPointsCurrent:0,daily:ensureDailyResources(flesh)};
  const fg={...g,strike:{...strike,turnOwnerId:actor.id}};
  const noRoll={next:()=>{throw Error('No roll required');}};
  const request=thrallActionRequest('flesh-create',actor.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'},{x:0,y:1,size:'Medium'}]});
  const placed=dispatchCombatAction(initialCombatantSnapshot([actor]),request,0,fg,noRoll).snapshot;
  assert.equal(placed.receipts.at(-1)?.status,'completed');
  const consume=dispatchCombatAction(placed,thrallActionRequest('flesh-consume',actor.id,CONSUME_THRALL,{consumeThrallId:placed.state[0].thralls![0].id,leaveTerrain:true}),placed.revision,fg,noRoll).snapshot;
  assert.equal(consume.receipts.at(-1)?.status,'completed');assert.equal(consume.state[0].focusPointsCurrent,1);assert.equal(consume.state[0].actionsRemaining,2);
  assert.ok(temporaryTerrainMovementKeys(consume.state,encounter,tileMap)?.has('1,0'));
  validateCombatTerrainHistory(consume.state,consume.receipts,encounter);
  const victim:Combatant={...owner,id:'flesh-charge-target',className:undefined,feats:[],focusSpells:[],side:'enemy',x:3,y:0,ac:actor.spellcasters![0].attackBonus+10,currentHp:40,maxHp:40};
  const battle=dispatchCombatAction(initialCombatantSnapshot([actor,victim]),request,0,fg,noRoll).snapshot;
  const choice={thrallId:battle.state[0].thralls![0].id,strikeTargetId:victim.id,damageType:'slashing',destination:{x:2,y:0},sacrifice:true,leaveTerrain:true as const};
  const charge=dispatchCombatAction(battle,thrallActionRequest('flesh-charge',actor.id,THRALL_CHARGE,choice),battle.revision,fg,{next:()=>.55}).snapshot;
  assert.equal(charge.receipts.at(-1)?.status,'completed');assert.equal(charge.state[0].thralls?.length,1);assert.equal(charge.state[0].actionsRemaining,0);
  const keys=temporaryTerrainMovementKeys(charge.state,encounter,tileMap);
  assert.ok(keys?.has('2,0'));assert.ok(!keys?.has('1,0'));
  validateCombatTerrainHistory(charge.state,charge.receipts,encounter);
 }
 // Rank 1 and 2 area spells use the sacrificed thrall's square, one
 // damage roll shared by all creatures, and each creature's own save.
 for(const level of [1,4]){
  const bone=buildCharacterSheetFromDraft(withNecromancerChoices(createRecommendedDraft('Necromancer',level),'Puppeteer','Bone'));
  const actor:Combatant={...owner,level,feats:bone.feats,focusSpells:bone.focusSpells,spellcasters:bone.spellcasters,focusPointsCurrent:1};
  const dc=bone.spellcasters.find(c=>c.tradition==='occult')!.spellDC;
  const foe:Combatant={...owner,id:'area-foe',side:'enemy',className:undefined,feats:[],focusSpells:[],x:5,y:0,maxHp:100,currentHp:100,saves:{fortitude:dc-10,reflex:dc-10,will:0}};
  const ally:Combatant={...foe,id:'area-ally',side:'pc',x:4,y:1};
  const outside:Combatant={...foe,id:'outside-area',x:7,y:4};
  const begin=initialCombatantSnapshot([actor,foe,ally,outside]);
  const placed=dispatchCombatAction(begin,thrallActionRequest('area-create',actor.id,CREATE_THRALL,{placements:[{x:4,y:0,size:'Small'},{x:0,y:2,size:'Medium'}]}),0,g,{next:()=>{throw Error('Placement does not roll');}}).snapshot;
  assert.equal(placed.receipts.at(-1)?.status,'completed');
  const id=placed.state[0].thralls![0].id;
  // Mastery selects damage type per recipient with one shared roll and exact ownership.
  const masteryId='class-features:P6jOiGkQYSmalYNB';
  assert.ok(actor.feats?.some(f=>f.publishedFeatSourceId===masteryId));
  const masteryPlacement=()=>thrallActionRequest('area-create',actor.id,CREATE_THRALL,{placements:[{x:4,y:0,size:'Small'},{x:0,y:2,size:'Medium'}]});
  const noRoll={next:()=>{throw Error('Placement does not roll');}};
  const undead=dispatchCombatAction(initialCombatantSnapshot([actor,foe,{...ally,voidHealing:true},outside]),masteryPlacement(),0,g,noRoll).snapshot;
  assert.equal(undead.receipts.at(-1)?.status,'completed');
  const masteryThrall=undead.state[0].thralls![0].id;
  let masteryDraws=0;const masteryRank=Math.ceil(level/2);
  const hit=dispatchCombatAction(undead,thrallActionRequest('mastery-hit',actor.id,NECROTIC_BOMB,{sacrificeThrallId:masteryThrall,vitalityTargetIds:[ally.id]}),undead.revision,g,{next:()=>++masteryDraws<=masteryRank?.99:.225});
  assert.equal(hit.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(hit.route));
  assert.equal(hit.snapshot.state[1].currentHp,100-12*masteryRank);
  assert.equal(hit.snapshot.state[2].currentHp,100-12*masteryRank);
  assert.equal(masteryDraws,masteryRank+2);
  const unownedActor={...actor,feats:actor.feats?.filter(f=>f.publishedFeatSourceId!==masteryId)};
  const unowned=dispatchCombatAction(initialCombatantSnapshot([unownedActor,foe,{...ally,voidHealing:true},outside]),masteryPlacement(),0,g,noRoll).snapshot;
  assert.equal(unowned.receipts.at(-1)?.status,'completed');
  const denied=dispatchCombatAction(unowned,thrallActionRequest('mastery-unowned',actor.id,NECROTIC_BOMB,{sacrificeThrallId:unowned.state[0].thralls![0].id,vitalityTargetIds:[ally.id]}),unowned.revision,g,{next:()=>{throw Error('Unowned choice cannot roll');}});
  assert.equal(denied.snapshot.revision,unowned.revision);
  assert.equal(denied.snapshot.receipts.length,unowned.receipts.length);
  const outsideChoice=dispatchCombatAction(placed,thrallActionRequest('mastery-outside',actor.id,NECROTIC_BOMB,{sacrificeThrallId:id,vitalityTargetIds:[outside.id]}),placed.revision,g,{next:()=>{throw Error('Outside choice cannot roll');}});
  assert.equal(outsideChoice.snapshot.revision,placed.revision);
  assert.equal(outsideChoice.snapshot.receipts.length,placed.receipts.length);
  for(const spell of [NECROTIC_BOMB,BONE_SPEAR]){
   const choice={sacrificeThrallId:id,...(spell===BONE_SPEAR?{aim:{x:5,y:0}}:{})};
   const rank=Math.ceil(level/2),dice=spell===NECROTIC_BOMB?rank:2*rank;
   let draws=0;
   const result=dispatchCombatAction(placed,thrallActionRequest('area-'+spell,actor.id,spell,choice),placed.revision,g,{next:()=>{draws++;return draws<=dice?.99:.225;}});
   assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,0);assert.equal(result.snapshot.state[0].focusPointsCurrent,0);assert.equal(result.snapshot.state[0].thralls?.length,1);
   assert.equal(result.snapshot.state[1].currentHp,100-12*rank);
   assert.equal(result.snapshot.state[2].currentHp,spell===NECROTIC_BOMB?100-12*rank:100);
   assert.equal(result.snapshot.state[3].currentHp,100);
   assert.equal(draws,dice+(spell===NECROTIC_BOMB?2:1));
  }
 }
 // Spirit acquisition: Life Tap's Drained is temporary HP loss, not damage;
 // use absolute elapsed time for both the debuff and recipient healing limit.
 {
  const spirit=buildCharacterSheetFromDraft(withNecromancerChoices(createRecommendedDraft('Necromancer',4),'Puppeteer','Spirit'));
  const actor:Combatant={...owner,level:4,maxHp:40,currentHp:10,feats:spirit.feats,focusSpells:spirit.focusSpells,spellcasters:spirit.spellcasters,focusPointsCurrent:1};
  const dc=spirit.spellcasters.find(c=>c.tradition==='occult')!.spellDC;
  const foe:Combatant={...owner,id:'tap-target',side:'enemy',className:undefined,level:3,maxHp:40,currentHp:40,feats:[],focusSpells:[],x:3,y:0,saves:{fortitude:dc-10,reflex:0,will:0}};
  const tg={...g,strike:{...strike,nowSeconds:1000}};
  const placed=dispatchCombatAction(initialCombatantSnapshot([actor,foe]),thrallActionRequest('tap-create',actor.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'},{x:0,y:1,size:'Medium'}]}),0,tg,{next:()=>{throw Error('Placement does not roll');}}).snapshot;
  assert.equal(placed.receipts.at(-1)?.status,'completed');
  for(const [natural,value] of [[20,0],[10,1],[5,2],[1,3]] as const){
   const req=thrallActionRequest('tap-'+natural,actor.id,LIFE_TAP,{sacrificeThrallId:placed.state[0].thralls![0].id,saveTargetId:foe.id,healTargetId:actor.id});
   const result=dispatchCombatAction(placed,req,placed.revision,tg,{next:()=>(natural-.5)/20});
   assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
   const [caster,target]=result.snapshot.state;
   assert.equal(caster.actionsRemaining,0);assert.equal(caster.focusPointsCurrent,0);assert.equal(caster.thralls?.length,1);
   assert.equal(target.currentHp,40-3*value);assert.equal(caster.currentHp,10+6*value);
   assert.equal(target.conditions.find(c=>c.name==='Drained')?.value??0,value);
   if(value){
    assert.equal(target.conditions.find(c=>c.name==='Drained')?.expiresAtSeconds,1060);
    assert.equal(caster.conditions.find(c=>c.name==='Life Tap Immunity')?.expiresAtSeconds,1600);
    const persisted=settledEncounterVitality(caster).conditions;
    assert.ok(advanceElapsedConditions(persisted,1599).some(c=>c.name==='Life Tap Immunity'));
    assert.ok(!advanceElapsedConditions(persisted,1600).some(c=>c.name==='Life Tap Immunity'));
    assert.ok(!advanceElapsedConditions(settledEncounterVitality(target).conditions,1060).some(c=>c.name==='Drained'));
    const locked=initialCombatantSnapshot([{...placed.state[0],conditions:persisted},placed.state[1]]);
    const repeat=dispatchCombatAction(locked,{...req,id:'tap-repeat-'+natural},0,tg,{next:()=>(natural-.5)/20}).snapshot;
    assert.equal(repeat.receipts.at(-1)?.status,'completed');assert.equal(repeat.state[0].currentHp,10);assert.equal(repeat.state[1].currentHp,40-3*value);
   }
  }
 }
}
