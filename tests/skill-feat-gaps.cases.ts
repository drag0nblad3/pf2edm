import assert from 'node:assert/strict';
import type {CampaignState,CharacterSheet,Combatant,ImportedFeat} from '../src/types/pf2e';
import {acquireAdvancementFeat,advancementFeatCandidates,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {craftingChoices,craftProjectStatistic,prepareCraftingProject,settleCraftingProject} from '../src/lib/campaigns/crafting';
import {claimCampaignVaultItem} from '../src/lib/campaignMerchantTransactions';
import {createLevelAdvancementDraft,societyLanguageCount,stageLevelSkillChoices} from '../src/lib/campaigns/levelAdvancementDraft';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {enemyRetortRequest,retortWorth} from '../src/lib/rules/integration/enemyRetch';
import {fascinatingPerformanceRequest,fascinatingPerformanceTargets} from '../src/lib/rules/integration/socialSkillActions';
import {EVERY_CONDITION,battleMedicineRemedies} from '../src/lib/rules/integration/nativeBattleMedicine';
import {noteMagicHealing} from '../src/lib/rules/integration/divineHealing';
import {SKILL_FEAT_ACTIONS} from '../src/lib/rules/integration/skillFeatActions';
import {BATTLE_CRY_CRIT,SCARE_TO_DEATH} from '../src/lib/rules/integration/skillFeatIds';
import {markDeed} from '../src/lib/rules/integration/conditionResponses';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';

const feat=(name:string,level=lookupCompendiumFeat(name)!.l):ImportedFeat=>({...classifyImportedFeat(name,'Skill',level),slot:'Skill Feat '+level});
const hero=(className:string,level:number,rank:2|4|6|8,feats:readonly string[]=[]):CharacterSheet=>{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft(className,level),name:'Tester',ancestryName:'Human',selectedFeats:[]} as never);
 return {...pc,skills:Object.fromEntries(Object.entries(pc.skills).map(([k,s])=>[k,{...s,modifier:s.modifier+rank-s.profRank,profRank:rank}])) as CharacterSheet['skills'],feats:[...pc.feats,...feats.map(n=>feat(n))]};
};
const slot=(pc:CharacterSheet)=>advancementFeatSlots(pc.className,pc.level)!.findIndex(s=>s.kind==='skill');
const status=(pc:CharacterSheet,name:string)=>advancementFeatCandidates(pc,slot(pc)).find(c=>c.feat.n===name)?.status;
const learn=(pc:CharacterSheet,name:string,extra?:string)=>acquireAdvancementFeat(pc,{slotIndex:slot(pc),sourceId:lookupCompendiumFeat(name)!.sourceId!,...(extra?{extra}:{})});

