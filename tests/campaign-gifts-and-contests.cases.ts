import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {SUNBOUGH_AP_MODULE} from '../src/data/campaigns/sunbough/module';
import {aspectUsesLeft,settleContest,taleBoard,tellTaleBeat} from '../src/lib/campaigns/conversationContest';
import {dueGifts,shareOutDrops} from '../src/lib/campaigns/sessionGifts';
import {adjustApEncounter} from '../src/lib/campaigns/apFramework/compiler';
import {isEncounterGuest,withoutGuests} from '../src/lib/campaigns/encounterGuests';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {chooseOffensiveSpell} from '../src/lib/rules/integration/autonomousSpells';
import {autonomousRequest} from '../src/lib/rules/integration/autonomousTurn';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {callCreature,dueCall} from '../src/lib/rules/integration/calledCreatures';
import {linkedCombatantCheckpoint} from '../src/lib/rules/integration/linkedCombatants';
import {restrictedSpellSessionAuthority} from '../src/lib/rules/integration/restrictedSpellSession';
import {settleEncounter} from '../src/lib/rules/integration/encounterSettlement';
import {encounterOutcome} from '../src/lib/rules/combat/encounterOutcome';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {nemesisBlocks,nemesisRoundPasses} from '../src/lib/rules/integration/oldNemesis';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import type {ConvLogEntry} from '../src/lib/campaigns/sessionProgress';
import type {Combatant,CombatScene,ConversationScene,DegreeOfSuccess,SessionGift} from '../src/types/pf2e';

const session=(n:number)=>SUNBOUGH_AP_MODULE.sessions!.find(s=>s.sessionNumber===n)!;
const speaker={...createCampaignState().roster[0],id:'a',name:'A'};
const due=(gifts:readonly SessionGift[],flags:string[],extra:Partial<Parameters<typeof dueGifts>[1]>={})=>
 dueGifts(gifts,{sessionId:'s',nodeId:'x',sessionFlags:flags,earlierFlags:[],lootFound:[],partyIds:['a','b'],...extra});

// every hero tells their own tale: two uses an approach, critical failures close it, and each hero can place
{
 const contest=(session(5).nodes['s5-tall-tails-contest'] as ConversationScene).contest!;
 const heroes=[speaker,{...speaker,id:'b',name:'B'}];
 const start=(pcId:string):ConvLogEntry=>({speaker:'',text:'',tale:{kind:'start',pcId,animalId:'hen',giftId:'lies'}});
 const end=(pcId:string):ConvLogEntry=>({speaker:'',text:'',tale:{kind:'end',pcId}});
 const beats=(pcId:string,...degrees:DegreeOfSuccess[]):ConvLogEntry[]=>degrees.map(degree=>({speaker:'',text:'',tale:{kind:'beat',pcId,aspectId:'lore',degree}}));
 const [low]=taleBoard([start('a'),...beats('a','criticalFailure','criticalSuccess','success','failure')]).tales;
 assert.equal(low.points,3);
 assert.equal(aspectUsesLeft(contest,low,'lore'),0);
 assert.equal(aspectUsesLeft(contest,{uses:{lore:1},barred:['lore']},'lore'),0);
 assert.equal(aspectUsesLeft(contest,{uses:{lore:1},barred:[]},'lore'),1);
 const log=[start('a')];
 for(let i=0;i<contest.aspectLimit;i++)log.push(...tellTaleBeat(contest,speaker,'crowd','performance',log,[],()=>19)!);
 assert.equal(tellTaleBeat(contest,speaker,'crowd','performance',log,[],()=>19),undefined);
 assert.equal(tellTaleBeat(contest,speaker,'animal','society',log,[],()=>10),undefined);
 assert.equal(tellTaleBeat(contest,heroes[1],'animal','nature',log,[],()=>10),undefined);
 assert.ok(!log.some(e=>/[{}]/.test(e.text)));
 const four:DegreeOfSuccess[]=['criticalSuccess','criticalSuccess','criticalSuccess','criticalSuccess'];
 const night=[start('a'),...beats('a',...four),end('a'),start('b'),...beats('b','criticalSuccess','criticalSuccess','criticalSuccess'),end('b')];
 const settled=settleContest(contest,night,heroes,()=>assert.fail('no tie to break'));
 assert.deepEqual(settled.flags,['s5_tall_tails_complete','s5_tall_tails_complete:place-1','s5_tall_tails_complete:place-3','s5_tall_tails_won']);
 assert.match(settled.text,/toward A\./);
 // Level with Grandmother Oka on 7: one Performance check decides it.
 const level=[start('a'),...beats('a','criticalSuccess','criticalSuccess','criticalSuccess','success'),end('a')];
 assert.equal(settleContest(contest,level,heroes,()=>20).won,true);
 assert.equal(settleContest(contest,level,heroes,()=>1).won,false);
 assert.match(settleContest(contest,level,heroes,()=>20).text,/A is level with Grandmother Oka/);
 assert.deepEqual(settleContest(contest,[start('a'),end('a')],heroes,()=>1).flags,['s5_tall_tails_complete','s5_tall_tails_complete:place-5']);
}

