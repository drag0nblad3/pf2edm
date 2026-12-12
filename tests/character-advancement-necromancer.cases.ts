import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import assert from 'node:assert/strict';
import {validDirgeDraft} from '../src/lib/reducedPreparedCasting';
import {refreshGraveSpell} from '../src/lib/necromancerGraveSpells';
import {acquiredClassChoiceRanks} from '../src/lib/sourceClassProgression';
import type {CharacterBuilderDraft} from '../src/lib/characterBuilderDraft';
function withNecromancerChoices(draft:CharacterBuilderDraft,method:'Reaper'|'Puppeteer',fascination:'Bone'|'Blood'|'Flesh'|'Spirit'):CharacterBuilderDraft{
 return {...draft,taggedClassChoices:(draft.taggedClassChoices??[]).map(c=>c.flag==='fatalMethod'?{...c,value:method}:c.flag==='grimFascination'?{...c,value:fascination}:c)};
}
import {preparedBookRequirements} from '../src/lib/campaigns/preparedBookAdvancement';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';

// Native Necromancer starting dirge and independent fatal method choices.
{
 const draft=createRecommendedDraft('Necromancer',1);
 assert.ok(validDirgeDraft(draft));
 assert.ok(draft.taggedClassChoices?.some(c=>c.flag==='fatalMethod'&&c.value==='Puppeteer'));
 assert.ok(draft.taggedClassChoices?.some(c=>c.flag==='grimFascination'&&c.value==='Bone'));
 assert.equal(draft.selectedCantrips.length,8);
 assert.equal(draft.selectedRank1Spells.length,4);
 const pc=buildCharacterSheetFromDraft(draft);
 const pool=pc.spellcasters[0];
 assert.deepEqual(pool.slotsMax,{1:1});
 assert.equal(pool.preparedCantrips?.length,5);
 assert.equal(pool.spells.filter(s=>s.rank===0).length,8);
 assert.equal(pool.spells.filter(s=>s.rank===1).length,5);
 assert.ok(pool.spells.some(s=>s.publishedSpellSourceId==='spells:wdA52JJnsuQWeyqz'));
 assert.equal(pc.focusPointsMax,2);
 assert.ok(pc.lores.some(l=>l.name==='Undead Lore'&&l.profRank===2));
 assert.ok(preparedBookRequirements(pc,2));
 const reaper=buildCharacterSheetFromDraft(withNecromancerChoices(draft,'Reaper','Bone'));
 assert.deepEqual(acquiredClassChoiceRanks('Necromancer',1,reaper.feats),{martial:2,medium:2});
 assert.deepEqual(acquiredClassChoiceRanks('Necromancer',1,pc.feats),{});
 assert.ok(pc.focusSpells.every(s=>s.manualOnly));
 assert.equal(pc.focusSpells.length,4);
 const graveCantrips=pc.focusSpells.filter(s=>s.isCantrip);
 assert.deepEqual(graveCantrips.map(s=>s.publishedSpellSourceId).sort(),['spells:1JaRoJvlf8EPvnnD','spells:NWDTNTpfPEc821pu'].sort());
 assert.ok(graveCantrips.every(s=>s.rank===0&&s.isFocus&&s.tradition==='focus'));
 const options=buildCastOptions({...pc,focusPointsCurrent:0}).filter(o=>o.key.startsWith('f-'));
 assert.equal(options.length,4);
 assert.equal(options.filter(o=>o.kind==='cantrip'&&o.usable&&o.spell.manualOnly).length,2);
 assert.equal(options.filter(o=>o.kind==='focus'&&!o.usable&&o.spell.manualOnly).length,2);
 for(const [method,fascination] of [['Puppeteer','Bone'],['Puppeteer','Blood'],['Puppeteer','Flesh'],['Reaper','Spirit']] as const){
  const early=buildCharacterSheetFromDraft(withNecromancerChoices(draft,method,fascination)).focusSpells;
  assert.equal(early.length,4);
  for(const s of early){
   const refreshed=refreshGraveSpell(s,5);
   assert.ok(refreshed);
   assert.equal(refreshed.id,s.id);
   assert.equal(refreshed.publishedSpellSourceId,s.publishedSpellSourceId);
   assert.equal(refreshed.rank,s.isCantrip?0:3);
   assert.equal(refreshed.manualOnly,true);
  }
 }
 assert.ok(pc.focusSpells.some(s=>s.name==='Bone Spear'));
 const blood=buildCharacterSheetFromDraft(withNecromancerChoices(draft,'Puppeteer','Blood'));
 assert.ok(blood.focusSpells.some(s=>s.name==='Blood Infusion'));
 assert.ok(!blood.focusSpells.some(s=>s.name==='Bone Spear'));
}