// Multilingual teaches its languages at level-up, more with a better Society rank, and can be taken again.
{
 const two=learn(hero('Rogue',4,4),'Multilingual','Elven | Dwarven');
 assert.ok(two.ok);assert.deepEqual(two.character.languages.slice(-2),['Elven','Dwarven']);
 assert.equal(learn(hero('Rogue',4,4),'Multilingual','Elven | Elven').ok,false);
 assert.equal(learn(hero('Rogue',8,6),'Multilingual','Elven | Dwarven').ok,false,'a master learns three');
 assert.ok(learn(hero('Rogue',8,6),'Multilingual','Elven | Dwarven | Goblin').ok);
 assert.ok(learn({...two.character,feats:two.character.feats.map(f=>f.name==='Multilingual'?{...f,slot:'Advancement 2 1 skill',level:2}:f)},'Multilingual','Goblin | Orcish').ok);
 // Society becomes master: one more for each Multilingual.
 const ready={...hero('Rogue',6,4,['Multilingual'])},draft={...createLevelAdvancementDraft(ready)!,skillChoices:[{kind:'skill' as const,skill:'society' as const}]};
 assert.equal(societyLanguageCount(ready,draft),1);
 const without=stageLevelSkillChoices(ready,draft,ready.attributes),given=stageLevelSkillChoices(ready,{...draft,societyLanguages:['Goblin']},ready.attributes);
 assert.equal(without.ok,false);assert.ok(given.ok&&given.languages.includes('Goblin'));
 assert.equal(stageLevelSkillChoices(ready,{...draft,skillChoices:[{kind:'skill',skill:'stealth'}],societyLanguages:['Goblin']},ready.attributes).ok,false);
}
// A faith, or the lack of one, is read from the sheet.
{
 const rogue=hero('Rogue',4,4,['Battle Medicine']),godless=hero('Rogue',4,4,['Battle Medicine','Godless Healing']),champion=hero('Champion',4,4,['Battle Medicine']);
 assert.deepEqual(['Godless Healing','Exhort the Faithful'].map(n=>status(rogue,n)),['eligible','eligible']);
 assert.equal(status(godless,'Mortal Healing'),'eligible');assert.equal(status(godless,'Exhort the Faithful'),undefined);
 assert.ok(champion.specials.some(s=>s.startsWith('Deity: ')));
 assert.equal(status(champion,'Sanctify Water'),'eligible');assert.equal(status(champion,'Godless Healing'),undefined);
}
// What the crafting feats open, from the workshop to the pack.
{
 const campaign=(pc:CharacterSheet)=>({id:'c',activeSessionId:null,sessions:[{sessionNumber:4,downtimeDays:12}],completedSessions:[{sessionNumber:4}],activePartyIds:[pc.id],roster:[pc],treasuryGp:10000,vaultItems:[],downtimeLog:[]}) as unknown as CampaignState;
 const make=(pc:CharacterSheet,name:string,count=1)=>{
  const c=campaign(pc),plan=prepareCraftingProject(c,pc.id,lookupEquipmentByName(name)!.id,2,()=>20,'2027-01-02',count);
  const done=plan&&settleCraftingProject(c,plan),item=done?.vaultItems?.[0];
  return item&&claimCampaignVaultItem(done!,item.id,pc.id);
 };
 const plain=hero('Rogue',6,4),offers=(pc:CharacterSheet,name:string)=>craftingChoices(pc).some(i=>i.n===name);
 for(const [name,item] of [['Magical Crafting','Spacious Pouch (Type I)'],['Snare Crafting','Spike Snare'],['Tattoo Artist','Warding Tattoo']]){
  assert.equal(offers(plain,item),false,item);const made=make({...plain,feats:[...plain.feats,feat(name)]},item,name==='Snare Crafting'?4:1);assert.ok(made?.ok,item);
 }
 const artist={...plain,feats:[...plain.feats,feat('Tattoo Artist')]};
 assert.equal(offers(artist,'Spacious Pouch (Type I)'),false);
 assert.equal(craftProjectStatistic(artist,lookupEquipmentByName('Warding Tattoo')!).modifier-craftProjectStatistic(artist,lookupEquipmentByName('Chain Shirt')!).modifier,1);
 const mage={...plain,feats:[...plain.feats,feat('Magical Crafting')]};
 for(const no of ['Warding Tattoo','Magic Wand (1st-Rank Spell)'])assert.equal(offers(mage,no),false,no);
 // A graft needs its formula, and is set in with Medicine.
 const horn=lookupEquipmentByName('Piercing Horn')!,grafter={...plain,feats:[...plain.feats,feat('Graft Technician',3)]};
 assert.equal(offers(grafter,horn.n),false);
 const knows={...grafter,knownFormulas:[horn.id]} as CharacterSheet;
 assert.equal(craftProjectStatistic(knows,horn).skill,'medicine');assert.ok(make(knows,horn.n)?.ok);
}
// Combat.
const ranks={intimidation:8,performance:6,medicine:8,diplomacy:8} as const;
const body=(id:string,side:'pc'|'enemy',x:number,more:object={})=>({id,name:id,side,level:16,maxHp:200,currentHp:200,tempHp:0,ac:30,x,y:2,zFt:0,speedFt:25,size:'Medium',actionsRemaining:3,reactionAvailable:true,conditions:[],weapons:[],feats:[],resistances:[],weaknesses:[],immunities:[],traits:['humanoid'],languages:['Common'],
 perceptionMod:20,saves:{fortitude:15,reflex:15,will:15},skills:{intimidation:30,performance:30,medicine:30,diplomacy:30},skillRanks:ranks,heroPoints:0,...more}) as unknown as Combatant;
