import assert from 'node:assert/strict';
import type {CombatEncounterData,Combatant,WeaponAttack} from '../src/types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {authoredMonsterSaveId,publishedMonsterSaveCandidates,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {applyNativeSaveResponses,resolveNativeSaveResponses,saveResponseData,type SaveResponseContext} from '../src/lib/rules/integration/nativeSaveResponses';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';

// The reactions of the campaign's cloaks, crown, goggles, mask, staff and shields.
const outcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
const burst=(name:string,saveType:'reflex'|'will',damageType:string,traits:string[])=>({name,actions:2,description:name,type:'aoe',areaShape:'burst',rangeFt:60,areaRadiusFt:20,saveType,dc:30,damageFormula:'6d6',damageType,traits,saveOutcomes:outcomes});
const maul:WeaponAttack={id:'maul',name:'Maul',attackBonus:30,damageDice:2,damageDie:6,damageBonus:6,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[]} as unknown as WeaponAttack;
const field={id:'field',title:'',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:3,y:3}],ambientLight:'bright',
 enemies:[{id:'brute',name:'Brute',level:4,role:'Brute',maxHp:300,ac:12,perception:8,speedFt:25,saves:{fortitude:8,reflex:4,will:4},traits:['humanoid'],abilities:[burst('Firebomb','reflex','fire',['fire','arcane']),burst('Nightmare','will','mental',['mental','visual','arcane'])],
  recallKnowledgeDC:15,recallKnowledgeSkills:['society'],weapons:[maul],tactics:'brute',spawnX:4,spawnY:3,spawnElevationFt:0,tokenColor:'#000'}]} as unknown as CombatEncounterData;
const brute={...initializeCombatants([],field,[]).find(c=>c.side==='enemy')!,x:4,y:3,actionsRemaining:3} as Combatant;
const geo=(turnOwnerId=brute.id,nowSeconds=1000,round=1)=>({encounter:field,tileMap:new Map(),strike:{encounter:field,tileMap:new Map(),lightSources:[],darknessZones:[],round,turnOwnerId,nowSeconds,defensiveWindows:true,outcomeWindows:true}});
const of=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id)!;
const hero=(ancestry:string,heritage:string,feats:readonly string[],patch:Partial<Combatant>={}):Combatant=>({id:'comb-pc-a',sourceCharacterId:'a',name:'Ada',side:'pc',className:'Fighter',level:5,playerAncestry:ancestry,playerHeritage:heritage,x:3,y:3,zFt:0,currentHp:200,maxHp:200,tempHp:0,ac:20,speedFt:25,speed:25,
 saves:{fortitude:10,reflex:10,will:10},classDC:22,perception:8,conditions:[],weapons:[{...maul,id:'own',name:'Club',attackBonus:15}],heldWeaponHands:{own:1},freeHands:1,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,defeated:false,heroPoints:0,vision:'normal',traits:['humanoid'],
 skills:{intimidation:12},skillRanks:{intimidation:4},playerAttributes:{str:4,dex:2,con:2,int:0,wis:1,cha:2},sourceScopedEffects:[],
 feats:[],...patch}) as unknown as Combatant;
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


