import assert from 'node:assert/strict';
import type {CombatEncounterData,Combatant,GridTile,WeaponAttack} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {authoredMonsterSaveId,publishedMonsterSaveCandidates,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {settleCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {combatTemporaryLores} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {sustainConditionChoices} from '../src/lib/rules/integration/combatSustain';
import {encounterHideShelter} from '../src/lib/rules/integration/combatHide';
import {keenEyesTargetDC} from '../src/lib/rules/integration/keenEyes';
import {l4ActionModes,l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {settleEscapeState} from '../src/lib/rules/integration/conditionRecoveryActions';
import {ordinaryAthleticsAvailable} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {defenseActor,defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {monsterGrabRequest} from '../src/lib/rules/integration/monsterGrab';
import {wolfKnockdownRequest} from '../src/lib/rules/integration/packAnimals';
import {radialFollowupRequest} from '../src/lib/rules/integration/radialStrikeFollowup';
import {ancestryRecallSaveModifiers} from '../src/lib/rules/integration/ancestryRecallRewards';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {canNativeEnemyRetch} from '../src/lib/rules/integration/enemyRetch';
import {ancestryWeaponAttackModifiers,agelessPatienceDegree,agelessPatienceModifiers,defensiveNeedlesDamage} from '../src/lib/ancestryCombatPassives';
import {borrowedMartialTraining} from '../src/lib/rules/combat/borrowedTraining';
import {maneuverDefenseDC,resolveCombatSkillCheck,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {applyAlarmingDisappearance} from '../src/lib/rules/integration/combatHide';
import {applyNobleBloom,applyVictoriousVigor,applyDemonbloodFrenzy,applyShameTheSin,demonbloodFrenzyEligible,nobleBloomEligible,shameTheSinDice,shameTheSinEligible,victoriousVigorEligible} from '../src/lib/rules/integration/ancestryDamageReactions';
import {applySpellSurvivor,defianceUntoDeathEligible,elvenPersistenceReady,elvenPersistenceTotal,maskOfRejectionReady,payElvenPersistence,payMaskOfRejection,resolveDefianceUntoDeath,spellSurvivorResistance} from '../src/lib/ancestryReactions';
import {adaptiveAdeptSpell,ancestryFeatCantripOptions,maskOfPowerSpell} from '../src/lib/ancestryFeatMagic';
import {characterBulkProjection} from '../src/lib/inventoryEncumbrance';
import {hero as boardHero} from './support/castingBoard';
import {nightlyArmorOption} from '../src/lib/inventoryArmor';
import {ancestrySocialModifiers} from '../src/lib/ancestrySocialPassives';
import {isDniFeat} from '../src/lib/compendium/contentDni';
import type {ActionRequest} from '../src/lib/rules/core/contracts';

/** Level 5 ancestry feats that answer a Strike, a spell or a save, played through the encounter's own abilities. */
const outcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
const burst=(name:string,saveType:'reflex'|'will',damageType:string,traits:string[])=>({name,actions:2,description:name,type:'aoe',areaShape:'burst',rangeFt:60,areaRadiusFt:20,saveType,dc:30,damageFormula:'6d6',damageType,traits,saveOutcomes:outcomes});
export const maul:WeaponAttack={id:'maul',name:'Maul',attackBonus:30,damageDice:2,damageDie:6,damageBonus:6,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[]} as unknown as WeaponAttack;
export const field={id:'field',title:'',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:3,y:3}],ambientLight:'bright',
 enemies:[{id:'brute',name:'Brute',level:4,role:'Brute',maxHp:300,ac:12,perception:8,speedFt:25,saves:{fortitude:8,reflex:4,will:4},traits:['humanoid'],abilities:[burst('Firebomb','reflex','fire',['fire']),burst('Nightmare','will','mental',['mental'])],
  recallKnowledgeDC:15,recallKnowledgeSkills:['society'],weapons:[maul],tactics:'brute',spawnX:4,spawnY:3,spawnElevationFt:0,tokenColor:'#000'}]} as unknown as CombatEncounterData;
export const brute={...initializeCombatants([],field,[]).find(c=>c.side==='enemy')!,x:4,y:3,actionsRemaining:3} as Combatant;
export const geo=(turnOwnerId=brute.id,nowSeconds=1000,round=1)=>({encounter:field,tileMap:new Map(),strike:{encounter:field,tileMap:new Map(),lightSources:[],darknessZones:[],round,turnOwnerId,nowSeconds,defensiveWindows:true,outcomeWindows:true}});
export const of=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id)!;
export const hero=(ancestry:string,heritage:string,feats:readonly string[],patch:Partial<Combatant>={}):Combatant=>({id:'comb-pc-a',sourceCharacterId:'a',name:'Ada',side:'pc',className:'Fighter',level:5,playerAncestry:ancestry,playerHeritage:heritage,x:3,y:3,zFt:0,currentHp:200,maxHp:200,tempHp:0,ac:20,speedFt:25,speed:25,
 saves:{fortitude:10,reflex:10,will:10},classDC:22,perception:8,conditions:[],weapons:[{...maul,id:'own',name:'Club',attackBonus:15}],heldWeaponHands:{own:1},freeHands:1,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,defeated:false,heroPoints:0,vision:'normal',traits:['humanoid'],
 skills:{intimidation:12},skillRanks:{intimidation:4},playerAttributes:{str:4,dex:2,con:2,int:0,wis:1,cha:2},sourceScopedEffects:[],
 feats:feats.map(name=>({...classifyImportedFeat(name,'Ancestry',lookupCompendiumFeat(name)!.l),slot:'Ancestry'})),...patch}) as unknown as Combatant;
export const dice=(v:readonly number[])=>{let i=0;return {next:()=>v[Math.min(i++,v.length-1)]};},d20=(n:number)=>(n-.5)/20;
export type Run={offered:string[];state:readonly Combatant[];pc:Combatant;foe:Combatant};
const wrap=(offered:string[],state:readonly Combatant[]):Run=>({offered,state,pc:of(state,'comb-pc-a'),foe:of(state,brute.id)});
/** The brute's Strike; the hero answers with `pick`. */
export function strike(party:readonly Combatant[],pick:string|undefined,rolls:readonly number[]=[.7],o:{foe?:Partial<Combatant>;now?:number;round?:number}={}):Run{
 const g=geo(brute.id,o.now,o.round),random=dice(rolls),offered:string[]=[];
 let run=dispatchCombatAction(initialCombatantSnapshot([...party,{...brute,...o.foe}]),strikeRequest('s',brute.id,party[0].id,'maul'),0,g,random);
 while(run.snapshot.pending){
  const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices.find(c=>pick&&c.label.startsWith(pick));
  offered.push(...prompt.choices.map(c=>c.label));
  run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,choice?.id??null),run.snapshot.revision,g,random) as typeof run;
 }
 assert.ok(run.snapshot.revision>0,JSON.stringify((run.route as {result?:{issues?:unknown}}).result?.issues??run.route).slice(0,500));
 return wrap(offered,run.snapshot.state);
}
/** One of the brute's two bursts, from 25 feet away. `die` is every roll, as a fraction. */
export function blast(which:0|1,party:readonly Combatant[],pick:string|undefined,die:readonly number[],now=1000,round=1):Run{
 const g=geo(brute.id,now,round).strike,foe={...brute,x:8},snapshot=initialCombatantSnapshot([...party,foe]),offered:string[]=[],random=dice(die);
 const id=authoredMonsterSaveId('brute',which),request=[...publishedMonsterSaveCandidates(snapshot,foe.id,id,g)].find(r=>r.actionId===id)!;
 let run=routePublishedMonsterSave(snapshot,request,g,random);
 for(;;){
  if(run.kind!=='native')throw Error(run.reason);
  const at=run.result.snapshot;
  if(!at.pending)return wrap(offered,at.state);
  const prompt=pendingCombatPrompt(at)!,choice=prompt.choices.find(c=>pick&&c.label.startsWith(pick));
  offered.push(...prompt.choices.map(c=>c.label));
  run=routePublishedMonsterSave(at,request,g,random,combatPromptDecision(prompt,choice?.id??null));
 }
}
export const offers=(r:Run,name:string)=>r.offered.some(l=>l.startsWith(name));
export const lost=(r:Run)=>200-r.pc.currentHp;
export const CRIT=[d20(20),.5];