const encounter={id:'gap',name:'Gap',gridWidth:12,gridHeight:5,enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as StrikeGeometry['encounter'];
const strike={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'hero',nowSeconds:1000} as unknown as StrikeGeometry;
const act=(id:string,state:Combatant[],targetId:string|undefined,dice:number[],mode?:string)=>{
 const left=[...dice],actor=state[0];
 return SKILL_FEAT_ACTIONS[id].run({state,actor,target:state.find(c=>c.id===targetId),g:strike,mode,roll:()=>{const n=left.shift();assert.ok(n!==undefined,'an extra die was rolled');return n;},ask:()=>'',note:()=>{}} as never);
};
const at=(s:Combatant[]|string,id:string)=>{assert.ok(typeof s!=='string',String(s));return (s as Combatant[]).find(c=>c.id===id)!;};
const has=(c:Combatant,name:string)=>c.conditions.find(k=>k.name===name);
// Scare to Death: DC 25. A critical success asks for a Fortitude save against DC 40.
{
 const menace=body('hero','pc',1,{feats:[{...feat('Scare to Death',15)}]}),foe=body('foe','enemy',3);
 const dead=at(act(SCARE_TO_DEATH,[menace,foe],'foe',[10,1]),'foe');
 assert.deepEqual([dead.currentHp,dead.defeated],[0,true]);
 const fled=at(act(SCARE_TO_DEATH,[menace,foe],'foe',[10,19]),'foe');
 assert.deepEqual([has(fled,'Frightened')?.value,!!has(fled,'Fleeing'),fled.defeated],[2,true,undefined]);
 const shaken=act(SCARE_TO_DEATH,[{...menace,skills:{...menace.skills!,intimidation:20}},foe],'foe',[6]);
 assert.equal(has(at(shaken,'foe'),'Frightened')?.value,2);
 assert.match(String(act(SCARE_TO_DEATH,shaken as Combatant[],'foe',[])),/immune/);
 // Through the board's own action route it costs one action.
 const played=dispatchCombatAction(initialCombatantSnapshot([menace,foe]),l4ClassFeatRequest('scare','hero',SCARE_TO_DEATH,['foe']),0,{encounter,tileMap:new Map(),strike} as never,{next:()=>.3}).snapshot.state;
 assert.deepEqual([played[0].actionsRemaining,!!has(played[1],'Frightened')||!!played[1].defeated],[2,true]);
 // A stronger creature treats the check as a step worse, and its save as a step better.
 const strong=body('foe','enemy',3,{level:17});
 assert.equal(at(act(SCARE_TO_DEATH,[menace,strong],'foe',[10]),'foe').currentHp,200);
 assert.match(String(act(SCARE_TO_DEATH,[menace,body('foe','enemy',3,{traits:['undead']})],'foe',[])),/living/);
 assert.match(String(act(SCARE_TO_DEATH,[{...menace,skillRanks:{...ranks,intimidation:6}} as Combatant,foe],'foe',[])),/legendary/);
}
// Battle Cry: a legendary owner may answer a critical hit.
{
 const shouter=body('hero','pc',1,{feats:[feat('Battle Cry',7)]}),foe=body('foe','enemy',3),hit=markDeed([shouter,foe],'crits','hero','foe');
 const shouted=act(BATTLE_CRY_CRIT,hit,undefined,[10],'use');
 assert.equal(has(at(shouted,'foe'),'Frightened')?.value,2);assert.equal(at(shouted,'hero').reactionAvailable,false);
 assert.equal(at(act(BATTLE_CRY_CRIT,hit,undefined,[],'skip'),'hero').reactionAvailable,true);
 const master=markDeed([{...shouter,skillRanks:{...ranks,intimidation:6}} as Combatant,foe],'crits','hero','foe');
 assert.equal(typeof act(BATTLE_CRY_CRIT,master,undefined,[],'use'),'string');
}
// Fascinating Performance reaches as many as the rank allows, and each is immune for an hour.
{
 const star=body('hero','pc',1,{feats:[feat('Fascinating Performance')]}),foes=[3,4,5].map((x,i)=>body('foe'+i,'enemy',x)),state=[star,...foes];
 assert.deepEqual(fascinatingPerformanceTargets(state,star,'foe1',strike),['foe1','foe0','foe2']);
 const g={encounter,tileMap:new Map(),strike} as never,request=(n:string,ids:string[])=>fascinatingPerformanceRequest(n,'hero',ids);
 const first=dispatchCombatAction(initialCombatantSnapshot(state),request('one',['foe0']),0,g,{next:()=>.95}).snapshot;
 assert.ok(has(first.state[1],'Fascinated'));
 const again=dispatchCombatAction(first,request('two',['foe0']),first.revision,g,{next:()=>.95}).snapshot;
 assert.equal(again.state[0].actionsRemaining,2,'nothing is spent on an immune observer');
 assert.deepEqual(fascinatingPerformanceTargets(first.state,first.state[0],'foe1',strike),['foe1','foe2']);
}
// A foe answers a Bon Mot with one action.
{
 const foe=body('foe','enemy',3,{conditions:[{name:'Bon Mot',value:2,sourceId:'hero',durationRounds:10}]}),g={encounter,tileMap:new Map(),strike:{...strike,turnOwnerId:'foe'}} as never;
 assert.equal(retortWorth(foe),2);
 // With its attacks made and one action left, it chooses to.
 const sword={id:'s',name:'Sword',group:'sword',attackBonus:25,damageDice:'2d8',damageBonus:5,damageType:'slashing',traits:[],isRanged:false,actions:1},spent=body('foe','enemy',2,{...foe,x:2,actionsRemaining:1,attacksThisTurn:2,skills:{},weapons:[sword]});
 const picked=decideEnemyAction(spent,[body('hero','pc',1),spent],encounter,new Map(),2,[],[],g,()=>.5);
 assert.equal(picked.thirdAction?.kind,'retort');assert.equal(nativeEnemyDecisionRequest('r',spent,picked)?.actionId,'basic:enemy-retort');
 const after=dispatchCombatAction(initialCombatantSnapshot([body('hero','pc',1),foe]),enemyRetortRequest('retort','foe'),0,g,{next:()=>.5}).snapshot.state[1];
 assert.deepEqual([!!has(after,'Bon Mot'),after.actionsRemaining],[false,2]);
}
// Paragon Battle Medicine with Mortal Healing treats every condition at once, unless magic healed the patient today.
{
 const medic=body('hero','pc',1,{feats:['Battle Medicine','Godless Healing','Mortal Healing','Paragon Battle Medicine'].map((n,i)=>feat(n,i===3?7:2))}),ally=body('ally','pc',2,{conditions:[{name:'Clumsy',value:2},{name:'Sickened',value:1}]});
 assert.equal(battleMedicineRemedies(medic,ally,1000)[0],EVERY_CONDITION);
 assert.equal(battleMedicineRemedies(medic,{...ally,daily:noteMagicHealing(undefined,900)},1000).includes(EVERY_CONDITION),false);
 assert.equal(battleMedicineRemedies({...medic,feats:medic.feats!.filter(f=>f.name!=='Mortal Healing')},ally,1000).includes(EVERY_CONDITION),false);
}
console.log('Skill feat gaps: languages, faith, crafting and the combat feats');