const worn=(id:string)=>({carriedItems:[{id:'it',name:'it',hands:1 as const,drawAllowed:false,reactionSourceId:'equipment:'+id}]});
const party=(patch:Partial<Combatant>)=>[hero('Human','Versatile Human',[],patch)];
const HIT=[d20(12),.5,.5,.5,.5];
// Cloak of Devouring Thorns bites whoever hurt its wearer in melee from an adjacent square.
{
 const cloak=party(worn('jYQy2jFxbQL5y36L')),bite=(n:number)=>strike(cloak,'Bite Back',[d20(12),d20(n)]),hurt=(r:Run)=>300-r.foe.currentHp;
 assert.ok(offers(strike(cloak,undefined,HIT),'Bite Back'));
 assert.ok(!offers(strike(party({}),undefined,HIT),'Bite Back'),'only for its wearer');
 assert.ok(!offers(strike(cloak,undefined,HIT,{foe:{x:5,weapons:[{...maul,reachFt:10}]}}),'Bite Back'),'only an adjacent attacker');
 const worst=bite(1),failed=bite(19);
 assert.ok(hurt(worst)>=4&&worst.foe.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='bleed'),JSON.stringify([hurt(worst),worst.foe.conditions]));
 assert.ok(hurt(failed)>=2&&hurt(failed)<=12&&!failed.foe.conditions.some(c=>c.name==='Persistent Damage'));
 assert.equal(failed.pc.reactionAvailable,false);
 assert.ok(lost(failed)>0,'the blow still lands');
 assert.equal(hurt(strike(cloak,'Bite Back',[d20(12),d20(20)],{foe:{saves:{fortitude:8,reflex:30,will:4}}})),0,'a success avoids it');
}
// Beguiling Crown turns a hit, even a critical one, into a miss.
{
 const crown=party(worn('4BDf1LVyQyNyOwka'));
 for(const die of [12,20])assert.equal(lost(strike(crown,'Beguiling Crown',[d20(die),d20(10)])),0);
 assert.ok(lost(strike(crown,'Beguiling Crown',[d20(12),d20(10)],{foe:{saves:{fortitude:8,reflex:4,will:60}}}))>0,'a saved attacker hits');
 const again=strike(crown,'Beguiling Crown',[d20(12),d20(10)]);
 assert.ok(!offers(strike([{...again.pc,reactionAvailable:true}],undefined,HIT,{now:2000}),'Beguiling Crown'),'once per hour');
}
// Cindergrass Cloak smothers fire.
{
 const cloak=party(worn('99B5wzvBZ8jZ4Ie7')),plain=blast(0,cloak,undefined,[.5]),shed=blast(0,cloak,'Shed Cinders',[.5]);
 assert.equal(lost(plain)-lost(shed),Math.min(15,lost(plain)));
 assert.ok(!offers(blast(1,cloak,undefined,[.5]),'Shed Cinders'),'only fire');
}
// Mirror Goggles sicken the source of a visual effect; Crackling Arc strikes the source of magic that was dodged.
{
 const goggles=party(worn('KFWi1lxXJi46VDmz')),seen=blast(1,goggles,'Mirror Goggles',[d20(5)]);
 assert.ok(seen.foe.conditions.some(c=>c.name==='Sickened'),JSON.stringify(seen.offered));
 assert.ok(!offers(blast(0,goggles,undefined,[.5]),'Mirror Goggles'),'only a visual effect');
 const shield=(up:boolean)=>party({saves:{fortitude:10,reflex:30,will:10},shieldHeld:true,shield:{name:'Spellshock Shield',equipmentSourceId:'equipment:f13q3i96zu2AfjJ8',hardness:10,maxHp:92,currentHp:92,brokenThreshold:46} as Combatant['shield'],conditions:up?[{name:'Shield Raised'}]:[]});
 const arc=blast(0,shield(true),'Crackling Arc',[d20(10)]);
 assert.ok(arc.foe.currentHp<300,JSON.stringify(arc.offered));
 assert.ok(!offers(blast(0,shield(false),undefined,[d20(10)]),'Crackling Arc'),'the shield must be raised');
}
// Continuum Staff keeps the better of two saves; the mask and the mirrored shield may end the effect.
{
 const staff=party({carriedItems:[{id:'staff',name:'Continuum Staff',hands:1,drawAllowed:true,staffSourceId:'equipment:dlnAvDH2frZF23l8'}],heldItemHands:{staff:1}});
 assert.ok(offers(blast(1,staff,undefined,[d20(5)]),'Restitch Time'));
 assert.ok(!offers(blast(1,[{...staff[0],heldItemHands:{}}],undefined,[d20(5)]),'Restitch Time'),'the staff must be in hand');
 const save=(pc:Combatant,pick:string,rolls:number[],c:Partial<SaveResponseContext>)=>{
  const context:SaveResponseContext={save:'will',traits:['illusion','mental'],magical:true,spell:true,targeted:true,originId:brute.id,turnOwnerId:brute.id,nowSeconds:1000,...c},state=[pc,brute],asked:string[]=[];
  const yes=(id:string)=>{asked.push(id);return id.includes(pick);};
  const windows={chooseSaveBeforeRoll:(_t:Combatant,ids:readonly string[])=>ids.find(yes)??null,chooseSaveFortuneBeforeRoll:()=>false,chooseSaveAfterRoll:()=>null,chooseSaveReroll:(_r:Combatant,_t:Combatant,_c:unknown,id:string)=>yes(id)} as unknown as Parameters<typeof resolveNativeSaveResponses>[4];
  const result=resolveNativeSaveResponses(pc,context,(actor,natural,extra)=>({...resolveRolledEffectSave(actor,'will',natural,30,[],extra),natural,dc:30}),()=>rolls.shift()!,windows,true,state);
  return {result,asked,pc:applyNativeSaveResponses(state,pc.id,context,saveResponseData(result),true).find(a=>a.id===pc.id)!};
 };
 const better=save(staff[0],'dlnAvDH2frZF23l8',[5,20],{});
 assert.deepEqual([better.result.natural,better.pc.reactionAvailable],[20,false]);
 assert.equal(save(staff[0],'dlnAvDH2frZF23l8',[8,3],{}).result.natural,8,'the better result stands');
 const mask=party(worn('E5EtHYETRbRXg4uE'))[0],seen=save(mask,'E5EtHYETRbRXg4uE',[3,10],{});
 assert.deepEqual([seen.result.degree,seen.pc.reactionAvailable],['criticalSuccess',false]);
 assert.equal(save(mask,'E5EtHYETRbRXg4uE',[3],{traits:['mental']}).asked.length,0,'only illusions');
 const mirror=party({shieldHeld:true,shield:{name:'Reflecting Shield',equipmentSourceId:'equipment:La9qYc5NHsg423Jb',hardness:6,maxHp:24,currentHp:24,brokenThreshold:12} as Combatant['shield'],conditions:[{name:'Shield Raised'}]})[0];
 assert.equal(save(mirror,'La9qYc5NHsg423Jb',[10,2],{}).result.degree,'criticalSuccess');
 assert.equal(save(mirror,'La9qYc5NHsg423Jb',[2],{targeted:false}).asked.length,0,'only a spell that targets its bearer');
}
console.log('Item reactions: thorns, crown, cinders, goggles, arc, staff, mask and mirrored shield.');