// Wounds that sicken or befuddle whoever made them.
{
 const nymph=hero('Nymph','Dryad Nymph',['Sickening Pollen']);
 assert.ok(offers(strike([nymph],undefined,CRIT),'Sickening Pollen'));
 assert.ok(!offers(strike([nymph],undefined,[d20(5),.5],{foe:{weapons:[{...maul,attackBonus:17}]}}),'Sickening Pollen'),'critical hits only');
 const sick=(r:Run)=>r.foe.conditions.filter(c=>c.name==='Sickened').map(c=>[c.value,c.spellDC]);
 const failures=[1,2,3,8,19].map(n=>sick(strike([nymph],'Sickening Pollen',[d20(20),d20(n)])));
 assert.ok(failures.some(f=>JSON.stringify(f)==='[[2,22]]')&&failures.some(f=>JSON.stringify(f)==='[[1,22]]')&&failures.some(f=>!f.length),JSON.stringify(failures));
 const flesh=hero('Fleshwarp','Mutated Fleshwarp',['Gaping Flesh']),torn=strike([flesh],'Gaping Flesh',[d20(20),d20(2)]);
 assert.equal(sick(torn).length,1);
 const retch=(foe:Combatant)=>canNativeEnemyRetch({...foe,actionsRemaining:3},geo().strike,[torn.pc,{...foe,actionsRemaining:3}]);
 assert.deepEqual([retch(torn.foe),retch({...torn.foe,x:6})],[false,true],'no recovery while it stays beside you');
 assert.ok(!offers(strike([{...torn.pc,reactionAvailable:true}],undefined,CRIT),'Gaping'),'once a day');
 const doll=hero('Poppet','Toy Poppet',['Histrionic Injury']),shaken=strike([doll],'Histrionic Injury',[d20(20),d20(2)]);
 assert.deepEqual(shaken.foe.conditions.map(c=>[c.name,c.expiresOnId,c.expiresAt]),[['Stupefied','comb-pc-a','start']]);
 assert.deepEqual([1006,4600].map((now,i)=>offers(strike([{...shaken.pc,reactionAvailable:true}],undefined,CRIT,{now,round:i*600+2}),'Histrionic')),[false,true],'once an hour');
}
// Answers to damage of any source: a spell or a Strike.
{
 const fey=hero('Human','Fadrim',['Fey Flicker']),near=strike([fey],'Fey Flicker'),far=blast(0,[fey],'Fey Flicker',[.5]);
 for(const r of [near,far])assert.deepEqual(r.foe.conditions.map(c=>[c.name,c.durationRounds,c.expiresAt,c.interactRecovery]),[['Dazzled',2,'end','self']],r.offered.join());
 assert.equal(lost(near),lost(strike([fey],undefined)),'the damage stands');
 const flame=hero('Human','Naari',['Heat Wave']),smoke=blast(0,[flame],'Heat Wave',[.5]);
 assert.deepEqual(smoke.pc.conditions.map(c=>[c.name,c.expiresOnId,c.expiresAt]),[['Concealed','comb-pc-a','start']]);
 assert.ok(!offers(strike([flame],undefined),'Heat Wave')&&!offers(blast(1,[flame],undefined,[.5]),'Heat Wave'),'fire only');
 const suli=hero('Human','Suli',['Elemental Bulwark']),tree=hero('Yaksha','Weeping Yaksha',['Withstand the Storm'],{level:9});
 for(const [who,name,less] of [[suli,'Elemental Bulwark',5],[tree,'Withstand the Storm',9]] as const){
  const plain=blast(0,[who],undefined,[.5]),held=blast(0,[who],name,[.5]);
  assert.ok(offers(plain,name),plain.offered.join());
  assert.equal(lost(plain)-lost(held),less,name);
  assert.equal(held.pc.reactionAvailable,false);
  assert.ok(!offers(strike([who],undefined),name),'not against a maul');
 }
 const mixed={weapons:[{...maul,damageComponents:[{type:'bludgeoning',formula:'2d6+6'},{type:'fire',formula:'2'}]} as unknown as WeaponAttack]};
 assert.equal(lost(strike([suli],undefined,[.7],{foe:mixed}))-lost(strike([suli],'Elemental Bulwark',[.7],{foe:mixed})),4,'only the fire of a critical hit is resisted');
}
// Before the save is rolled.
{
 const android=hero('Android','Warrior Android',['Nanite Surge','Protective Subroutine']),low=[d20(9),.5];
 const plain=blast(0,[android],undefined,low),helped=blast(0,[android],'Protective Subroutine',low);
 assert.ok(offers(plain,'Protective Subroutine'),plain.offered.join());
 assert.ok(lost(helped)<=lost(plain));
 assert.ok(helped.pc.conditions.some(c=>c.name==='Nanite Glow')&&!helped.pc.reactionAvailable);
 // 10 + 8 fails against 30; +2 on an 18 succeeds.
 assert.deepEqual([blast(0,[android],undefined,[d20(18),.5]),blast(0,[android],'Protective Subroutine',[d20(18),.5])].map(lost).map((n,_,a)=>n===a[0]),[true,false]);
 assert.ok(!offers(blast(0,[{...helped.pc,reactionAvailable:true}],undefined,low,1006,2),'Protective'),'it spends Nanite Surge for the hour');
 const twin=hero('Human','Reflection',['Mistaken Identity']),saved=blast(1,[twin],'Mistaken Identity',[d20(2),d20(20),.5]),alone=blast(1,[twin],undefined,[d20(2),d20(20),.5]);
 assert.ok(lost(saved)<lost(alone),'the higher of two rolls counts');
 assert.deepEqual(saved.pc.conditions.map(c=>[c.name,c.value]),[['Frightened',1]]);
 assert.ok(!offers(blast(0,[twin],undefined,low),'Mistaken'),'mental effects only');
 const star=hero('Lizardfolk','Makari Lizardfolk',['Guided by the Stars'],{heroPoints:1}),guided=blast(0,[star],'Guided by the Stars',[d20(2),d20(20),.5]);
 assert.equal(lost(guided),lost(saved));
 assert.deepEqual([guided.pc.reactionAvailable,guided.pc.heroPoints,offers(guided,'Spend Hero Point')],[true,1,false],'free, and no second fortune effect');
 assert.ok(!offers(blast(0,[guided.pc],undefined,low),'Guided'),'once a day');
}
// Rerolls of a failed save, one's own or an ally's.
{
 const again=(feats:string[])=>offers(blast(0,[hero('Samsaran','Rejuvenated Samsaran',feats)],undefined,[d20(3),.5]),'All This Will Happen Again');
 assert.deepEqual([again(['All This Will Happen Again']),again(['All This Will Happen Again','And Will Do So Once More'])],[false,true],'any failed save, not only Will against emotion');
 const friend=(ancestry:string,heritage:string,feats:string[],patch:Partial<Combatant>={})=>hero(ancestry,heritage,feats,{id:'comb-pc-b',sourceCharacterId:'b',name:'Bea',x:3,y:4,...patch});
 const reroll=(helper:Combatant,name:string,n:number)=>blast(0,[hero('Human','Skilled Human',[]),helper],name,[d20(n),d20(20),d20(20),.5]);
 const seer=friend('Nymph','Asterid Nymph',['Astral Insight']);
 const missed=reroll(seer,'nothing',2),lifted=reroll(seer,'Astral Insight',2);
 assert.ok(offers(missed,'Astral Insight'),missed.offered.join());
 assert.ok(lost(lifted)<lost(missed));
 assert.deepEqual([of(lifted.state,'comb-pc-b').reactionAvailable,of(lifted.state,'comb-pc-b').daily?.classFeatureDailyUses?.length],[false,1]);
 assert.ok(!offers(reroll(seer,'nothing',11),'Astral'),'critical failures only');
 const lucky=friend('Halfling','Hillock Halfling',['Halfling Luck','Shared Luck (Halfling)'],{reactionAvailable:false}),shared=reroll(lucky,'Shared Luck',11);
 assert.ok(offers(shared,'Shared Luck'),shared.offered.join());
 assert.deepEqual(of(shared.state,'comb-pc-b').daily?.ancestryUses,['Halfling Luck']);
 assert.ok(!offers(reroll({...lucky,daily:{ancestryUses:['Halfling Luck']} as Combatant['daily']},'nothing',11),'Shared'),'one Halfling Luck a day');
}
// Answers to what just happened.
{
 const act=(state:readonly Combatant[],request:ActionRequest,n:number,turn='comb-pc-a',now=1000,round=1)=>{
  const run=dispatchCombatAction(initialCombatantSnapshot([...state]),request,0,geo(turn,now,round),dice([d20(n),.5]));
  assert.ok(run.snapshot.revision>0&&!run.snapshot.pending,JSON.stringify((run.route as {result?:{issues?:unknown}}).result?.issues??run.route).slice(0,400));
  return run.snapshot.state;
 };
 const open=(s:readonly Combatant[],now=1000,round=1)=>openConditionResponses(s,{encounterId:'field',round,nowSeconds:now});
 const answer=(s:readonly Combatant[],mode:string)=>{const [o]=open(s);assert.ok(o,'something to answer');return act(s,l4ClassFeatRequest('a',o.actorId,o.actionId,[],{mode}),10);};
 const frog=hero('Tripkee','Windweb Tripkee',['Vomit Stomach']),ill=settleCombatConditionGrants([frog,brute],frog.id,[{name:'Sickened',value:3,spellDC:20}],{sourceId:brute.id,applicationId:'x'});
 assert.deepEqual(of(answer(ill,'use'),frog.id).conditions.map(c=>[c.name,c.value]),[['Sickened',1],['Off-Guard',undefined]]);
 assert.deepEqual(of(answer(ill,'skip'),frog.id).conditions.map(c=>[c.name,c.value]),[['Sickened',3]]);
 const old=hero('Samsaran','Rejuvenated Samsaran',['Thousand-Year Grudge']),glared=act([old,brute],{id:'d',actorId:old.id,actionId:'basic:demoralize',targetIds:[brute.id]},12);
 assert.deepEqual(of(answer(glared,'use'),brute.id).conditions.map(c=>[c.name,c.value,c.spellDC]),[['Sickened',1,22]]);
 assert.equal(open(settleCombatConditionGrants([old,brute],brute.id,[{name:'Frightened',value:1}],{sourceId:old.id,applicationId:'y'})).length,0,'Demoralize only');
 const ally=hero('Human','Skilled Human',[],{id:'comb-pc-b',sourceCharacterId:'b',name:'Bea',x:3,y:5}),party=hero('Tanuki','Steadfast Tanuki',['Hasty Celebration']);
 const hit=(n:number,others:readonly Combatant[])=>act([party,...others,{...brute,ac:n===20?12:25}],strikeRequest('h',party.id,brute.id,'own'),n);
 const cheer=answer(hit(20,[ally]),'use');
 assert.deepEqual(ancestryWeaponAttackModifiers(of(cheer,'comb-pc-b'),'own').map(m=>[m.type,m.value]),[['circumstance',2]]);
 assert.deepEqual([of(cheer,party.id),of(cheer,'comb-pc-b')].map(c=>c.conditions.map(k=>[k.name,k.durationRounds,k.expiresOnId])),[[['Off-Guard',2,party.id]],[['Hasty Celebration',2,party.id]]]);
 assert.equal(open(hit(20,[])).length,0,'nobody to cheer on');
 assert.equal(open(hit(12,[ally])).length,0,'a plain hit is no reason to celebrate');
}
// Level 5 ancestry feats across gnome, human, minotaur, elf, orc, and leshy.
{
 const runL4=(state:readonly Combatant[],actorId:string,actionId:string,mode?:string,tileMap=new Map<string,any>(),now=1000)=>{
  const g={encounter:field,tileMap,strike:{encounter:field,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actorId,nowSeconds:now,defensiveWindows:true,outcomeWindows:true}};
  const res=dispatchCombatAction(initialCombatantSnapshot([...state]),l4ClassFeatRequest('l5',actorId,actionId,[],mode?{mode}:undefined),0,g,dice([d20(18),.5]));
  return res;
 };
 const feat=(name:string)=>({...classifyImportedFeat(name,'Ancestry',lookupCompendiumFeat(name)!.l),slot:'Ancestry'});

 // Minotaur: Beast of Burden (+4 Bulk & rest in medium armor) + Alarming Disappearance
 {
  const minotaurPc={id:'pc-m',name:'Tau',ancestry:'Minotaur',heritage:'Stalker Minotaur',className:'Fighter',level:5,size:'Large',attributes:{str:4,dex:1,con:2,int:0,wis:1,cha:0},feats:[feat('Beast of Burden')],specials:[],skills:{},equipment:[],consumables:[],weapons:[],inventory:[{id:'arm-1',name:'Breastplate',category:'armor',carryState:'worn',quantity:1,bulk:2,bulkVerified:true}],persistentConditions:[]} as any;
  const plainPc={...minotaurPc,feats:[]};
  assert.equal(characterBulkProjection(minotaurPc).capacityBonus,4,'Beast of Burden adds +4 Bulk capacity');
  assert.equal(characterBulkProjection(minotaurPc).bulk.maxBulk-characterBulkProjection(plainPc).bulk.maxBulk,8,'Large +4 scales by size');
  assert.equal(nightlyArmorOption(minotaurPc)?.causesFatigue,false,'Beast of Burden rests normally in medium armor');
  assert.equal(nightlyArmorOption(plainPc)?.causesFatigue,true,'Without Beast of Burden, medium armor causes Fatigue');

  const hider=hero('Minotaur','Stalker Minotaur',['Alarming Disappearance'],{skills:{stealth:13},skillRanks:{stealth:4}});
  const scared=applyAlarmingDisappearance([hider,brute],hider,[brute.id],1000);
  assert.equal(of(scared,brute.id).conditions.find(c=>c.name==='Frightened')?.value,1,'Alarming Disappearance frightens newly hidden foes');
  const second=applyAlarmingDisappearance(scared,hider,[brute.id],1200);
  assert.equal(of(second,brute.id).conditions.filter(c=>c.name==='Frightened').length,1,'1-hour immunity prevents repeat');
 }

 // Leshy: Anchoring Roots (Anchor), Leshy Glide, Noble Bloom, Defensive Needles, Climate Adaptation DNI
 {
  const rootLeshy=hero('Leshy','Root Leshy',['Anchoring Roots']),leafBase=hero('Leshy','Leaf Leshy',['Anchoring Roots']);
  const anchored=runL4([rootLeshy,brute],rootLeshy.id,'actions:xpsD4DsYHKXCB4ac');
  assert.ok(anchored.snapshot.revision>0,'Anchor succeeds on solid ground');
  assert.equal(maneuverDefenseDC(of(anchored.snapshot.state,rootLeshy.id),'fortitude','shove')-maneuverDefenseDC(leafBase,'fortitude','shove'),4,'Root Leshy gets +4 total circ vs Shove');
  assert.equal(maneuverDefenseDC(of(anchored.snapshot.state,rootLeshy.id),'fortitude','shove')-maneuverDefenseDC(rootLeshy,'fortitude','shove'),2,'Root Leshy +4 circ stacks over +2 heritage circ for +2 net');
  const leafLeshy=hero('Leshy','Leaf Leshy',['Leshy Glide'],{zFt:15});
  const glided=runL4([leafLeshy,brute],leafLeshy.id,'feats:ShH7Wl7xfJL07DZC','6,3');
  assert.ok(glided.snapshot.revision>0,'Leshy Glide moves forward and 5 ft down');
  assert.deepEqual([of(glided.snapshot.state,leafLeshy.id).x,of(glided.snapshot.state,leafLeshy.id).zFt],[6,10]);
  assert.equal(runL4([hero('Leshy','Root Leshy',['Leshy Glide'],{zFt:15}),brute],leafLeshy.id,'feats:ShH7Wl7xfJL07DZC','6,3').snapshot.revision,0,'Leshy Glide rejects without Leaf Leshy or Cat Fall');

  const bloom=hero('Leshy','Chrysanthemum Leshy',['Noble Bloom']);
  const ally=hero('Human','Skilled Human',[],{id:'comb-pc-b',sourceCharacterId:'b',name:'Bea',currentHp:0,x:3,y:5});
  assert.ok(nobleBloomEligible(bloom,ally,10,false)&&!nobleBloomEligible(bloom,ally,35,false)&&!nobleBloomEligible(bloom,ally,10,true));
  const saved=applyNobleBloom([bloom,ally],bloom.id,ally.id,10);
  assert.equal(of(saved,ally.id).currentHp,1,'Noble Bloom keeps ally at 1 HP');
  assert.equal(of(saved,ally.id).conditions.find(c=>c.name==='Wounded')?.value,1,'Ally Wounded +1');
  assert.equal(of(saved,bloom.id).conditions.find(c=>c.name==='Wounded')?.value,1,'Leshy Wounded +1');
  assert.ok(!nobleBloomEligible(of(saved,bloom.id),of(saved,ally.id),10,false),'Noble Bloom is 1/day');

  assert.equal(defensiveNeedlesDamage(hero('Leshy','Cactus Leshy',['Defensive Needles'],{level:5})),2);
  assert.equal(defensiveNeedlesDamage(hero('Leshy','Pine Leshy',['Defensive Needles'],{level:13})),4);
  assert.equal(defensiveNeedlesDamage(hero('Leshy','Leaf Leshy',['Defensive Needles'],{level:5})),0);
  // Played: an adjacent unarmed hit is pricked; a weapon and a longer reach are not.
  const cactus=hero('Leshy','Cactus Leshy',['Defensive Needles'],{currentHp:200,maxHp:200}),fist=(o:Partial<WeaponAttack>={})=>({weapons:[{...maul,traits:['unarmed'],...o}]}) as Partial<Combatant>;
  const pricked=(foe:Partial<Combatant>,rolls=[.7],who=cactus)=>300-strike([who],undefined,rolls,{foe}).foe.currentHp;
  assert.deepEqual([pricked(fist()),pricked({}),pricked({...fist({reachFt:10}),x:5}),pricked(fist(),[.01],{...cactus,ac:90}),pricked(fist(),[.7],{...cactus,playerHeritage:'Leaf Leshy'})],[2,0,0,0,0]);
  assert.ok(isDniFeat('Climate Adaptation','feats:0u1SZ1c6gDo6l0hS'),'Climate Adaptation is recorded DNI');
 }

 // Elf: Ageless Patience, Elven Persistence, Martial Experience, Shame the Sin, Swamp/Forest Stealth, Ancestral Suspicion Sense Motive, Defiance Unto Death
 {
  const elf=hero('Elf','Woodland Elf',['Ageless Patience','Elven Persistence','Martial Experience','Shame the Sin','Swamp Stealth','Forest Stealth','Ancestral Suspicion','Defiance Unto Death'],{skills:{stealth:13},skillRanks:{stealth:4}});
  assert.equal(agelessPatienceModifiers(elf,true)[0]?.value,2,'Ageless Patience +2 circ');
  assert.equal(agelessPatienceDegree(elf,true,1,20,20,'failure'),'success','Ageless Patience prevents natural-1 downgrade');
  assert.ok(elvenPersistenceReady(elf,4,'failure')&&!elvenPersistenceReady(elf,0,'failure'));
  assert.equal(elvenPersistenceTotal(5,4),21,'Elven Persistence = 12 + level + rank');
  assert.ok(!elvenPersistenceReady(payElvenPersistence(elf),4,'failure'),'Elven Persistence is 1/day');

  const untrainedBlade={...maul,id:'untrained',name:'Falcata',weaponCategory:'advanced',attackBonus:4,potency:0} as unknown as WeaponAttack;
  assert.equal(borrowedMartialTraining(elf,untrainedBlade)[0]?.value,5,'Martial Experience adds level at L5');
  assert.equal(borrowedMartialTraining({...elf,level:11},untrainedBlade)[0]?.value,13,'Martial Experience grants trained (level+2) at L11');
  assert.equal(borrowedMartialTraining(elf,{...untrainedBlade,attackBonus:11}).length,0,'No double-count when already trained');

  const demon={...brute,traits:['fiend','demon']};
  assert.ok(shameTheSinEligible(elf,demon,true,1000)&&!shameTheSinEligible(elf,brute,true,1000));
  assert.deepEqual([shameTheSinDice(5),shameTheSinDice(13),shameTheSinDice(17)],[1,2,3]);
  const shamed=applyShameTheSin(elf,1000);
  assert.ok(!shameTheSinEligible(shamed.actor,demon,true,2000)&&shameTheSinEligible(shamed.actor,demon,true,4700),'Shame the Sin is 1/hour');

  assert.ok(runL4([elf,brute],elf.id,'feats:qz2gKNsHDMITpGPH').snapshot.revision>0,'Swamp Stealth succeeds with expert Stealth');
  assert.ok(runL4([elf,brute],elf.id,'feats:zgriBCYR4TmBoDqO').snapshot.revision>0,'Forest Stealth succeeds with expert Stealth');
  assert.equal(ancestrySocialModifiers({id:elf.id,ancestry:'Elf',heritage:'Woodland Elf',feats:elf.feats??[],level:5},'perception','sense-motive',undefined,{detectingInfluence:'enchantment'})[0]?.value,2,'Ancestral Suspicion Sense Motive +2');

  const confusedElf={...elf,conditions:[{name:'Confused' as const}]};
  assert.ok(defianceUntoDeathEligible(confusedElf));
  const defiant=resolveDefianceUntoDeath(confusedElf,15,20);
  assert.ok(defiant.succeeded&&defiant.actor.conditions.some(c=>c.name==='Paralyzed')&&!defiant.actor.conditions.some(c=>c.name==='Confused'));
 }

 // Orc: Spell Survivor, Victorious Vigor, Demonblood Frenzy, Mask of Power, Mask of Rejection
 {
  const orc=hero('Orc','Hold-Scarred Orc',['Orc Superstition','Spell Survivor','Victorious Vigor','Demonblood Frenzy','Orc Warmask','Mask of Power','Mask of Rejection']);
  assert.deepEqual([spellSurvivorResistance(5),spellSurvivorResistance(9),spellSurvivorResistance(13),spellSurvivorResistance(17)],[1,2,3,4]);
  const survived=applySpellSurvivor(orc,brute.id);
  assert.equal(survived.conditions.find(c=>c.name==='Spell Survivor')?.value,1,'Spell Survivor grants resistance 1 at L5');
  const lostTo=(target:Combatant,dealer:string)=>{const before=target.currentHp;return before-applyCombatDamage([target,brute,{...brute,id:'other'}],{targetId:target.id,rawDamage:10,damageType:'fire',isCrit:false,extra:{attackerId:dealer}},brute.id,()=>1).state.find(c=>c.id===target.id)!.currentHp;};
  assert.deepEqual([lostTo(orc,brute.id),lostTo(survived,brute.id),lostTo(survived,'other'),lostTo(applySpellSurvivor({...orc,level:9},brute.id),brute.id)],[10,9,10,8],'only against that caster');
  assert.deepEqual([undefined,'other',brute.id].map(turn=>applySpellSurvivor(orc,brute.id,turn).conditions.at(-1)!.durationRounds),[1,1,2],'to the end of the caster\'s next turn, not of this one');

  assert.ok(victoriousVigorEligible(orc,true)&&!victoriousVigorEligible(orc,false));
  const vigorous=applyVictoriousVigor(orc);
  assert.equal(vigorous.tempHp,2,'Victorious Vigor grants temp HP equal to Con mod');
  assert.equal(vigorous.reactionAvailable,false);

  const fiend={...brute,traits:['fiend']};
  assert.ok(demonbloodFrenzyEligible(orc,fiend,'Tusks',true,1000)&&!demonbloodFrenzyEligible(orc,brute,'Tusks',true,1000));
  const frenzied=applyDemonbloodFrenzy(orc,1000);
  assert.ok(frenzied.conditions.some(c=>c.name==='Quickened')&&!demonbloodFrenzyEligible({...frenzied,reactionAvailable:true},fiend,'Tusks',true,1020));

  assert.equal(maskOfPowerSpell(orc.feats??[],5,'occult','Fear')?.name,'Fear');
  assert.equal(maskOfPowerSpell(orc.feats??[],5,'occult','Fireball'),undefined,'Mask of Power restricts to Fear/Phantom Pain/Sure Strike');
  assert.ok(maskOfRejectionReady(orc,'occult',['occult','mental'],'failure',true)&&!maskOfRejectionReady(orc,'occult',['arcane'],'failure',true));
  const rej=payMaskOfRejection(orc);
  assert.equal(rej.modifier.value,2);
  assert.ok(!maskOfRejectionReady({...rej.actor,reactionAvailable:true},'occult',['occult'],'failure',true),'Mask of Rejection is 1/day');
 }

 // Human: Adaptive Adept, Ornate Tattoo
 {
  const humanFeats=[feat('Adapted Cantrip'),feat('Adaptive Adept'),feat('Arcane Tattoos'),feat('Ornate Tattoo')];
  assert.equal(adaptiveAdeptSpell(humanFeats,5,'divine','arcane',{spell:'Force Barrage'},true)?.tradition,'divine');
  assert.equal(adaptiveAdeptSpell(humanFeats,5,'divine','arcane',{spell:'Fireball'},true),undefined,'Adaptive Adept rejects 3rd-rank spells');
  assert.ok(ancestryFeatCantripOptions('Ornate Tattoo','Human','Skilled Human').some(o=>o.n==='Force Barrage'));
 }

 // Gnome: Briny Beverage, Eclectic Obsession, Intuitive Illusions
 {
  const waterMap=new Map<string,any>([['3,3',{x:3,y:3,terrain:'water',elevationFt:0}]]);
  const kiji=hero('Gnome','Kijimuna Gnome',['Briny Beverage','Gnome Obsession','Eclectic Obsession','Illusion Sense','Intuitive Illusions']);
  const briny=runL4([kiji,brute],kiji.id,'feats:leVsltEM29FfKSr0',undefined,waterMap);
  assert.ok(briny.snapshot.revision>0&&of(briny.snapshot.state,kiji.id).conditions.some(c=>c.name==='Briny Beverage'),'Briny Beverage grants wavesense near water');
  assert.equal(runL4([kiji,brute],kiji.id,'feats:leVsltEM29FfKSr0').snapshot.revision,0,'Briny Beverage rejects away from water');
  const obs=runL4([kiji,brute],kiji.id,'feats:0ihK3qYItmi8eVZs','Sailing Lore');
  assert.ok(obs.snapshot.revision>0&&of(obs.snapshot.state,kiji.id).conditions.some(c=>c.name==='Eclectic Obsession'));
  assert.ok(combatTemporaryLores(of(obs.snapshot.state,kiji.id)).some(l=>l.name==='Sailing Lore'&&l.profRank===2&&l.modifier===7),'the Lore is trained');
  assert.equal(runL4([kiji,brute],kiji.id,'feats:MwjnRpVn3br88Caj').snapshot.revision,0,'no illusion to Sustain');
  const figment={name:'Dazzled',sourceId:kiji.id,applicationId:'cast-1',sustainedSpell:'Figment',sustainSourceKind:'spell',durationRounds:1,expiresOnId:kiji.id,expiresAt:'end',sustainClock:{ownerId:kiji.id,remainingEnds:1,maximumStartsRemaining:10}} as never;
  const spell=sustainConditionChoices([kiji,{...brute,conditions:[figment]}],kiji.id);
  assert.equal(spell.length,1);
  {
   const kept=runL4([kiji,{...brute,conditions:[figment]}],kiji.id,'feats:MwjnRpVn3br88Caj',spell[0].key);
   assert.ok(kept.snapshot.revision>0,JSON.stringify(kept.route).slice(0,300));
   assert.equal(sustainConditionChoices(kept.snapshot.state,kiji.id).length,0,'already Sustained this turn');
  }
 }
}