// a gift comes once, for this session’s deeds, with a full set for every hero
{
 const gifts=session(6).gifts!;
 const spear=due(gifts,['s6_uba_resolved_peacefully']);
 assert.deepEqual(spear.map(d=>d.loot.map(l=>l.name)),[['Fulminating Spear']]);
 assert.equal(due(gifts,['s6_uba_resolved_peacefully'],{lootFound:spear[0].loot}).length,0);
 assert.equal(due(gifts,['s6_uba_resolved_peacefully'],{earlierFlags:['s6_uba_resolved_peacefully']}).length,0);
 const [supplies]=due(gifts,[],{nodeId:'s6-swamp-safehouse-combat'});
 for(const id of ['a','b'])assert.deepEqual(supplies.loot.filter(l=>l.assignedToPcId===id&&!l.name.startsWith('Manacles')).map(l=>l.name),['Healing Potion (Moderate)','Healing Potion (Moderate)','Antiplague (Moderate)']);
 assert.deepEqual(shareOutDrops([{name:'20 gp',gpValue:20,description:''}],'p',['a']).coinGp,20);
}

// every gift can be earned, and names real equipment
{

 for(const s of SUNBOUGH_AP_MODULE.sessions!)for(const gift of s.gifts??[]){
  const source=JSON.stringify(s.nodes);
  if(gift.atNodeId)assert.ok(s.nodes[gift.atNodeId],gift.id);
  for(const flag of [gift.requiresFlag,...(gift.requiresAllFlags??[]),...(gift.requiresAnyFlag??[])])if(flag)assert.ok(source.includes(`"${flag.split(':')[0]}"`),`${gift.id} waits for ${flag}`);
  for(const item of gift.items)if(item.equipmentSourceId)assert.ok(lookupEquipment(item.equipmentSourceId),item.name);
 }
}

// friends who fight beside the party: they join the fight, act for themselves, and leave nothing behind
{
 const fight=(node:string,n:number)=>(session(n).nodes[node] as CombatScene).encounter;
 const state={...createCampaignState(),campaignDefinitionId:SUNBOUGH_AP_MODULE.id};
 const staged=(node:string,n:number,...flags:string[])=>adjustApEncounter(SUNBOUGH_AP_MODULE,state,fight(node,n),flags);
 const griffons=staged('s3-welcome-walk-combat',3),guests=griffons.guests!;
 assert.equal(guests.length,4);
 assert.ok(griffons.pcSpawns.length>=guests.length+4);
 assert.equal(isEncounterGuest(griffons,{sourceCharacterId:guests[0].id}),true);
 assert.equal(isEncounterGuest(griffons,{sourceCharacterId:'a'}),false);
 assert.deepEqual(withoutGuests({finalHp:{a:5,[guests[0].id]:3}} as never,guests.map(g=>g.id)),{finalHp:{a:5}});

 // A turn nobody steers: heal the badly hurt, then use what is left on the foes.
 const field=initializeEncounterWithExploration([...guests],griffons,[],'none',[],new SeededRandom(1)).combatants;
 const teacher=field.find(c=>c.sourceCharacterId===guests[0].id)!,friend=field.find(c=>c.sourceCharacterId===guests[1].id)!;
 const acting={...teacher,x:5,y:5,actionsRemaining:3};
 const board=(hurt:boolean)=>initialCombatantSnapshot(field.map(c=>c.id===teacher.id?acting:c.id===friend.id?{...c,x:6,y:5,currentHp:hurt?2:c.currentHp}:c));
 const geometry={encounter:griffons,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:teacher.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true};
 const heal=chooseOffensiveSpell(board(true),acting,geometry,'t')!;
 assert.equal(heal.name,'Heal');
 assert.deepEqual(heal.request.targetIds,[friend.id]);
 assert.notEqual(chooseOffensiveSpell(board(false),acting,geometry,'t')?.name,'Heal');
 const walk=autonomousRequest(board(false),{...acting,actionsRemaining:1},{encounter:griffons,tileMap:geometry.tileMap,strike:geometry},'t');
 assert.ok(walk&&['basic:stride','basic:strike'].includes(walk.actionId),walk?.actionId);

 // Allies won earlier change the worm fight, and the worm driven off still earns its XP.
 const worms=staged('s13-a22-worms-combat',13),helped=staged('s13-a22-worms-combat',13,'s13_dajerma_ascended','s13_gambula_allied');
 assert.equal(helped.enemies.length,worms.enemies.length-1);
 assert.equal(helped.drivenOffLevels?.length,1);
 assert.ok(!worms.enemies[0].turnEndVolley&&helped.enemies.every(e=>e.turnEndVolley));

 // The final boss's old enemy blocks a felling blow outright, or is thrown back for 1d4 rounds.
 const nemesis=staged('s19-d8-bridge-combat',19).enemies.find(e=>e.oldNemesis)!.oldNemesis!;
 const hero={...friend,currentHp:10},boss={...field.find(c=>c.side==='enemy')!,oldNemesis:nemesis,hasBravery:false};
 const before=[hero,boss],after=[{...hero,currentHp:0},boss];
 const saved=nemesisBlocks(before,after,hero.id,sides=>sides===20?11:4)!;
 assert.equal(saved.saved,true);assert.equal(saved.state[0].currentHp,10);
 assert.ok(nemesisBlocks(before,after,hero.id,sides=>sides===20?11:4)!.state[1].conditions.some(c=>c.name==='Frightened'));
 const lost=nemesisBlocks(before,after,hero.id,sides=>sides===20?10:3)!;
 assert.equal(lost.saved,false);assert.equal(lost.state[0].currentHp,0);
 assert.equal(nemesisBlocks([hero,lost.state[1]],after,hero.id,()=>20),undefined);
 let away=lost.state[1].oldNemesis!;assert.equal(away.awayRounds,3);
 for(let i=0;i<3;i++)away=nemesisRoundPasses(away);
 assert.equal(away.awayRounds,0);
 assert.equal(nemesisBlocks(before,[{...hero,currentHp:1},boss],hero.id,()=>20),undefined);
}

