import './skill-feat-gaps.cases';
import assert from 'node:assert/strict';
import type {CharacterSheet,CombatEncounterData,Combatant,GridTile,CampaignState,ConsumableItem} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {recallSubjectCheckModifiers,settleAncestryRecallRewards,consumeRecallSubjectCheck} from '../src/lib/rules/integration/ancestryRecallRewards';
import {strikeRequest,treatPoisonRequest,moveRequest,dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {l4ActionIssue,l4ActionModes,l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {turnStartTriggerConditions,DIABOLIC_CERTITUDE} from '../src/lib/rules/integration/turnStartTriggers';
import {getRecallSkillOptions,resolveOrganizedPlayRecallKnowledge} from '../src/lib/rules/combat/recallKnowledge';

import {horizontalLeapDistance,longJumpDistance} from '../src/lib/rules/combat/jumping';
import {castDivine,mortalHealingDegree,noteDivineHealing} from '../src/lib/rules/integration/divineHealing';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {ABSORB_MAGIC,OVERFLOWING_BLADE,TRICK_MAGIC_ITEM,CHROMOTHERAPY,COMICAL_RECOVERY,ROLLING_LANDING,SANCTIFY_WATER,SPIT_TAKE,SPIT_TAKE_DRINK} from '../src/lib/rules/integration/skillFeatIds';
import {markDrink,markMagic,markToppled,openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {expireQuickAlchemy,planBombStrike} from '../src/lib/rules/integration/alchemistActions';
import {ordinaryAthleticsRequest} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {scrollAcquisition,scrollCastOptions} from '../src/lib/rules/spellcasting/scrollCasting';
import {forgetTrickedItems,ownCasting} from '../src/lib/rules/spellcasting/itemActivators';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planSpellCastDebit} from '../src/lib/rules/integration/spellCastDebit';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {inspiredMemoryLearns} from '../src/lib/rules/integration/livingNexus';
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {settlePersistentAfflictionExposure} from '../src/lib/rules/integration/afflictionConditions';
import {planDowntimeProject} from '../src/lib/campaigns/downtimeProjects';
import {incomeSkillData} from '../src/lib/campaigns/earnIncome';
import {getDowntimeBudget,settleDowntimeActivity} from '../src/lib/campaignDowntime';
import {firstAidChoices,firstAidRequest} from '../src/lib/rules/integration/nativeFirstAid';
import {getConditionValue} from '../src/lib/rules/combat/conditionState';
import {initiativeActionsFor,settleOpeningInitiativeActions} from '../src/lib/rules/integration/initiativeFreeActions';
import {plannerGear,producePlannedGear} from '../src/lib/campaigns/prescientPlanner';

type Category='Skill'|'General'|'Archetype';
const feat=(name:string,category:Category='Skill')=>({...classifyImportedFeat(name,category,lookupCompendiumFeat(name)!.l),slot:'Test'});
const feats=(...names:string[])=>names.map(n=>feat(n));
const tileMap=new Map(),encounter={id:'enc',gridWidth:12,gridHeight:12,ambientLight:'bright'} as CombatEncounterData;
const geo=(turnOwnerId:string,round=1,nowSeconds=1000)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId,nowSeconds,defensiveWindows:true,outcomeWindows:true}});
const pc={id:'pc',name:'Pat',side:'pc',sourceCharacterId:'pat',x:0,y:0,zFt:0,level:8,saves:{fortitude:14,reflex:14,will:14},speedFt:30,landSpeedFt:30,actionsRemaining:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],heldWeaponHands:{},freeHands:2,attacksThisTurn:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:26,perception:14,fortitude:14,reflex:14,will:14,skills:{},skillRanks:{},feats:[],traits:['human','humanoid'],initiative:10,resistances:[],weaknesses:[],immunities:[]} as unknown as Combatant;
const foe={...pc,id:'foe',name:'Foe',side:'enemy',sourceCharacterId:undefined,x:1,initiative:20,traits:['devil','fiend','unholy'],recallKnowledgeDC:24,recallKnowledgeSkills:['religion']} as unknown as Combatant;
let n=0;
const run=(state:Combatant[],actionId:string,targets:string[],patch:{mode?:string}={},seed=7,g=geo('pc'))=>
 dispatchCombatAction(initialCombatantSnapshot(state),l4ClassFeatRequest('t'+(++n),state[0].id,actionId,targets,patch),0,g,new SeededRandom(seed));

