import assert from 'node:assert/strict';
import type {CombatEncounterData,Combatant,WeaponAttack} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {authoredMonsterSaveId,publishedMonsterSaveCandidates,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {settleCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {canNativeEnemyRetch} from '../src/lib/rules/integration/enemyRetch';
import {ancestryWeaponAttackModifiers} from '../src/lib/ancestryCombatPassives';
import type {ActionRequest} from '../src/lib/rules/core/contracts';

/** Level 5 ancestry feats that answer a Strike, a spell or a save, played through the encounter's own abilities. */
const outcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
const burst=(name:string,saveType:'reflex'|'will',damageType:string,traits:string[])=>({name,actions:2,description:name,type:'aoe',areaShape:'burst',rangeFt:60,areaRadiusFt:20,saveType,dc:30,damageFormula:'6d6',damageType,traits,saveOutcomes:outcomes});
const maul:WeaponAttack={id:'maul',name:'Maul',attackBonus:30,damageDice:2,damageDie:6,damageBonus:6,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[]} as unknown as WeaponAttack;
const field={id:'field',title:'',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:3,y:3}],ambientLight:'bright',
 enemies:[{id:'brute',name:'Brute',level:4,role:'Brute',maxHp:300,ac:12,perception:8,speedFt:25,saves:{fortitude:8,reflex:4,will:4},traits:['humanoid'],abilities:[burst('Firebomb','reflex','fire',['fire']),burst('Nightmare','will','mental',['mental'])],
  recallKnowledgeDC:15,recallKnowledgeSkills:['society'],weapons:[maul],tactics:'brute',spawnX:4,spawnY:3,spawnElevationFt:0,tokenColor:'#000'}]} as unknown as CombatEncounterData;
const brute={...initializeCombatants([],field,[]).find(c=>c.side==='enemy')!,x:4,y:3,actionsRemaining:3} as Combatant;
const geo=(turnOwnerId=brute.id,nowSeconds=1000,round=1)=>({encounter:field,tileMap:new Map(),strike:{encounter:field,tileMap:new Map(),lightSources:[],darknessZones:[],round,turnOwnerId,nowSeconds,defensiveWindows:true,outcomeWindows:true}});
const of=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id)!;
const hero=(ancestry:string,heritage:string,feats:readonly string[],patch:Partial<Combatant>={}):Combatant=>({id:'comb-pc-a',sourceCharacterId:'a',name:'Ada',side:'pc',className:'Fighter',level:5,playerAncestry:ancestry,playerHeritage:heritage,x:3,y:3,zFt:0,currentHp:200,maxHp:200,tempHp:0,ac:20,speedFt:25,speed:25,
 saves:{fortitude:10,reflex:10,will:10},classDC:22,perception:8,conditions:[],weapons:[{...maul,id:'own',name:'Club',attackBonus:15}],heldWeaponHands:{own:1},freeHands:1,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,defeated:false,heroPoints:0,vision:'normal',traits:['humanoid'],
 skills:{intimidation:12},skillRanks:{intimidation:4},playerAttributes:{str:4,dex:2,con:2,int:0,wis:1,cha:2},sourceScopedEffects:[],
 feats:feats.map(name=>({...classifyImportedFeat(name,'Ancestry',lookupCompendiumFeat(name)!.l),slot:'Ancestry'})),...patch}) as unknown as Combatant;
const dice=(v:readonly number[])=>{let i=0;return {next:()=>v[Math.min(i++,v.length-1)]};},d20=(n:number)=>(n-.5)/20;
type Run={offered:string[];state:readonly Combatant[];pc:Combatant;foe:Combatant};
const wrap=(offered:string[],state:readonly Combatant[]):Run=>({offered,state,pc:of(state,'comb-pc-a'),foe:of(state,brute.id)});
/** The brute's Strike; the hero answers with `pick`. */
function strike(party:readonly Combatant[],pick:string|undefined,rolls:readonly number[]=[.7],o:{foe?:Partial<Combatant>;now?:number;round?:number}={}):Run{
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
function blast(which:0|1,party:readonly Combatant[],pick:string|undefined,die:readonly number[],now=1000,round=1):Run{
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
const offers=(r:Run,name:string)=>r.offered.some(l=>l.startsWith(name));
const lost=(r:Run)=>200-r.pc.currentHp;
const CRIT=[d20(20),.5];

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
console.log('Level 5 ancestry reactions, rerolls and answers passed');