// The boss of the bridge draws its spirits out of the cannons, and the cannons can be broken.
{
 const state={...createCampaignState(),campaignDefinitionId:SUNBOUGH_AP_MODULE.id};
 const bridge=adjustApEncounter(SUNBOUGH_AP_MODULE,state,(session(19).nodes['s19-d8-bridge-combat'] as CombatScene).encounter,[]);
 const tiles=new Map(),start=initializeEncounterWithExploration([speaker],bridge,[],'none',[],new SeededRandom(1)).combatants;
 const by=(all:readonly Combatant[],id:string)=>all.find(c=>c.sourceEnemyId===id)!,boss=by(start,'b5-sovereign-swarms-1');
 const ready=(all:readonly Combatant[],over:Partial<Combatant>={})=>all.map(c=>c.id===boss.id?{...c,actionsRemaining:3,...over}:c);
 assert.ok(!start.some(c=>c.boundTo));
 assert.equal(callCreature(ready(start,{actionsRemaining:2}),bridge,1,tiles,boss.id),undefined);
 const first=callCreature(ready(start),bridge,1,tiles,boss.id)!;
 assert.equal(first.arrival.name,'Soulshredded Cannon Spirit (Port)');
 assert.equal(by(first.state,'b5-sovereign-swarms-1').actionsRemaining,0);
 linkedCombatantCheckpoint({...initialCombatantSnapshot(first.state)},bridge,undefined);
 // The second waits for the first to fall, or for the boss to be badly hurt.
 assert.equal(dueCall(ready(first.state),bridge,boss.id),undefined);
 assert.ok(dueCall(ready(first.state,{currentHp:199}),bridge,boss.id));
 const hit=(all:Combatant[],id:string,rawDamage:number)=>applyCombatDamage(all,{targetId:by(all,id).id,rawDamage,damageType:'force'},undefined,()=>1).state;
 const cracked=hit(first.state,'b5-soul-cannon-port',95),spirit=(all:readonly Combatant[])=>all.find(c=>c.id===first.arrival.id)!;
 assert.equal(spirit(cracked).conditions.find(c=>c.name==='Slowed')?.value,1);
 const gone=hit(cracked,'b5-soul-cannon-port',95);
 assert.equal(spirit(gone).defeated,true);
 const second=callCreature(ready(gone),bridge,3,tiles,boss.id)!;
 assert.equal(second.arrival.name,'Soulshredded Cannon Spirit (Starboard)');
 assert.equal(dueCall(ready(second.state,{currentHp:1}),bridge,boss.id),undefined);
 // The ship falls with its master, whoever still stands.
 assert.equal(encounterOutcome(second.state,bridge,[]),'active');
 assert.equal(encounterOutcome(ready(second.state,{currentHp:0,defeated:true}),bridge,[]),'victory');
 const authority=restrictedSpellSessionAuthority({...state,roster:[speaker]},[speaker]);assert.ok(authority.ok);
 const settled=settleEncounter({party:[speaker],combatants:ready(second.state,{currentHp:0,defeated:true}),initialRestrictedAuthority:authority.authority,encounter:bridge,completedObjectiveIds:[],battleOutcome:'victory',round:4,encounterStartSeconds:undefined,consumablesUsedByPc:{},adjudicationNotes:[]});
 assert.ok(settled.ok,settled.ok?'':settled.reason);
}