// --- Initiative: a Lore replaces Perception on the same die, and a battle plan is a roll of its own.
{
 const base=createStarterRoster()[0];
 const enemy=(name:string,traits:string[],i:number)=>({id:'e'+i,name,level:3,traits,hp:40,ac:18,perception:9,fortitude:9,reflex:9,will:9,speedFt:25,weapons:[],saves:{fortitude:9,reflex:9,will:9},skills:{},maxHp:40,resistances:[],weaknesses:[],spawnX:4+i,spawnY:4});
 const enc=(traits:string[][],patch:Partial<CombatEncounterData>={})=>({id:'enc',title:'T',description:'',gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:4}],enemies:traits.map((t,i)=>enemy('E'+i,t,i)),...patch}) as unknown as CombatEncounterData;
 const sheet=(names:string[],lore:string,patch:Partial<CharacterSheet>={})=>({...base,level:6,perception:5,feats:feats(...names),lores:[{name:lore,modifier:30,profRank:4}],...patch}) as CharacterSheet;
 const begin=(s:CharacterSheet,e:CombatEncounterData,seed=3)=>{const r=initializeEncounterWithExploration([s],e,[],'none',undefined,new SeededRandom(seed));return {who:r.combatants.find(c=>c.sourceCharacterId===s.id)!,o:r.initiativeObservations[0],logs:r.explorationLogs.map(l=>l.summary)};};
 const devil=enc([['devil','fiend']]);
 const known=begin(sheet(['Devil You Know'],'Devil Lore'),devil),plain=begin(sheet([],'Devil Lore'),devil);
 assert.equal(known.o.die,plain.o.die,'the same die');
 assert.ok(known.logs.includes('Initiative · Devil You Know'),known.logs.join());
 assert.ok(known.who.initiative!>plain.who.initiative!+20);
 assert.ok(!begin(sheet(['Devil You Know'],'Devil Lore'),enc([['undead']])).logs.includes('Initiative · Devil You Know'));
 assert.ok(!begin(sheet(['Devil You Know'],'Hellknight Lore'),devil).logs.includes('Initiative · Devil You Know'),'the respective Lore');
 assert.ok(begin(sheet(['Dueling Acumen'],'Dueling Lore'),devil).logs.includes('Initiative · Dueling Acumen'));
 assert.ok(!begin(sheet(['Dueling Acumen'],'Dueling Lore'),enc([['devil'],['devil']])).logs.includes('Initiative · Dueling Acumen'),'only one opponent');
 const scout=(s:number,patch:Partial<CombatEncounterData>={},activity:CharacterSheet['explorationActivity']='Scout')=>begin(sheet(['Battle Planner'],'Warfare Lore',{explorationActivity:activity}),enc([['devil']],patch),s);
 assert.ok(scout(3).logs.includes('Initiative · Battle Planner'));
 assert.ok(!scout(3,{},'Search').logs.includes('Initiative · Battle Planner'),'nobody scouted');
 assert.ok(!scout(3,{isAmbush:true}).logs.includes('Initiative · Battle Planner'),'no plan survives an ambush');
 // The plan is kept only when it beats an average roll.
 const poor=(s:number)=>begin(sheet(['Battle Planner'],'Warfare Lore',{explorationActivity:'Scout',lores:[{name:'Warfare Lore',modifier:5,profRank:4}]}as Partial<CharacterSheet>),devil,s);
 const used=Array.from({length:30},(_,s)=>poor(s+1)).filter(r=>r.logs.includes('Initiative · Battle Planner'));
 assert.ok(used.length>3&&used.length<27,String(used.length));
 assert.ok(used.every(r=>r.o.die>=9));
}
// --- Devil You Know: +1, or +2 at master, on the next check against that creature.
{
 const own=(rank:4|6)=>({...pc,feats:feats('Devil You Know'),lores:[{name:'Devil Lore',modifier:15,profRank:rank}]}) as unknown as Combatant;
 const after=(a:Combatant,option:string,degree:'success'|'failure'='success')=>settleAncestryRecallRewards(a,foe,option,degree,{encounterId:'enc',round:1,nowSeconds:1000});
 assert.equal(recallSubjectCheckModifiers(after(own(4),'lore:Devil Lore'),'foe')[0].value,1);
 assert.equal(recallSubjectCheckModifiers(after(own(6),'lore:Devil Lore'),'foe')[0].value,2);
 assert.equal(recallSubjectCheckModifiers(after(own(6),'lore:Devil Lore'),'other').length,0);
 assert.equal(recallSubjectCheckModifiers(after(own(6),'skill:religion'),'foe').length,0);
 assert.equal(recallSubjectCheckModifiers(after(own(6),'lore:Devil Lore','failure'),'foe').length,0);
 assert.equal(consumeRecallSubjectCheck(after(own(4),'lore:Devil Lore'),'foe').length,0);
}
// --- Diabolic Certitude: only as the turn begins, about a devil; a success is critical.
{
 const owner={...pc,feats:feats('Diabolic Certitude'),skills:{religion:14},skillRanks:{religion:4}} as unknown as Combatant;
 const begun={...owner,conditions:turnStartTriggerConditions(owner,1,[owner,foe])};
 assert.equal(begun.conditions.length,1);
 assert.equal(turnStartTriggerConditions(owner,1,[owner,{...foe,traits:['undead']}]).length,0);
 assert.ok(l4ActionIssue([owner,foe],'pc',DIABOLIC_CERTITUDE,'foe',undefined,geo('pc').strike));
 const r=run([begun,foe],DIABOLIC_CERTITUDE,['foe']),a=r.snapshot.state[0];
 assert.equal(a.actionsRemaining,3);
 assert.equal(a.combatAssessmentOffer?.targetId,'foe');
 const option=getRecallSkillOptions(a,foe)[0];
 const degree=(who:Combatant,die:number)=>resolveOrganizedPlayRecallKnowledge(who,foe,'lowest_save',null,option,false,{roll:()=>die,next:()=>0,factId:i=>'f'+i}).settledDegree;
 assert.equal(degree(owner,12),'success');
 assert.equal(degree(a,12),'criticalSuccess');
 assert.equal(degree(a,1),'failure');
 assert.equal(degree(a,8),'failure');
}
// --- Malleable Movement: the held mind weapon adds 5 feet, never past the Speed.
{
 const mind={id:'wpn-mind-weapon',name:'Mind Weapon',isRanged:false,traits:[],reachFt:5} as unknown as Combatant['weapons'][number];
 const smith={...pc,feats:feats('Malleable Movement'),weapons:[mind],heldWeaponHands:{'wpn-mind-weapon':1},skillRanks:{athletics:4}} as unknown as Combatant;
 assert.equal(horizontalLeapDistance(smith),20);
 assert.equal(horizontalLeapDistance({...smith,heldWeaponHands:{}}),15);
 assert.equal(horizontalLeapDistance({...smith,speedFt:15,landSpeedFt:15} as Combatant),15,'capped by Speed');
 assert.equal(longJumpDistance(smith,22,'success'),25);
}
// --- Mortal Healing: a success is critical unless divine magic healed the patient within a day.
{
 const medic={level:4,feats:feats('Mortal Healing')} as unknown as CharacterSheet;
 assert.equal(mortalHealingDegree(medic,undefined,'success',1000),'criticalSuccess');
 assert.equal(mortalHealingDegree(medic,undefined,'failure',1000),'failure');
 assert.equal(mortalHealingDegree({...medic,feats:[]},undefined,'success',1000),'success');
 const healed=noteDivineHealing(undefined,1000);
 assert.equal(mortalHealingDegree(medic,healed,'success',1000+86399),'success');
 assert.equal(mortalHealingDegree(medic,healed,'success',1000+86400),'criticalSuccess');
 const owner={...pc,feats:feats('Mortal Healing')} as unknown as Combatant,hurt={...pc,id:'hurt',currentHp:10} as Combatant;
 const heal=(divine:boolean,state=[owner,hurt])=>applyCombatHealing(state,'hurt',5,{divine,magical:true,nowSeconds:1000}).state.find(c=>c.id==='hurt')!.daily;
 assert.equal(mortalHealingDegree(medic,heal(true),'success',2000),'success');
 assert.equal(mortalHealingDegree(medic,heal(false),'success',2000),'criticalSuccess','other magic does not count');
 assert.equal(heal(true,[{...owner,feats:[]},hurt]),undefined,'not recorded for nobody');
 const cleric=(tradition:string)=>({...pc,mostRecentAction:{kind:'spell-cast',casterIndex:0},spellcasters:[{tradition}]}) as unknown as Combatant;
 assert.equal(castDivine(cleric('divine')),true);
 assert.equal(castDivine(cleric('primal')),false);
 assert.equal(castDivine({...cleric('x'),spellcasters:[],className:'Champion'} as Combatant),true);
}
// --- Chromotherapy: one assisted recovery inside your own bright light.
{
 const healer={...pc,feats:feats('Chromotherapy'),skillRanks:{medicine:4}} as unknown as Combatant;
 const burning={...pc,id:'ally',x:3,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'1d6'}]} as unknown as Combatant;
 const dark={...encounter,ambientLight:'dark'} as CombatEncounterData;
 const lit=(patch:object={},enc=dark)=>{const g=geo('pc');return {...g,encounter:enc,strike:{...g.strike,encounter:enc,lightSources:[{id:'torch',x:0,y:0,brightRadiusFt:20,dimRadiusFt:40,attachedToCombatantId:'pc',...patch}]}} as unknown as ReturnType<typeof geo>;};
 const issue=(g:ReturnType<typeof geo>,ally=burning)=>l4ActionIssue([healer,ally],'pc',CHROMOTHERAPY,'ally','fire',g.strike);
 assert.equal(issue(lit()),undefined);
 assert.ok(issue(lit({},encounter)),'bright light drowns it out');
 assert.ok(issue(lit({attachedToCombatantId:'foe'})),'not somebody else’s torch');
 assert.ok(issue(lit(),{...burning,x:6} as Combatant),'outside the bright light');
 const outcomes=Array.from({length:20},(_,s)=>{const r=run([healer,burning],CHROMOTHERAPY,['ally'],{mode:'fire'},s+1,lit());assert.equal(r.snapshot.state[0].actionsRemaining,1);return r.snapshot.state[1];});
 const cured=outcomes.filter(c=>!c.conditions.length).length;
 assert.ok(cured>4&&cured<19,String(cured));
 assert.ok(issue(lit(),outcomes.find(c=>c.conditions.length)!),'one assisted recovery a round');
}
// --- Spit-Take from a waterskin, and after a potion.
{
 const comic={...pc,feats:feats('Spit-Take'),skills:{performance:18},skillRanks:{performance:4},carriedItems:[{id:'skin',name:'Waterskin',hands:1,drawAllowed:true}],heldItemHands:{skin:1}} as unknown as Combatant;
 const g=geo('pc').strike;
 assert.equal(l4ActionIssue([comic,foe],'pc',SPIT_TAKE,'foe',undefined,g),undefined);
 assert.ok(l4ActionIssue([{...comic,heldItemHands:{}},foe],'pc',SPIT_TAKE,'foe',undefined,g));
 assert.ok(l4ActionIssue([comic,{...foe,x:3}],'pc',SPIT_TAKE,'foe',undefined,g));
 const seen=new Set<string>();
 for(let s=1;s<60;s++){
  const [a,t]=run([comic,foe],SPIT_TAKE,['foe'],{},s).snapshot.state,d=t.conditions.find(c=>c.name==='Dazzled'),sick=a.conditions.some(c=>c.name==='Sickened');
  assert.equal(a.actionsRemaining,2);
  seen.add(sick?'sick':d?'dazzled '+d.durationRounds:'nothing');
  assert.ok(l4ActionIssue([a,t],'pc',SPIT_TAKE,'foe',undefined,g));
  assert.ok(l4ActionIssue([a,t],'pc',SPIT_TAKE,'foe',undefined,geo('pc',2,1006).strike),'immune for an hour');
 }
 assert.deepEqual([...seen].sort(),['dazzled 1','dazzled 10','nothing','sick']);
 const drunk=markDrink([comic,foe],'pc'),clock={encounterId:'enc',round:1,nowSeconds:1000};
 const open=openConditionResponses(drunk,clock);
 assert.deepEqual(open.map(o=>o.uses.map(u=>u.label)),[['Spit it at Foe']]);
 assert.equal(openConditionResponses(markDrink([comic,{...foe,x:4}],'pc'),clock).length,0);
 const after=run(drunk,SPIT_TAKE_DRINK,[],{mode:'foe'}).snapshot.state;
 assert.equal(after[0].actionsRemaining,3,'the drink was the action');
 assert.equal(openConditionResponses(after,clock).length,0);
}
// --- Sanctify Water: throwable holy water until the end of the next turn.
{
 const priest={...pc,traits:['human','holy'],feats:feats('Sanctify Water'),skillRanks:{religion:4},carriedItems:[{id:'kit',name:"Adventurer's Kit",hands:1,drawAllowed:true}]} as unknown as Combatant;
 const ally={...pc,id:'ally',x:1,y:1,carriedItems:[{id:'skin',name:'Waterskin',hands:1,drawAllowed:true}]} as unknown as Combatant;
 const g=geo('pc').strike;
 assert.deepEqual(l4ActionModes([priest,ally,foe],'pc',SANCTIFY_WATER,undefined,g).map(m=>m.key),['holy:pc','holy:ally']);
 assert.equal(l4ActionModes([{...priest,traits:['human']},ally,foe],'pc',SANCTIFY_WATER,undefined,g).length,0,'no deity to sanctify with');
 const one=run([priest,ally,foe],SANCTIFY_WATER,[],{mode:'holy:ally'}).snapshot.state;
 assert.equal(one[1].consumables?.[0].name,'Holy Water');
 assert.equal(one[0].consumables?.length??0,0);
 assert.equal(one[0].actionsRemaining,2);
 const master=run([{...priest,skillRanks:{religion:6}},ally,foe],SANCTIFY_WATER,[],{mode:'holy:pc'}).snapshot.state;
 assert.equal(master[0].consumables?.length,1);assert.equal(master[1].consumables?.length,1);
 assert.equal(l4ActionModes(one,'pc',SANCTIFY_WATER,undefined,g).map(m=>m.key).join(),'holy:pc','that container is spent');
 // The priest keeps it through the next turn; an ally who acts later only has this round.
 const gone=(c:Combatant,round:number)=>!expireQuickAlchemy(c,'end',round).consumables?.length;
 assert.equal(gone(master[0],1),false);assert.equal(gone(master[0],2),true);
 assert.equal(gone(master[1],1),true);
 const thrown=planBombStrike(master,'pc','pc','foe',master[0].consumables![0].id,new SeededRandom(3),tileMap);
 assert.ok(thrown.ok);
}
// --- Comical Recovery: a skill check that topples you may be answered.
{
 const clown={...pc,feats:feats('Comical Recovery'),skills:{performance:20,athletics:14},skillRanks:{performance:4}} as unknown as Combatant;
 const brute={...foe,skills:{athletics:30}} as unknown as Combatant,clock={encounterId:'enc',round:1,nowSeconds:1000};
 const trip=(d:Combatant,seed:number)=>dispatchCombatAction(initialCombatantSnapshot([d,brute]),ordinaryAthleticsRequest('trip'+seed,'foe','pc','trip'),0,geo('foe'),new SeededRandom(seed)).snapshot.state;
 const down=Array.from({length:10},(_,s)=>trip(clown,s+1)).find(s=>s[0].conditions.some(c=>c.name==='Prone'))!;
 const asked=openConditionResponses(down,clock);
 assert.equal(asked.length,1);
 assert.ok(asked[0].text.includes('DC 40'),asked[0].text);
 assert.equal(openConditionResponses(trip({...clown,feats:[]},1),clock).length,0);
 assert.equal(openConditionResponses(markToppled([clown],[{...clown,conditions:[{name:'Prone'}]}],'pc',20).map(c=>({...c,reactionAvailable:false})),clock).length,0);
 const easy=markToppled([clown,foe],[{...clown,conditions:[{name:'Prone'}]},foe],'pc',22);
 const results=Array.from({length:40},(_,s)=>run(easy,COMICAL_RECOVERY,[],{mode:'use'},s+1));
 const up=results.filter(r=>!r.snapshot.pending&&!r.snapshot.state[0].conditions.some(c=>c.name==='Prone'));
 assert.ok(up.length>5);assert.ok(up.every(r=>r.snapshot.state[0].reactionAvailable===false));
 const crit=results.find(r=>r.snapshot.pending)!;
 const prompt=pendingCombatPrompt(crit.snapshot)!,laugh=prompt.choices.find(c=>c.label.startsWith('Foe'))!;
 const done=resumeCombatAction(crit.snapshot,combatPromptDecision(prompt,laugh.id),crit.snapshot.revision,geo('pc'),new SeededRandom(1)).snapshot.state;
 assert.ok(done[1].conditions.some(c=>c.name==='No Reactions'));
 assert.ok(!done[0].conditions.some(c=>c.name==='Prone'));
}
// --- Rolling Landing: land unhurt, roll on.
{
 const cliff=new Map([...Array(12)].flatMap((_,x)=>[...Array(12)].map((_,y):[string,GridTile]=>[x+','+y,{x,y,terrain:'normal',elevationFt:x===0?10:0} as unknown as GridTile])));
 const g=(owner='pc')=>{const b=geo(owner);return {...b,tileMap:cliff,strike:{...b.strike,tileMap:cliff},movementConsequences:{encounterLevel:3,hazardsDisabled:false,turnOwnerId:owner}} as unknown as ReturnType<typeof geo>;};
 const cat=(rank:2|4|6)=>({...pc,zFt:10,hasCatFall:true,feats:feats('Rolling Landing'),skills:{acrobatics:16},skillRanks:{acrobatics:rank}}) as unknown as Combatant;
 const fell=(c:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([c,{...foe,x:9,y:9}]),moveRequest('fall'+(++n),'pc','stride',1,0),0,g(),new SeededRandom(2)).snapshot.state;
 const land=fell(cat(4)),clock={encounterId:'enc',round:1,nowSeconds:1000};
 assert.equal(land[0].x,1);assert.equal(land[0].currentHp,100);
 const open=openConditionResponses(land,clock);
 assert.equal(open.length,1);assert.equal(open[0].squares,true);
 assert.equal(openConditionResponses(fell({...cat(4),hasCatFall:false} as Combatant),clock).length,0,'hurt by the fall');
 const reach=(c:Combatant)=>l4ActionModes(fell(c),'pc',ROLLING_LANDING,undefined,g().strike).filter(m=>m.key!=='skip').map(m=>Math.max(Math.abs(Number(m.key.split(',')[0])-1),Number(m.key.split(',')[1])));
 assert.equal(Math.max(...reach(cat(2))),1,'trained: a Step');
 assert.equal(Math.max(...reach(cat(4))),3,'expert: half the Speed');
 assert.equal(Math.max(...reach(cat(6))),6,'master: the full Speed');
 const rolled=run(land,ROLLING_LANDING,[],{mode:'4,0'},5,g()).snapshot.state[0];
 assert.equal(rolled.x,4);assert.equal(rolled.reactionAvailable,false);assert.equal(rolled.actionsRemaining,land[0].actionsRemaining);
}
// --- Trick Magic Item: a held scroll or wand is castable until the turn ends.
{
 const scroll={id:'s1',name:'Scroll of Heal',category:'scroll',quantity:1,usedThisSession:0,...scrollAcquisition('Heal',1)!} as unknown as ConsumableItem;
 const rogue={...pc,feats:feats('Trick Magic Item'),className:'Rogue',playerAttributes:{int:1,wis:2,cha:4},skills:{religion:12,nature:3},skillRanks:{religion:4},consumables:[scroll],carriedItems:[{id:'link',name:'Scroll of Heal',hands:1,drawAllowed:true,consumableId:'s1'}],heldItemHands:{link:1}} as unknown as Combatant;
 const g=geo('pc').strike,modes=(a:Combatant)=>l4ActionModes([a,foe],'pc',TRICK_MAGIC_ITEM,undefined,g).map(m=>m.key);
 assert.deepEqual(modes(rogue),['religion:s1'],'Nature is untrained');
 assert.deepEqual(modes({...rogue,heldItemHands:{}}),[],'not held');
 assert.equal(scrollCastOptions(rogue).length,0);
 const tries=Array.from({length:40},(_,s)=>run([rogue,foe],TRICK_MAGIC_ITEM,[],{mode:'religion:s1'},s+1).snapshot.state[0]);
 const won=tries.find(a=>scrollCastOptions(a).length)!,lost=tries.find(a=>!scrollCastOptions(a).length)!;
 assert.equal(won.actionsRemaining,2);
 const option=scrollCastOptions(won)[0];
 assert.ok(option.usable);
 assert.equal(won.spellcasters![option.casterIndex].spellDC,10+8+4,'level and the best mental attribute');
 assert.equal(run([{...rogue,skillRanks:{religion:6}},foe],TRICK_MAGIC_ITEM,[],{mode:'religion:s1'},tries.indexOf(won)+1).snapshot.state[0].spellcasters!.at(-1)!.spellDC,10+8+2+4,'a master is trained in it');
 assert.equal(scrollCastOptions({...won,consumables:[{...scroll,id:'s2'}],carriedItems:[{...won.carriedItems![0],consumableId:'s2'}]} as Combatant).length,0,'only the tricked item');
 assert.deepEqual(modes(lost),[],'not again this turn');
 assert.equal(scrollCastOptions(forgetTrickedItems(won)).length,0);
 assert.deepEqual(ownCasting(won.spellcasters!),[],'never saved to the sheet');
 const ended=settleTurnBoundary([won,foe],'pc',1,new Set(['pc']),{encounterStartSeconds:0,encounterId:'enc'} as Parameters<typeof settleTurnBoundary>[4]).state;
 assert.equal(scrollCastOptions(ended.find(c=>c.id==='pc')!).length,0,'gone when the turn ends');
}
// --- Living Nexus: Absorb Magic, its save bonus, Overflowing Blade; Inspired Memory.
{
 const blade={id:'w',name:'Sword',attackBonus:40,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[],weaponCategory:'martial',group:'sword'} as unknown as Combatant['weapons'][number];
 const nexus=(...names:string[])=>({...pc,weapons:[blade],heldWeaponHands:{w:1},feats:[feat('Living Nexus Dedication','Archetype'),...feats(...names)]}) as unknown as Combatant;
 const clock={encounterId:'enc',round:1,nowSeconds:1000},g=geo('foe');
 const caster={...pc,id:'ally',x:4,spellcasters:[{name:'Cleric',tradition:'divine',castingSource:'class',castingType:'prepared',ability:'wis',attackBonus:14,spellDC:24,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:['Guidance']}]} as unknown as Combatant;
 const cast=(at:Combatant,owner=nexus('Inspired Memory'))=>{const option=buildCastOptions(at).find(o=>o.kind==='cantrip')!,r=planSpellCastDebit([owner,at],{actorId:at.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:1} as never);assert.ok(r.ok,JSON.stringify(r).slice(0,200));return r.state;};
 const near=cast(caster),asked=openConditionResponses(near,clock);
 assert.deepEqual(asked.map(a=>a.name),['Absorb Magic']);
 assert.equal(openConditionResponses(cast({...caster,x:9}),clock).length,0,'beyond 30 feet');
 assert.equal(openConditionResponses(cast(caster,{...pc}),clock).length,0);
 const full=run([...near],ABSORB_MAGIC,[],{mode:'use'},3,g).snapshot.state[0];
 assert.ok(full.conditions.some(c=>c.name==='Overflowing'));assert.equal(full.reactionAvailable,false);
 assert.equal(openConditionResponses(markMagic([full,{...caster}],'ally'),clock).length,0,'already overflowing');
 const save=(a:Combatant,traits:string[])=>resolveRolledEffectSave(a,'will',10,20,traits).rollTotal;
 assert.equal(save(full,['arcane'])-save(pc,['arcane']),1);
 assert.equal(save(full,['poison'])-save(pc,['poison']),0);
 assert.equal(save({...full,level:15},['occult'])-save({...pc,level:15},['occult']),2);
 // The creature whose magic it was is easier to recall for a minute.
 const wisdom=(a:Combatant)=>getRecallSkillOptions({...a,skills:{religion:14},skillRanks:{religion:4}} as Combatant,foe)[0].modifier;
 const fromFoe=run([...markMagic([nexus('Inspired Memory'),foe],'foe','spells:x')],ABSORB_MAGIC,[],{mode:'use'},3,g).snapshot.state[0];
 assert.equal(wisdom(fromFoe)-wisdom(nexus('Inspired Memory')),1);
 assert.equal(wisdom(full)-wisdom(nexus('Inspired Memory')),0,'another creature’s magic');
 assert.equal(inspiredMemoryLearns(fromFoe.daily,'spells:x',1000+86400),true);
 assert.equal(inspiredMemoryLearns(fromFoe.daily,'spells:x',1000+8*86400),false);
 assert.equal(inspiredMemoryLearns(fromFoe.daily,'spells:y',1000),false);
 // Overflowing Blade spends it.
 const ready={...fromFoe,reactionAvailable:true},tough={...foe,ac:10,currentHp:300,maxHp:300} as Combatant;
 const hit=dispatchCombatAction(initialCombatantSnapshot([ready,tough]),strikeVariantRequest('ob','pc',OVERFLOWING_BLADE,'foe','w'),0,geo('pc'),new SeededRandom(5)).snapshot;
 assert.ok(hit.receipts.length,'the Strike resolved');
 assert.ok(!hit.state[0].conditions.some(c=>c.name==='Overflowing'));
 assert.equal(hit.state[0].actionsRemaining,2);
 const plain=dispatchCombatAction(initialCombatantSnapshot([ready,tough]),strikeRequest('p','pc','foe','w'),0,geo('pc'),new SeededRandom(5)).snapshot;
 assert.ok(hit.state[1].currentHp<plain.state[1].currentHp,'extra force damage');
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...ready,conditions:[]},tough]),strikeVariantRequest('ob2','pc',OVERFLOWING_BLADE,'foe','w'),0,geo('pc'),new SeededRandom(5)).snapshot.receipts.length,0);
 assert.equal(feat('Living Nexus Dedication','Archetype').combatActionKey,'custom_active','it has a button');
}
// --- Crystal Healing: gems instead of a toolkit, Occultism instead of Medicine.
{
 const gem=(name:string,quantity:number,i:number)=>({id:'gem'+i,name,quantity,category:'other',carryState:'stowed',bulk:0,equipmentSourceId:lookupEquipmentByName(name)!.id});
 const base=createStarterRoster()[0],healer=(rank:2|4,...gems:ReturnType<typeof gem>[])=>({...base,feats:[...base.feats,...feats('Crystal Healing')],skills:{...base.skills,occultism:{modifier:12,profRank:rank}},inventory:[...(base.inventory??[]),...gems]}) as unknown as CharacterSheet;
 const crystals=(pc:CharacterSheet)=>ordinaryCombatItems(pc).find(i=>i.toolkit?.kind==='crystals')?.toolkit?.bonus;
 assert.equal(crystals(healer(2,gem('Amethyst',2,1))),0);
 assert.equal(crystals(healer(2,gem('Amethyst',1,1))),undefined,'two stones');
 assert.equal(crystals(healer(2,gem('Agate',2,1))),undefined,'worth 1 gp');
 assert.equal(crystals(healer(4,gem('Amethyst',10,1))),1,'50 gp and an expert');
 assert.equal(crystals(healer(2,gem('Amethyst',10,1))),0);
 assert.equal(crystals({...healer(4,gem('Amethyst',10,1)),feats:base.feats}),undefined);
 const venom=settlePersistentAfflictionExposure([],'pathfinder-monster-core:6aaBmiOgqZ5h2IhW/item:K56mdzOHeveTvQ5D',{kind:'expose',instanceId:'venom',ownerId:'wasp',recipientId:'ally',nowSeconds:1000},'failure',()=>{throw Error('fixed');});
 const medic={...pc,skills:{occultism:15,medicine:0},skillRanks:{occultism:4},carriedItems:[{id:'healing-crystals',name:'Healing crystals',hands:1,drawAllowed:false,toolkit:{kind:'crystals',sourceId:'feats:6O8MoMheHs5hNHX1',bonus:1,worn:true,nativeBaseVerified:true}}]} as unknown as Combatant;
 const sick={...pc,id:'ally',x:1,conditions:venom.conditions} as Combatant;
 const treat=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a,sick]),treatPoisonRequest('tp','pc','ally','venom'),0,geo('pc'),{next:()=>.95} as unknown as SeededRandom).snapshot;
 const done=treat(medic);
 assert.equal(done.receipts[0]?.status,'completed');
 assert.equal(done.receipts[0].changes.find(c=>c.type==='medicine.poison-treatment')?.data.total,20+16);
 assert.equal(done.state[1].conditions.find(c=>c.affliction)?.affliction?.treatment?.value,4);
 assert.equal(treat({...medic,carriedItems:[]}).receipts.length,0);
}
// --- Acupuncturist: a day of study helps the ally's next downtime check.
{
 const [a,b]=createStarterRoster(),kit={id:'kit',name:"Healer's Toolkit",quantity:1,category:'tool',carryState:'worn',equipmentSourceId:'equipment:s1vB3HdXjMigYAnY'};
 const needles={...a,currentHp:a.maxHp,feats:[...a.feats,...feats('Acupuncturist')],skills:{...a.skills,medicine:{modifier:10,profRank:2}},inventory:[...(a.inventory??[]),kit],downtimeUsage:undefined} as unknown as CharacterSheet;
 const patient={...b,currentHp:b.maxHp,level:2,skills:{...b.skills,crafting:{modifier:5,profRank:2}},downtimeUsage:undefined} as CharacterSheet;
 const campaign={id:'acu',activePartyIds:[a.id,b.id],activeSessionId:null,roster:[needles,patient],sessions:[{sessionNumber:1,downtimeDays:10}],completedSessions:[{sessionNumber:1,gameTime:{elapsedSeconds:60,downtimeDays:0}}],treasuryGp:100,downtimeLog:[]} as unknown as CampaignState;
 const study=(c:CampaignState,die:number)=>planDowntimeProject(c,a.id,'Acupuncture',1,b.id,()=>die,'2026-12-26')?.(c);
 const crafting=(c:CampaignState)=>incomeSkillData(c.roster[1],'crafting')!.modifier;
 const helped=study(campaign,20)!;
 assert.equal(crafting(helped)-crafting(campaign),2,'critical success');
 assert.equal(crafting(study(campaign,10)!)-crafting(campaign),1);
 assert.equal(crafting(study(campaign,1)!)-crafting(campaign),-1);
 assert.equal(getDowntimeBudget(helped,helped.roster[0]).remaining,9);
 assert.equal(study(helped,20),undefined,'immune for a week');
 const worked=settleDowntimeActivity(helped,{id:'w',timestamp:'t',afterSessionNumber:1,characterId:b.id,characterName:b.name,activityType:'earn_income',daysSpent:2,goldDeltaGp:1,summary:''},0);
 assert.equal(crafting(worked),crafting(campaign),'one check only');
 assert.equal(study(worked,20),undefined,'still immune');
 assert.equal(planDowntimeProject(campaign,b.id,'Acupuncture',1,a.id,()=>20,'t'),undefined,'not without the feat');
}
// --- Prescient Planner: ordinary gear for its Price, once an expedition.
{
 const base=createStarterRoster()[0],planner={...base,level:4,currentHp:20,feats:[...base.feats,feat('Prescient Planner','General')]} as CharacterSheet;
 const gear=plannerGear(planner);
 for(const name of ["Healer's Toolkit",'Lantern (Hooded)','Repair Toolkit'])assert.ok(gear.some(o=>o.name===name),name);
 assert.ok(gear.every(o=>o.level<=2&&o.rarity==='common'&&!o.equipment.t.includes('magical')));
 const kit=gear.find(o=>o.name==="Healer's Toolkit")!,made=producePlannedGear(planner,undefined,50,kit.id,'s1',1000);
 assert.ok(made.ok);
 assert.ok(made.sheet.inventory!.some(i=>i.name==="Healer's Toolkit"));
 assert.equal(made.purseGp,50-kit.priceGp);
 assert.equal(producePlannedGear(made.sheet,made.daily,45,kit.id,'s1',2000).ok,false,'spent');
 assert.equal(producePlannedGear(made.sheet,made.daily,45,kit.id,'s2',2000).ok,true,'after the next shop');
 assert.equal(producePlannedGear(planner,undefined,0,kit.id,'s1',1000).ok,false,'nothing to pay with');
 assert.equal(producePlannedGear(base,undefined,50,kit.id,'s1',1000).ok,false);
}
// Mid-level recovery, treatment, and procurement all use the same owners as their base actions.
{
 const numb=feat('Numb to Death','General'),dying={...pc,feats:[numb],currentHp:0,conditions:[{name:'Dying',value:2},{name:'Wounded',value:1}]} as Combatant;
 const first=applyCombatHealing([dying],dying.id,3);
 assert.equal(first.restored,11);
 assert.equal(getConditionValue(first.state[0],'Wounded'),1);
 assert.equal(getConditionValue(first.state[0],'Dying'),0);
 assert.deepEqual(first.state[0].daily?.classFeatureDailyUses,[numb.publishedFeatSourceId]);
 const again=applyCombatHealing([{...dying,daily:first.state[0].daily}],dying.id,3);
 assert.equal(again.restored,3);
 assert.equal(getConditionValue(again.state[0],'Wounded'),2);
 assert.equal(applyCombatHealing([dying],dying.id,0).state[0].daily,undefined);
 assert.equal(applyCombatHealing([{...dying,feats:[]}],dying.id,3).restored,3);
 assert.equal(applyCombatHealing([{...dying,currentHp:20,conditions:[]}],dying.id,3).restored,3);
}
{
 const medic={...pc,skills:{medicine:15},skillRanks:{medicine:6},heldItemHands:{},carriedItems:[{id:'kit',name:"Healer's Toolkit",hands:1,drawAllowed:false,toolkit:{kind:'healing',sourceId:'equipment:s1vB3HdXjMigYAnY',bonus:0,worn:true,nativeBaseVerified:true}}],feats:feats('Advanced First Aid')} as Combatant;
 const patient={...pc,id:'patient',x:1,conditions:[{name:'Frightened',value:3,spellDC:25},{name:'Sickened',value:3,spellDC:25}]} as Combatant;
 assert.equal(firstAidChoices(patient,medic).length,2);
 assert.equal(firstAidChoices(patient,{...medic,feats:[]}).length,0);
 assert.equal(firstAidChoices(patient,{...medic,skillRanks:{medicine:4}}).length,0);
 assert.equal(firstAidChoices({...patient,conditions:[{name:'Frightened',value:2}]},medic).length,0);
 for(const [mode,name] of [['assuage-fear','Frightened'],['ameliorate-sickness','Sickened']] as const){
  const other=name==='Frightened'?'Sickened':'Frightened';
  const request=firstAidRequest('advanced:'+mode,medic.id,patient.id,mode);
  const outcome=(die:number)=>dispatchCombatAction(initialCombatantSnapshot([medic,patient]),request,0,geo('pc'),{next:()=>die}).snapshot;
  const success=outcome(.55);
  assert.equal(success.receipts[0]?.status,'completed');
  assert.equal(success.state[0].actionsRemaining,1);
  assert.equal(getConditionValue(success.state[1],name),1);
  assert.equal(getConditionValue(success.state[1],other),3);
  assert.equal(getConditionValue(outcome(.99).state[1],name),0);
  assert.equal(getConditionValue(outcome(0).state[1],name),3);
 }
}
{
 const base=createStarterRoster()[0],planner={...base,level:7,currentHp:20,feats:[...base.feats,feat('Prescient Planner','General'),feat('Prescient Consumable','General')]} as CharacterSheet;
 const potion=plannerGear(planner).find(o=>o.name==='Healing Potion (Minor)')!;
 const predictive={...classifyImportedFeat('Predictive Purchase (Investigator)','Class',6),slot:'Class Feat 6'};
 const investigator={...base,level:6,className:'Investigator',currentHp:20,feats:[predictive]} as CharacterSheet;
 assert.ok(plannerGear(investigator).some(o=>o.id===potion.id),'Predictive Purchase grants consumables a level early');
 assert.ok(producePlannedGear(investigator,undefined,100,potion.id,'s1',1000).ok);
 const rogueFeat={...classifyImportedFeat('Predictive Purchase (Rogue)','Class',8),slot:'Class Feat 8'},rogue={...base,level:8,className:'Rogue',currentHp:20,feats:[rogueFeat]} as CharacterSheet;
 assert.ok(plannerGear(rogue).some(o=>o.id===potion.id));
 assert.ok(!plannerGear({...rogue,feats:[]}).some(o=>o.id===potion.id));
 assert.equal(plannerGear({...investigator,level:5}).some(o=>o.id===potion.id),false);
 assert.equal(plannerGear({...investigator,feats:[{...predictive,sourceLink:undefined,publishedFeatSourceId:'feats:wrong'}]}).some(o=>o.id===potion.id),false);
 assert.ok(potion);
 assert.equal(plannerGear({...planner,level:6}).some(o=>o.id===potion.id),false);
 assert.ok(plannerGear(planner).every(o=>o.rarity==='common'&&o.level<=3));
 const made=producePlannedGear(planner,undefined,100,potion.id,'s1',1000);
 assert.ok(made.ok);
 assert.ok(made.sheet.inventory?.some(i=>i.equipmentSourceId===potion.equipment.id&&i.quantity===1));
 assert.ok(made.sheet.consumables.some(c=>c.equipmentSourceId===potion.equipment.id&&c.quantity===1));
 assert.equal(made.purseGp,100-potion.priceGp);
 assert.equal(producePlannedGear(made.sheet,made.daily,100,potion.id,'s1',2000).ok,false);
 assert.equal(producePlannedGear(planner,undefined,0,potion.id,'s1',1000).ok,false);
}
{
 const source=feat('Battle Cry'),sheet={...createStarterRoster()[0],id:'pat',level:7,feats:[source],skills:{intimidation:{profRank:6,modifier:20}}} as CharacterSheet;
 const speaker={...pc,id:'comb-pc-pat',feats:[source],skillRanks:{intimidation:6},skills:{intimidation:20},languages:['Common']} as Combatant;
 const enemy={...foe,id:'comb-en-e-0',x:2,languages:['Common']};
 assert.ok(initiativeActionsFor([sheet]).some(p=>p.profile.key==='battle-cry'));
 assert.ok(!initiativeActionsFor([{...sheet,feats:[]}]).some(p=>p.profile.key==='battle-cry'));
 const entries=['battle-cry:pat@0'],logs:{actorName:string;summary:string;detail:string}[]=[];
 const start=(s=sheet,a=speaker,t=enemy,e=entries,skip:string[]=[])=>settleOpeningInitiativeActions([a,t],[s],e,encounter,tileMap,[],()=>20,()=>.99,logs,skip);
 const result=start();
 assert.equal(result[0].actionsRemaining,speaker.actionsRemaining);
 assert.ok(result[0].demoralizedTargetIds?.includes(enemy.id));
 assert.equal(getConditionValue(result[1],'Frightened'),2);
 assert.equal(getConditionValue(start(sheet,speaker,{...enemy,x:9})[1],'Frightened'),0);
 assert.equal(getConditionValue(start(sheet,speaker,enemy,[],[])[1],'Frightened'),0);
 assert.equal(getConditionValue(start(sheet,speaker,enemy,entries,['pat'])[1],'Frightened'),0);
}
console.log('general-skill-feats: ok');

import {reduceLiveCondition as reduceOwnedCondition} from '../src/lib/rules/combat/conditionState';
{
 const owner={id:'calm',level:8,side:'pc',skillRanks:{occultism:6},feats:[{id:'feats:MSyU208twPGKU16W',name:'Calm and Centered',category:'Skill',level:8}],conditions:[{name:'Frightened',value:3},{name:'Stupefied',value:2}]} as unknown as import('../src/types/pf2e').Combatant;
 assert.equal(reduceOwnedCondition(owner.conditions,'Frightened',1,owner).find(c=>c.name==='Frightened')?.value,1);
 assert.ok(!reduceOwnedCondition(owner.conditions,'Stupefied',1,owner).some(c=>c.name==='Stupefied'));
 assert.equal(reduceOwnedCondition(owner.conditions,'Frightened',1,{...owner,feats:[]}).find(c=>c.name==='Frightened')?.value,2);
}