import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {CREATE_THRALL,advanceLiveThralls,liveThrallCheckpointIssue,thrallProfile,ownsCommandThrall} from '../src/lib/rules/integration/thrallLifecycle';
import {COMMAND_THRALL,THRALL_CHARGE,CONSUME_THRALL,DEAD_WEIGHT,NECROTIC_BOMB,BONE_SPEAR,LIFE_TAP,thrallActionRequest,thrallCombatProjection} from '../src/lib/rules/integration/thrallCommands';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {normalizeTraits} from '../src/lib/rules/traits/traitRegistry';
import {resolveRolledEffectSave,getEffectiveAC,isFlankedBy} from '../src/lib/rules/combat/statistics';
import {inheritedEffectSaveDegree} from '../src/lib/rules/imports/inheritedCheckEffects';
import {ensureDailyResources,refreshDailyResources} from '../src/lib/dailyResources';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {settledEncounterVitality} from '../src/lib/rules/integration/sessionVitality';

{
 const draft=createRecommendedDraft('Necromancer',1);
 const pc=buildCharacterSheetFromDraft(withNecromancerChoices(draft,'Puppeteer','Blood'));
 const owner:Combatant={ac:17,perception:5,saves:{fortitude:5,reflex:5,will:7},hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,hasChampionsReaction:false,hasBattleMedicine:false,hasGangUp:false,hasCatFall:false,hasBravery:false,battleMedicineUsedOn:[],sneakAttackDice:0,tokenColor:'#fff',subtitle:'Necromancer',id:'necromancer',name:'Necromancer',side:'pc',className:'Necromancer',level:1,x:0,y:0,zFt:0,size:'Medium',currentHp:10,maxHp:20,tempHp:0,conditions:[],feats:pc.feats,focusSpells:pc.focusSpells,focusPointsCurrent:2,spellcasters:pc.spellcasters,weapons:[],skills:{},vision:'normal',initiative:20,speedFt:25,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,heroPoints:0,defeated:false};
 assert.ok(thrallProfile(owner));assert.ok(ownsCommandThrall(owner));
 // Level 3–4 Mental Wards: ordinary Will saves against actual undead/haunt
 // mental or possession effects improve exactly one degree, never by label alone.
 for(const level of [1,2,3,4]){
  const built=buildCharacterSheetFromDraft(createRecommendedDraft('Necromancer',level));
  const actor:Combatant={...owner,level,feats:built.feats,saves:built.saves};
  const expected=level>=3?'criticalSuccess':'success';
  assert.equal(inheritedEffectSaveDegree(actor,'will','success',['mental'],['undead']).degree,expected);
  assert.equal(inheritedEffectSaveDegree(actor,'will','success',['possession'],['haunt']).degree,expected);
  for(const origin of [undefined,['humanoid'],['mental']])assert.equal(inheritedEffectSaveDegree(actor,'will','success',['mental'],origin).degree,'success');
  assert.equal(inheritedEffectSaveDegree(actor,'will','success',['fire'],['undead']).degree,'success');
  assert.equal(inheritedEffectSaveDegree(actor,'fortitude','success',['mental'],['undead']).degree,'success');
  assert.equal(inheritedEffectSaveDegree(actor,'will','failure',['mental'],['undead']).degree,'failure');
  assert.equal(inheritedEffectSaveDegree({...actor,feats:[]},'will','success',['mental'],['undead']).degree,'success');
  const dc=10+actor.saves.will;
  const check=resolveRolledEffectSave(actor,'will',10,dc,['mental'],[],['undead']);
  assert.equal(check.rawDegree,'success');assert.equal(check.degree,expected);
 }
 const encounter={id:'live-thralls',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
 const tileMap=new Map(),strike={encounter,tileMap,turnOwnerId:owner.id,round:1,lightSources:[],darknessZones:[]},g={encounter,tileMap,strike};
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
  for(const [natural,slowed,off] of [[20,0,false],[10,0,true],[5,1,true],[1,2,true]] as const){
   const req=thrallActionRequest('dead-weight-'+natural,actor.id,DEAD_WEIGHT,{sacrificeThrallId:placed.state[0].thralls![0].id,saveTargetId:foe.id});
   const result=dispatchCombatAction(placed,req,placed.revision,g,{next:()=>(natural-.5)/20});
   assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,0);assert.equal(result.snapshot.state[0].focusPointsCurrent,0);assert.equal(result.snapshot.state[0].thralls?.length,1);
   assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'),off);
   assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Slowed')?.value??0,slowed);
  }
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
  assert.notEqual(denied.snapshot.receipts.at(-1)?.status,'completed');
  const outsideChoice=dispatchCombatAction(placed,thrallActionRequest('mastery-outside',actor.id,NECROTIC_BOMB,{sacrificeThrallId:id,vitalityTargetIds:[outside.id]}),placed.revision,g,{next:()=>{throw Error('Outside choice cannot roll');}});
  assert.notEqual(outsideChoice.snapshot.receipts.at(-1)?.status,'completed');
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
 const initial=initialCombatantSnapshot([owner]);
 const request=thrallActionRequest('create-two',owner.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'},{x:0,y:1,size:'Medium'}]});
 assert.equal(normalizeTraits(['thrall'],'action').inputs[0]?.status,'recognized');
 const creation=dispatchCombatAction(initial,request,0,g,{next:()=>{throw Error('Create does not roll');}});
 const created=creation.snapshot;
 assert.equal(created.receipts[0]?.status,'completed',JSON.stringify(creation.route));
 assert.equal(created.state.length,1,'No additional initiative entry');
 assert.equal(created.state[0].actionsRemaining,2);
 assert.equal(created.state[0].focusPointsCurrent,2);
 const puppet:Combatant={...owner,id:'comb-pc-'+pc.id,sourceCharacterId:pc.id,focusPointsMax:pc.focusPointsMax,focusPointsCurrent:0,daily:ensureDailyResources(pc)};
 const consumeG={...g,strike:{...strike,turnOwnerId:puppet.id}};
 const spawn=thrallActionRequest('consume-create',puppet.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'},{x:0,y:1,size:'Medium'}]});
 const spawned=dispatchCombatAction(initialCombatantSnapshot([puppet]),spawn,0,consumeG,{next:()=>{throw Error('Placement must not roll');}}).snapshot;
 assert.equal(spawned.receipts.at(-1)?.status,'completed');
 const consume=thrallActionRequest('consume-thrall',puppet.id,CONSUME_THRALL,{consumeThrallId:spawned.state[0].thralls![0].id});
 const consumedResult=dispatchCombatAction(spawned,consume,spawned.revision,consumeG,{next:()=>{throw Error('Consume must not roll');}});
 const consumed=consumedResult.snapshot;
 assert.equal(consumed.receipts.at(-1)?.status,'completed',JSON.stringify(consumedResult.route));
 const caster=consumed.state[0];assert.equal(caster.actionsRemaining,2);assert.equal(caster.attacksThisTurn,0);assert.equal(caster.focusPointsCurrent,1);assert.equal(caster.currentHp,11);assert.equal(caster.thralls?.length,1);assert.equal(caster.daily?.graveFocusRestricted,true);
 assert.equal(caster.daily?.ownedPools?.find(p=>p.sourceId===CONSUME_THRALL)?.current,0);
 const foreign=resolveSpellEntry('Lay on Hands',1,'focus',1,true);
 const withForeign={...caster,focusSpells:[...caster.focusSpells!,foreign]};
 const choices=buildCastOptions(withForeign);
 const graveOption=choices.find(o=>o.spell.publishedSpellSourceId==='spells:cg1l2AxBenLU6JFE')!;
 const foreignOption=choices.find(o=>o.key==='f-'+foreign.id)!;
 assert.ok(graveOption.usable);assert.equal(foreignOption.usable,false);
 const graveDebit=planCastResources(withForeign,{actorId:caster.id,optionKey:graveOption.key,rank:graveOption.spell.rank});
 assert.ok(graveDebit.ok);if(graveDebit.ok){assert.equal(graveDebit.resources.focusPointsCurrent,0);assert.equal(graveDebit.resources.daily?.graveFocusRestricted,undefined);}
 assert.equal(planCastResources(withForeign,{actorId:caster.id,optionKey:foreignOption.key,rank:foreignOption.spell.rank}).ok,false);
 const ordinaryDebit=planCastResources({...withForeign,focusPointsCurrent:2},{actorId:caster.id,optionKey:foreignOption.key,rank:foreignOption.spell.rank});
 assert.ok(ordinaryDebit.ok);if(ordinaryDebit.ok){assert.equal(ordinaryDebit.resources.focusPointsCurrent,1);assert.equal(ordinaryDebit.resources.daily,undefined);}
 const spent=initialCombatantSnapshot([{...caster,focusPointsCurrent:0,daily:graveDebit.ok?graveDebit.resources.daily:caster.daily}]);
 const repeat=thrallActionRequest('consume-repeat',puppet.id,CONSUME_THRALL,{consumeThrallId:caster.thralls![0].id});
 assert.equal(dispatchCombatAction(spent,repeat,0,consumeG,{next:()=>{throw Error('Rejected action must not roll');}}).snapshot.revision,0);
 const renewed=refreshDailyResources(pc,caster.daily);assert.equal(renewed.graveFocusRestricted,undefined);assert.equal(renewed.ownedPools?.find(p=>p.sourceId===CONSUME_THRALL)?.current,1);
 assert.equal(created.state[0].thralls?.length,2);
 assert.equal(liveThrallCheckpointIssue(created.state,encounter,tileMap),undefined);
 assert.equal(computeReachableCells(created.state[0],encounter,tileMap,created.state,'stride').has('1,0'),false);
 const t=created.state[0].thralls![0];
 // Ordinary party melee attacks receive a flank from a stored thrall;
 // the thrall does not become an extra turn actor or grant ranged Off-Guard.
 const flankOwner:Combatant={...created.state[0],x:0,y:3,thralls:[{...t,x:1,y:3}]};
 const ally:Combatant={...owner,id:'flank-ally',className:'Fighter',feats:[],focusSpells:[],x:3,y:3,weapons:thrallCombatProjection(t,owner)!.weapons};
 const defender:Combatant={...owner,id:'flank-target',side:'enemy',className:undefined,feats:[],focusSpells:[],x:2,y:3,weapons:[],ac:16};
 const flanking=[flankOwner,ally,defender];
 assert.equal(isFlankedBy(defender,ally,flanking),true);
 assert.equal(getEffectiveAC(defender,ally,flanking,tileMap,{ranged:false}).isOffGuard,true);
 assert.equal(getEffectiveAC(defender,ally,flanking,tileMap,{ranged:true}).isOffGuard,false);
 assert.equal(isFlankedBy(defender,ally,[{...flankOwner,thralls:[]},ally,defender]),false);
 assert.equal(isFlankedBy(defender,ally,[{...flankOwner,thralls:[{...t,x:3,y:4}]},ally,defender]),false);
 const move=thrallActionRequest('command-stride',owner.id,COMMAND_THRALL,{thrallId:t.id,destination:{x:3,y:0}});
 const moved=dispatchCombatAction(created,move,created.revision,g,{next:()=>0.5}).snapshot;
 assert.equal(moved.receipts.at(-1)?.status,'completed');
 assert.equal(moved.state[0].actionsRemaining,1);
 assert.equal(moved.state[0].thralls?.find(t=>t.id===created.state[0].thralls![0].id)?.x,3);
 assert.equal(moved.state[0].attacksThisTurn,0);
 // The owner's paid action changes only the selected token's posture.
 const down=thrallActionRequest('drop-prone',owner.id,COMMAND_THRALL,{thrallId:t.id,posture:'drop-prone'});
 const prone=dispatchCombatAction(created,down,created.revision,g,{next:()=>{throw Error('Posture does not roll');}}).snapshot;
 assert.equal(prone.receipts.at(-1)?.status,'completed');
 assert.equal(prone.state[0].actionsRemaining,1);
 assert.equal(prone.state[0].thralls?.[0].prone,true);
 assert.equal(prone.state[0].thralls?.[1].prone,undefined);
 assert.equal(liveThrallCheckpointIssue(prone.state,encounter,tileMap),undefined);
 assert.equal(dispatchCombatAction(prone,move,prone.revision,g,{next:()=>0.5}).snapshot.revision,prone.revision);
 const tooFar=thrallActionRequest('crawl-too-far',owner.id,COMMAND_THRALL,{thrallId:t.id,destination:{x:3,y:0},mode:'crawl'});
 assert.equal(dispatchCombatAction(prone,tooFar,prone.revision,g,{next:()=>0.5}).snapshot.revision,prone.revision);
 const crawl=thrallActionRequest('crawl',owner.id,COMMAND_THRALL,{thrallId:t.id,destination:{x:2,y:0},mode:'crawl'});
 const crawled=dispatchCombatAction(prone,crawl,prone.revision,g,{next:()=>0.5}).snapshot;
 assert.equal(crawled.receipts.at(-1)?.status,'completed');
 assert.equal(crawled.state[0].actionsRemaining,0);
 assert.equal(crawled.state[0].thralls?.[0].x,2);
 assert.equal(crawled.state[0].thralls?.[0].prone,true);
 assert.equal(crawled.state[0].attacksThisTurn,0);
 const stand=thrallActionRequest('stand',owner.id,COMMAND_THRALL,{thrallId:t.id,posture:'stand'});
 assert.equal(dispatchCombatAction(created,stand,created.revision,g,{next:()=>0.5}).snapshot.revision,created.revision);
 const stood=dispatchCombatAction(prone,stand,prone.revision,g,{next:()=>0.5}).snapshot;
 assert.equal(stood.receipts.at(-1)?.status,'completed');
 assert.equal(stood.state[0].actionsRemaining,0);
 assert.equal(stood.state[0].thralls?.[0].prone,undefined);
 assert.equal(stood.state[0].thralls?.[0].x,1);
 // Commanded melee Strike uses the real target and the owner's spell attack
 // and MAP; the temporary actor is never inserted into persisted initiative.
 const attackBonus=owner.spellcasters![0].attackBonus;
 const victim:Combatant={...thrallCombatProjection(t,owner)!,id:'thrall-target',name:'Target',side:'enemy',x:2,y:0,ac:attackBonus+10,currentHp:20,maxHp:20,masterCombatantId:undefined,traits:[],immunities:[],weapons:[],conditions:[]};
 const fight=dispatchCombatAction(initialCombatantSnapshot([owner,victim]),request,0,g,{next:()=>{throw Error('Placement does not roll');}}).snapshot;
 assert.equal(fight.receipts.at(-1)?.status,'completed');
 const live=fight.state[0].thralls![0];
 const attackChoice={thrallId:live.id,strikeTargetId:victim.id,damageType:'slashing'};
 const attack=thrallActionRequest('thrall-strike',owner.id,COMMAND_THRALL,attackChoice);
 const hit=dispatchCombatAction(fight,attack,fight.revision,g,{next:()=>0.55}).snapshot;
 assert.equal(hit.receipts.at(-1)?.status,'completed');
 assert.equal(hit.state.length,2);
 assert.equal(hit.state[0].actionsRemaining,1);
 assert.equal(hit.state[0].attacksThisTurn,1);
 assert.equal(hit.state[1].currentHp,16);
 const again=thrallActionRequest('thrall-strike-map',owner.id,COMMAND_THRALL,attackChoice);
 const miss=dispatchCombatAction(hit,again,hit.revision,g,{next:()=>0.55}).snapshot;
 assert.equal(miss.receipts.at(-1)?.status,'completed');
 assert.equal(miss.state[0].actionsRemaining,0);
 assert.equal(miss.state[0].attacksThisTurn,2);
 assert.equal(miss.state[1].currentHp,16);
 const invalid=thrallActionRequest('thrall-strike-invalid',owner.id,COMMAND_THRALL,{...attackChoice,damageType:'fire'});
 assert.equal(dispatchCombatAction(fight,invalid,fight.revision,g,{next:()=>{throw Error('Invalid Strike must not roll');}}).snapshot.revision,fight.revision);
 const immediate=thrallActionRequest('create-and-strike',owner.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'}],immediateStrike:{strikeTargetId:victim.id,damageType:'slashing'}});
 const instant=dispatchCombatAction(initialCombatantSnapshot([owner,victim]),immediate,0,g,{next:()=>0.55}).snapshot;
 assert.equal(instant.receipts.at(-1)?.status,'completed');assert.equal(instant.state[0].actionsRemaining,2);assert.equal(instant.state[0].attacksThisTurn,1);assert.equal(instant.state[0].thralls?.length,1);assert.equal(instant.state[1].currentHp,16);
 const chargeVictim={...victim,x:3};
 const chargeStart=dispatchCombatAction(initialCombatantSnapshot([owner,chargeVictim]),request,0,g,{next:()=>{throw Error('Placement does not roll');}}).snapshot;
 const chargeChoice={thrallId:chargeStart.state[0].thralls![0].id,strikeTargetId:victim.id,damageType:'slashing',destination:{x:2,y:0},sacrifice:false};
 const charge=thrallActionRequest('charge',owner.id,THRALL_CHARGE,chargeChoice);
 const charged=dispatchCombatAction(chargeStart,charge,chargeStart.revision,g,{next:()=>0.55}).snapshot;
 assert.equal(charged.receipts.at(-1)?.status,'completed');assert.equal(charged.state[0].actionsRemaining,0);assert.equal(charged.state[0].attacksThisTurn,1);assert.equal(charged.state[0].focusPointsCurrent,2);assert.equal(charged.state[0].thralls?.[0].x,2);assert.equal(charged.state[1].currentHp,12);
 const sacrificed=dispatchCombatAction(chargeStart,thrallActionRequest('charge-sacrifice',owner.id,THRALL_CHARGE,{...chargeChoice,sacrifice:true}),chargeStart.revision,g,{next:()=>0.55}).snapshot;
 assert.equal(sacrificed.receipts.at(-1)?.status,'completed');assert.equal(sacrificed.state[0].thralls?.length,1);assert.equal(sacrificed.state[0].currentHp,11);assert.equal(sacrificed.state[1].currentHp,11);
 const badCharge=thrallActionRequest('charge-invalid',owner.id,THRALL_CHARGE,{...chargeChoice,destination:{x:7,y:7}});
 assert.equal(dispatchCombatAction(chargeStart,badCharge,chargeStart.revision,g,{next:()=>{throw Error('Rejected charge must not roll');}}).snapshot.revision,chargeStart.revision);
 const overlap=thrallActionRequest('occupied',owner.id,CREATE_THRALL,{placements:[{x:3,y:0,size:'Small'},{x:3,y:0,size:'Small'}]});
 assert.equal(dispatchCombatAction(moved,overlap,moved.revision,g,{next:()=>0.5}).snapshot.revision,moved.revision);
 let expired=moved.state;
 for(let i=0;i<9;i++)expired=advanceLiveThralls(expired,owner.id,encounter.id);
 assert.equal(expired[0].thralls?.length,2);
 expired=advanceLiveThralls(expired,owner.id,encounter.id);
 assert.equal(expired[0].thralls?.length,0);
 assert.equal(expired[0].currentHp,12);
 assert.equal(liveThrallCheckpointIssue([{...created.state[0],thralls:[{...t,ownerId:'forged'}]}],encounter,tileMap),'Invalid owned thrall placement or authority');
 const combined=thrallActionRequest('create-and-stride',owner.id,CREATE_THRALL,{placements:[{x:1,y:0,size:'Small'}],destination:{x:3,y:0}});
 const together=dispatchCombatAction(initial,combined,0,g,{next:()=>0.5}).snapshot;
 assert.equal(together.receipts[0]?.status,'completed');
 assert.equal(together.state[0].actionsRemaining,2);
 assert.equal(together.state[0].thralls?.[0].x,3);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...owner,feats:[]}]),request,0,g,{next:()=>0.5}).snapshot.revision,0);
}