// Gnome, goblin, kobold, halfling and human: what had no rule before.
{
 const act=(party:readonly Combatant[],actionId:string,o:{targets?:string[];mode?:string;rolls?:readonly number[];lights?:unknown[]}={})=>{
  const g=geo('comb-pc-a'),strikeGeo={...g.strike,lightSources:(o.lights??[]) as never[]};
  return dispatchCombatAction(initialCombatantSnapshot([...party]),l4ClassFeatRequest('five',party[0].id,actionId,o.targets??[],o.mode?{mode:o.mode}:undefined),0,{...g,strike:strikeGeo},dice(o.rolls??[.5]));
 };
 const after=(r:ReturnType<typeof act>)=>r.snapshot.state,done=(r:ReturnType<typeof act>)=>r.snapshot.revision>0;
 const condition=(c:Combatant,name:string)=>c.conditions.find(k=>k.name===name);
 const swing=(party:readonly Combatant[],weaponId='own',rolls:readonly number[]=[d20(4),.5])=>{
  const g=geo(party[0].id),random=dice(rolls);
  let run=dispatchCombatAction(initialCombatantSnapshot([...party]),strikeRequest('swing',party[0].id,brute.id,weaponId),0,g,random);
  while(run.snapshot.pending)run=resumeCombatAction(run.snapshot,combatPromptDecision(pendingCombatPrompt(run.snapshot)!,null),run.snapshot.revision,g,random) as typeof run;
  assert.ok(run.snapshot.revision>0,JSON.stringify(run.route).slice(0,400));
  return run.snapshot.state;
 };
 const persistent=(c:Combatant)=>c.conditions.filter(k=>k.name==='Persistent Damage').map(k=>[k.damageType,k.damageFormula]);

 // Jinx: only its heritage, once a day, clumsy by degree.
 const jinxed=hero('Halfling','Jinxed Halfling',[]),JINX='actions:hFRHPBj6wjAayNtW';
 const cursed=act([jinxed,brute],JINX,{targets:[brute.id],rolls:[d20(1)]});
 assert.equal(condition(of(after(cursed),brute.id),'Clumsy')?.value,2);
 assert.equal(of(after(cursed),jinxed.id).actionsRemaining,1);
 assert.ok(!done(act([{...of(after(cursed),jinxed.id),actionsRemaining:3},brute],JINX,{targets:[brute.id]})),'once a day');
 assert.ok(!done(act([hero('Halfling','Gutsy Halfling',[]),brute],JINX,{targets:[brute.id]})),'jinxed halflings only');
 assert.equal(condition(of(after(act([jinxed,brute],JINX,{targets:[brute.id],rolls:[d20(20)]})),brute.id),'Clumsy'),undefined);
 // Keen Eyes.
 assert.deepEqual([keenEyesTargetDC(jinxed,5),keenEyesTargetDC(jinxed,11),keenEyesTargetDC(hero('Human','Skilled Human',[]),5)],[3,9,5]);

 // Tail Toxin: the next Strike with that weapon, and only that one.
 const blade={...maul,id:'own',name:'Shortsword',damageType:'piercing',attackBonus:15} as WeaponAttack;
 const tail=hero('Kobold','Venomtail Kobold',[],{weapons:[blade]}),coated=of(after(act([tail,brute],'actions:ev8OHpBO3xq3Zt08',{mode:'own'})),tail.id);
 assert.equal(condition(coated,'Tail Toxin')?.value,5);
 const stung=swing([coated,brute]);
 assert.deepEqual([persistent(of(stung,brute.id)),persistent(of(swing([coated,brute],'own',[d20(19),.5]),brute.id))],[[['poison','5']],[['poison','10']]]);
 assert.equal(condition(of(stung,tail.id),'Tail Toxin'),undefined);
 const missed=swing([coated,brute],'own',[d20(1)]);
 assert.deepEqual([persistent(of(missed,brute.id)),condition(of(missed,tail.id),'Tail Toxin')],[[],undefined],'a miss wastes it');
 assert.ok(!done(act([hero('Kobold','Venomtail Kobold',[]),brute],'actions:ev8OHpBO3xq3Zt08',{mode:'own'})),'not on a bludgeoning weapon');

 // Chameleon Gnome.
 const gnome=hero('Gnome','Chameleon Gnome',[],{skills:{stealth:8} as never}),hues=of(after(act([gnome,brute],'heritages:XeXWsvcWU3Zaj5WC')),gnome.id);
 assert.equal(resolveCombatSkillCheck(hues,'stealth',[],'rolled-skill','hide').total-resolveCombatSkillCheck(gnome,'stealth',[],'rolled-skill','hide').total,2);

 // Tail Spin: one check, two foes, a success counts as a critical success.
 const second={...brute,id:'enemy-second',x:2,y:3} as Combatant;
 const spinner=hero('Goblin','Tailed Goblin',['Hard Tail','Tail Spin'],{skills:{athletics:14} as never,skillRanks:{athletics:4} as never});
 const spun=act([spinner,brute,second],'feats:rnEfO5eyRw7Fywzb',{targets:[brute.id],mode:second.id,rolls:[d20(10),.5]}),down=after(spun);
 for(const id of [brute.id,second.id])assert.ok(condition(of(down,id),'Prone')&&of(down,id).currentHp<300,id);
 assert.deepEqual([of(down,spinner.id).attacksThisTurn,of(down,spinner.id).actionsRemaining],[1,1]);

 // Torch Goblin: needs a flame, then burns whoever it hits or whoever lays hands on it.
 const torch=[{id:'t',x:3,y:3,brightRadiusFt:20,dimRadiusFt:40,label:'Torch',attachedToCombatantId:'comb-pc-a'}],TORCH='feats:U5FcfRvveTKtgebq';
 const cold=hero('Goblin','Charhide Goblin',['Torch Goblin']);
 assert.ok(!done(act([cold,brute],TORCH)),'nothing to light it with');
 const lit=of(after(act([cold,brute],TORCH,{lights:torch})),cold.id);
 assert.deepEqual(persistent(lit),[['fire','1d6']]);
 const hp=(s:readonly Combatant[])=>of(s,brute.id).currentHp;
 assert.equal(hp(swing([cold,brute]))-hp(swing([lit,brute])),2,'1 fire damage for each of two weapon dice');
 const grab=(goblin:Combatant)=>{
  const wrestler={...brute,skills:{athletics:30},skillRanks:{athletics:4},freeHands:1,weapons:[]} as unknown as Combatant;
  const run=dispatchCombatAction(initialCombatantSnapshot([goblin,wrestler]),{id:'grab',actorId:brute.id,actionId:'basic:grapple',targetIds:[goblin.id]},0,geo(),dice([d20(12),.5]));
  assert.ok(run.snapshot.revision>0,JSON.stringify(run.route).slice(0,300));
  return run.snapshot.state;
 };
 assert.ok(hp(grab(lit))<300&&hp(grab(cold))===300,'whoever grabs it burns');

 // Vibrant Display: one roll against every adjacent foe. Fisheye: an hour of Breath Control.
 const bright=hero('Gnome','Umbral Gnome',['Vibrant Display','Fisheye'],{skills:{deception:20} as never,skillRanks:{deception:4} as never});
 const flash=act([bright,brute,second],'feats:txgCXcNMDe9kO7N8',{rolls:[d20(15)]});
 assert.ok(done(flash),JSON.stringify(flash.route).slice(0,300));
 for(const id of [brute.id,second.id])assert.ok(of(after(flash),bright.id).sourceScopedEffects!.some(e=>e.targetId===id&&e.sourceId==='native:basic-feint'),id);
 const seaside=act([bright,brute],'feats:6k2wqSQrwThpW7mq');
 assert.ok(condition(of(after(seaside),bright.id),'Fisheye'));
 assert.ok(!done(act([of(after(seaside),bright.id),brute],'feats:6k2wqSQrwThpW7mq')),'once a day');
 // Distracting Shadows: a bigger creature between is cover enough to Hide.
 const far={...brute,x:9,y:3} as Combatant,friendly={...brute,id:'comb-pc-c',side:'pc',x:6,y:3,size:'Medium'} as Combatant;
 const shelter=(feats:string[])=>{const small=hero('Halfling','Gutsy Halfling',feats,{size:'Small'});return encounterHideShelter([small,friendly,far],small,geo().strike)(far).cover;};
 assert.deepEqual([shelter(['Distracting Shadows']),shelter([])],[2,1]);

 // Glorious Gamtu.
 const dokkaebi=hero('Goblin','Dokkaebi Goblin',['Glorious Gamtu']),hatted=of(after(act([dokkaebi,brute],'feats:rLP6gkn74KxjqUz6',{mode:dokkaebi.id})),dokkaebi.id);
 assert.ok(condition(hatted,'Gamtu Hat'));
 const gone=of(after(act([hatted,brute],'feats:rLP6gkn74KxjqUz6:hat-trick')),dokkaebi.id);
 assert.ok(condition(gone,'Invisible')&&!condition(gone,'Gamtu Hat'));
 assert.ok(!done(act([dokkaebi,brute],'feats:rLP6gkn74KxjqUz6:hat-trick')),'no hat, no trick');

 // Ankle Bite: offered when a foe takes hold; a critical hit lets go.
 const jaws={...maul,id:'ancestry-heritage-razortooth-jaws',name:'Jaws',damageType:'piercing',attackBonus:15,damageDice:1,traits:['finesse','unarmed']} as WeaponAttack;
 const biter=hero('Goblin','Razortooth Goblin',['Ankle Bite'],{weapons:[jaws],heldWeaponHands:{}});
 for(const name of ['Grabbed','Restrained'] as const){
  const held=settleCombatConditionGrants([biter,brute],biter.id,[{name,sourceId:brute.id,durationRounds:1,expiresOnId:brute.id,expiresAt:'end'}]);
  assert.deepEqual(openConditionResponses(held).map(r=>r.name),['Ankle Bite']);
  const bite=(n:number)=>{const g=geo(brute.id);return dispatchCombatAction(initialCombatantSnapshot([...held]),l4ClassFeatRequest('bite',biter.id,'feats:PncXj46fgSwTWRl6',[],{mode:'use'}),0,g,dice([d20(n),.5]));};
  const crit=bite(20),hit=bite(5);
  assert.ok(crit.snapshot.revision>0,JSON.stringify(crit.route).slice(0,400));
  assert.ok(!condition(of(crit.snapshot.state,biter.id),name)&&hp(crit.snapshot.state)<300);
  assert.ok(condition(of(hit.snapshot.state,biter.id),name),'an ordinary hit does not free it');
  assert.deepEqual([of(hit.snapshot.state,biter.id).reactionAvailable,of(hit.snapshot.state,biter.id).attacksThisTurn],[false,0]);
 }

 // Benefactor's Strike.
 const claws={...jaws,id:'claw',name:'Claw'} as WeaponAttack,breath={shape:'cone',damageType:'acid',save:'reflex',tradition:'arcane'} as const;
 const scaled=hero('Kobold','Dragonscaled Kobold',["Benefactor's Strike"],{weapons:[claws],versatileChoices:{koboldBreathBenefactor:breath}});
 assert.deepEqual([persistent(of(swing([scaled,brute],'claw',[d20(20),.5]),brute.id)),persistent(of(swing([scaled,brute],'claw',[d20(4),.5]),brute.id))],[[['acid','1']],[]]);

 // Duck!: the area of a Huge creature, not of a smaller one.
 const ducker=hero('Kobold','Dragonscaled Kobold',['Duck!'],{saves:{fortitude:10,reflex:22,will:10}});
 const degree=(size:'Huge'|'Large',n:number,areaOriginSize=true)=>resolveRolledEffectSave(ducker,'reflex',n,30,['fire'],[],[],areaOriginSize?{areaOriginSize:size}:{}).degree;
 assert.deepEqual([degree('Huge',10),degree('Large',10),degree('Huge',10,false),degree('Huge',7)],['criticalSuccess','success','success','failure']);
 const clumsy={...ducker,saves:{fortitude:10,reflex:5,will:10}};
 assert.equal(resolveRolledEffectSave(clumsy,'reflex',3,30,['fire'],[],[],{areaOriginSize:'Huge'}).degree,'failure');

 // Ally's Shelter: the ally's save modifier in place of your own.
 const follower=hero('Kobold','Dragonscaled Kobold',["Ally's Shelter"],{saves:{fortitude:0,reflex:0,will:0}}),guard=hero('Human','Skilled Human',[],{id:'comb-pc-b',sourceCharacterId:'b',name:'Bo',x:3,y:2,saves:{fortitude:30,reflex:30,will:30}} as never);
 const alone=blast(0,[follower],"Ally's Shelter",[.5]),sheltered=blast(0,[follower,{...guard,defeated:false}],"Ally's Shelter",[.5]);
 assert.ok(!offers(alone,"Ally's Shelter")&&offers(sheltered,"Ally's Shelter"));
 assert.ok(lost(sheltered)<lost(alone));

 // A Step when someone else's move ends beside you.
 const walk=(party:readonly Combatant[],mover:Combatant,to:{x:number;y:number},pick:string)=>{
  const g=geo(mover.id),state=[...party,mover];let run=dispatchCombatAction(initialCombatantSnapshot(state),moveRequest('walk',mover.id,'stride',to.x,to.y),0,g,dice([.5]));
  const seen:string[]=[];
  while(run.snapshot.pending){
   const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices.find(c=>c.label.startsWith(pick));seen.push(...prompt.choices.map(c=>c.label));
   run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,choice?.id??null),run.snapshot.revision,g,dice([.5])) as typeof run;
  }
  assert.ok(run.snapshot.revision>0,JSON.stringify(run.route).slice(0,400));
  return {seen,state:run.snapshot.state};
 };
 const lively=hero('Halfling','Gutsy Halfling',['Step Lively'],{weapons:[]}),giant={...brute,size:'Large',x:8,y:3} as Combatant;
 const dodged=walk([lively],giant,{x:4,y:3},'Step Lively');
 assert.ok(dodged.seen.some(l=>l.startsWith('Step Lively')),dodged.seen.join());
 const stepped=of(dodged.state,lively.id);
 assert.ok((stepped.x!==3||stepped.y!==3)&&!stepped.reactionAvailable);
 assert.ok(!walk([lively],{...giant,size:'Medium'} as Combatant,{x:4,y:3},'Step Lively').seen.length,'large creatures only');
 const scuttler=hero('Goblin','Snow Goblin',['Goblin Scuttle'],{weapons:[]}),friend={...guard,x:8,y:3,weapons:[]} as Combatant;
 const scuttled=walk([scuttler,{...brute,x:11,y:11}],friend,{x:4,y:3},'Goblin Scuttle');
 assert.ok(scuttled.seen.some(l=>l.startsWith('Goblin Scuttle'))&&!of(scuttled.state,scuttler.id).reactionAvailable,scuttled.seen.join());

 // Tip the Scales: a Step, Shove or Trip right after a successful Escape.
 {
  const small=hero('Kobold','Dragonscaled Kobold',['Tip the Scales'],{size:'Medium',weapons:[],heldWeaponHands:{},freeHands:2,skills:{athletics:25},skillRanks:{athletics:4}} as never),g=geo(small.id);
  const held=settleCombatConditionGrants([small,brute],small.id,[{name:'Grabbed',sourceId:brute.id,combatGrabHold:true}]),grip=of(held,small.id).conditions.find(c=>c.name==='Grabbed')!;
  const escape=(degree:'success'|'failure')=>settleEscapeState([...held],small.id,grip,degree,{encounter:field,tileMap:new Map()},{skill:'athletics',creatureId:brute.id});
  const free=escape('success');
  assert.deepEqual([openConditionResponses(free).map(r=>r.name),openConditionResponses(escape('failure'))],[['Tip the Scales'],[]]);
  const TIP='feats:Dc5hLCC2qxCDWjX5',keys=l4ActionModes(free,small.id,TIP,undefined,g.strike).map(m=>m.key);
  assert.ok(keys.includes('shove')&&keys.includes('trip')&&keys.includes('2,3'),keys.join());
  const answer=(mode:string)=>{const run=dispatchCombatAction(initialCombatantSnapshot([...free]),l4ClassFeatRequest('tip',small.id,TIP,[],{mode}),0,g,dice([d20(12),.5]));assert.ok(run.snapshot.revision>0,mode+JSON.stringify(run.route).slice(0,400));return run.snapshot.state;};
  const tripped=answer('trip'),stepped=answer('2,3'),shoved=answer('shove'),kept=answer('skip');
  assert.ok(of(tripped,brute.id).conditions.some(c=>c.name==='Prone'));
  assert.ok(of(shoved,brute.id).x>brute.x);
  assert.equal(of(stepped,small.id).x,2);
  assert.deepEqual([tripped,shoved,stepped,kept].map(st=>[of(st,small.id).reactionAvailable,of(st,small.id).actionsRemaining,openConditionResponses(st).length]),[[false,3,0],[false,3,0],[false,3,0],[true,3,0]]);
  const own=settleEscapeState([...held],small.id,grip,'success',{encounter:field,tileMap:new Map()},{skill:'athletics'});
  assert.ok(!l4ActionModes(own,small.id,TIP,undefined,g.strike).some(m=>m.key==='trip'),'a trap or a spell cannot be tripped');
 }
 // Witch Warden: spells of witches and hags as well as curses, and never two bonuses.
 {
  const wary=hero('Human','Skilled Human',['Witch Warden']),plain=hero('Human','Skilled Human',[]),spell={rank:1,traits:['mental']} as never;
  const save=(target:Combatant,caster:object,natural:number,traits=['mental'])=>resolveSpellSave({level:5,id:'hag',side:'enemy',...caster} as never,target,{...(spell as object),traits} as never,'will',natural,25);
  const hag={traits:['hag','humanoid']},witch={name:'Winter Witch',traits:['human']},cleric={name:'Cultist',traits:['human']};
  assert.deepEqual([save(wary,hag,14),save(wary,witch,14),save(wary,cleric,14),save(plain,hag,14)].map(r=>r.degree),['criticalSuccess','criticalSuccess','failure','failure']);
  assert.equal(save(wary,cleric,15).degree,'success');
  assert.equal(save(wary,hag,10,['curse']).rollTotal,21);
 }
 // Tailed Goblin: a Trip without a free hand.
 {
  const busy=(heritage:string)=>hero('Goblin',heritage,[],{size:'Small',skills:{athletics:12},skillRanks:{athletics:4},freeHands:0,heldWeaponHands:{own:2},weapons:[{...maul,id:'own',name:'Maul',hands:2}]} as never);
  const can=(a:Combatant,kind:'trip'|'shove')=>ordinaryAthleticsAvailable([a,brute],a.id,brute.id,kind,false,geo(a.id).strike);
  assert.deepEqual([can(busy('Tailed Goblin'),'trip'),can(busy('Tailed Goblin'),'shove'),can(busy('Snow Goblin'),'trip')],[true,false,false]);
 }

 // Torch Goblin: a creature's own Grab, Knockdown and Push burn it, a failed one or a goblin that is not burning does not.
 {
  const fire={name:'Persistent Damage',damageFormula:'1d6',damageType:'fire',sourceId:'comb-pc-a'} as never;
  const contact=(beast:string,request:(id:string,a:string,t:string)=>ActionRequest,roll:number,burning=true)=>{
   const encounter=defenseEncounter(beast),a={...defenseActor(beast),x:3,y:0,zFt:0,actionsRemaining:3,currentHp:200,maxHp:200,resistances:[],weaknesses:[],immunities:[]} as Combatant,w=a.weapons.find(v=>v.attackEffects?.length)??a.weapons[0];
   const torch=hero('Goblin','Charhide Goblin',['Torch Goblin'],{x:4+(a.size==='Large'?1:0),y:0,size:'Small',ac:10,reactionAvailable:false,conditions:burning?[fire]:[]} as never);
   const g={encounter,tileMap:new Map(),strike:{...geo(a.id).strike,encounter,defensiveWindows:false,outcomeWindows:false}};
   const hit=dispatchCombatAction(initialCombatantSnapshot([a,torch]),strikeRequest('bite',a.id,torch.id,w.id),0,g,dice([.8,.5]));
   assert.ok(hit.snapshot.revision>0&&!hit.snapshot.pending,beast+JSON.stringify(hit.route).slice(0,400));
   const done=dispatchCombatAction(hit.snapshot,request('hold',a.id,torch.id),hit.snapshot.revision,g,dice([roll,.5]));
   assert.ok(done.snapshot.revision>hit.snapshot.revision,beast+JSON.stringify(done.route).slice(0,400));
   return of(hit.snapshot.state,a.id).currentHp-of(done.snapshot.state,a.id).currentHp;
  };
  const push=(id:string,a:string,t:string)=>radialFollowupRequest(id,a,t,'away'),pull=(id:string,a:string,t:string)=>radialFollowupRequest(id,a,t,'toward');
  for(const [beast,request] of [['Crocodile',monsterGrabRequest],['Wolf',wolfKnockdownRequest],['Living Waterfall',push]] as const)
   assert.deepEqual([contact(beast,request,.93),contact(beast,request,.01),contact(beast,request,.93,false)],[4,0,0],beast);
  assert.equal(contact('Living Waterfall',pull,.93),0,'a Pull is not a Shove');
 }
 // Unexpected Shift: +2 to the saves of the Strike it answered, and none to what the same foe does next.
 {
  const encounter=defenseEncounter('Envyspawn'),spawn={...defenseActor('Envyspawn'),x:4,y:3,zFt:0,actionsRemaining:3} as Combatant,jaws=spawn.weapons.find(w=>w.name==='Jaws')!;
  const gnome=hero('Gnome','Umbral Gnome',['Unexpected Shift'],{ac:10,currentHp:200,maxHp:200} as never),g={...geo(spawn.id),encounter,strike:{...geo(spawn.id).strike,encounter}};
  const bitten=(flat:number)=>{
   let run=dispatchCombatAction(initialCombatantSnapshot([gnome,spawn]),strikeRequest('bite',spawn.id,gnome.id,jaws.id),0,g,dice([.7,.5]));
   while(run.snapshot.pending){const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices.find(c=>c.label.startsWith('Unexpected Shift'));run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,choice?.id??null),run.snapshot.revision,g,dice([flat,.4])) as typeof run;}
   const total=Number(/"total":(\d+)/.exec(JSON.stringify(run.route).split(':save-rider:').find(p=>p.includes('"dc":'))??'')?.[1]);
   return {total,state:run.snapshot.state};
  };
  const shifted=bitten(.99),missed=bitten(.3),after=(st:readonly Combatant[],patch:Partial<Combatant>={})=>ancestryRecallSaveModifiers(of(st,gnome.id),{...of(st,spawn.id),...patch}).map(m=>m.value);
  assert.ok(missed.total>0,'the rider asks for a save');
  assert.equal(shifted.total-missed.total,2);
  assert.deepEqual([after(shifted.state),after(shifted.state,{actionsRemaining:1}),after(missed.state)],[[2],[],[]]);
 }
 // Cavernstalker Kobold: natural stone at half Speed on a success, full on a critical success.
 {
  const climber=(heritage:string,patch:Partial<Combatant>={})=>hero('Kobold',heritage,[],{speedFt:40,weapons:[],skills:{athletics:10},skillRanks:{athletics:2},...patch} as never),stalker=climber('Cavernstalker Kobold');
  const cliff=(naturalStone:boolean)=>new Map<string,GridTile>(Array.from({length:12*8},(_,i)=>({x:4+i%8,y:Math.floor(i/8),terrain:'open' as const,elevationFt:10,...(naturalStone?{naturalStone:true as const}:{})})).map(t=>[t.x+','+t.y,t]));
  const farthest=(a:Combatant,stone:boolean)=>Math.max(...[...computeReachableCells(a,field,cliff(stone),[a],'climb').keys()].map(k=>Number(k.split(',')[0])));
  const foot=farthest(stalker,false);
  assert.deepEqual([farthest(stalker,true),farthest(climber('Dragonscaled Kobold'),true)],[11,foot]);
  const climb=(a:Combatant,n:number)=>{const tileMap=cliff(true),g={...geo(a.id),tileMap,strike:{...geo(a.id).strike,tileMap},movementConsequences:{encounterLevel:4,hazardsDisabled:true,turnOwnerId:a.id}},run=dispatchCombatAction(initialCombatantSnapshot([a]),moveRequest('climb',a.id,'climb',11,3),0,g,dice([d20(n)]));assert.ok(run.snapshot.revision>0,JSON.stringify((run.route as {result?:{issues?:unknown}}).result?.issues));return of(run.snapshot.state,a.id).x;};
  assert.deepEqual([climb(stalker,20),climb(stalker,8)],[11,7],'40 feet, then 20');
 }
 for(const [name,id] of [['Junk Tinker','feats:YMKtEoNwHKA713Cx'],['Easily Dismissed','feats:ZRI1OXaaa4ZC6EK1'],['Phantom Resemblance','feats:4IXptGOASHZAptH8']])assert.ok(isDniFeat(name,id),name);
}
{
  // Nimble Roll: +2 to a Reflex save, for a reaction, every round.
  const rolling = { ...boardHero('Rogue', 8, { selectedFeats: ['Nimble Dodge', 'Nimble Roll'] }), id: 'comb-pc-a', x: 4, y: 3, currentHp: 200, maxHp: 200 }, burst = (who: Combatant, use = true) => blast(0, [who], use ? 'Nimble Roll' : undefined, [0.3]);
  const helped = burst(rolling), plain = burst(rolling, false);
  assert.ok(offers(plain, 'Nimble Roll'));
  assert.deepEqual([helped.pc.reactionAvailable, plain.pc.reactionAvailable], [false, true]);
  assert.ok(!offers(burst({ ...rolling, reactionAvailable: false }), 'Nimble Roll'));
  // Some modifier sits where only the +2 makes the save.
  assert.ok([...Array(20).keys()].some((reflex) => { const who = { ...rolling, saves: { ...rolling.saves, reflex } }; return lost(burst(who)) < lost(burst(who, false)); }));
}
console.log('Level 5 ancestry reactions, rerolls and answers passed');
