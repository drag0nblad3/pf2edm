import {battleParty} from '../src/lib/liveDm/effects';
import {advanceLiveTime,liveSeconds,recoveryClock,recoverLive} from '../src/lib/liveDm/recovery';
// @ts-expect-error Bun supplies this module at run time.
import {expect,test} from 'bun:test';
import {createCampaignState} from '../src/data/campaigns/factory';
import {registerBuiltInAdventurePaths} from '../src/data/campaigns/registerBuiltInAdventurePaths';
import {readCampaign} from '../scripts/live-campaign';
import { waitInSafety, resolveJourney, routeMinutes, applyCampaignRequests, beginNextSession, canEndSession, endSession, sessionOf, sessionRecapTurns, settleDowntimeOffer, resumeDowntime, buildCampaignFight, campaignTurns, checkCampaign, earnedLevel, foldPick, foldRecap, pickTurns, recapTurns, settleActivity, settleCampaignRoll, declineActivity, startCampaign, worldOf, type CampaignRun, mapLibrary, settleCampaignFight } from '../src/lib/liveDm/campaign';
import {getDowntimeBudget,prepareDowntimeProject,settleDowntimeActivity} from '../src/lib/campaignDowntime';
import {bestiaryFoe,fitBudget,rollCheck,worldFoesXp} from '../src/lib/liveDm/referee';
import {foeSummary} from '../src/lib/liveDm/tavernStory';
import {hasSupportedCombatAction,searchCreatures} from '../src/lib/bestiary';
import {purposeOf} from '../src/lib/liveDm/pacing';
import {nextStep} from '../src/lib/liveDm/agenda';
import {sceneNow} from '../src/lib/liveDm/choices';
import {campaignGame} from '../src/lib/liveDm/campaignGame';
import {isSlashCommand,runSlashCommand} from '../src/lib/liveDm/slashCommands';
import {parseDmReply} from '../src/lib/liveDm/dmPrompt';
import {LIVE_CAMPAIGN_PORTRAITS} from '../src/lib/liveDm/portraitCatalog';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {flagLevels,giftNamed,improvisedBudget,payRewards,syncDowntimeWindow} from '../src/lib/liveDm/rewards';
import {liveModule} from '../src/lib/liveDm/register';
import {SUNBOUGH_BOOK1_ENCOUNTERS} from '../src/data/campaigns/sunbough/encounters';
import {SILVER_CHIMING_BELL} from '../src/data/campaigns/sunbough/quartermaster';
import type {SunboughApState} from '../src/data/campaigns/sunbough/types';
import {registerAdventurePathModule} from '../src/lib/campaigns/apFramework/registry';
import {attemptHazard,inventActivity,springHazard,type HazardScene} from '../src/lib/liveDm/activities';
import {simulateChallenge} from '../scripts/campaign-sim/challenges';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {dieRollerFromRandom} from '../src/lib/rules/resolution/checks';
import {closeNote,recall,search,writeNote,type Notebook} from '../src/lib/liveDm/notebook';
import {simulateEncounter} from '../scripts/campaign-sim/encounter';

registerBuiltInAdventurePaths();
const c=readCampaign('example-gull-rock'),state=createCampaignState(),party=state.roster.filter(p=>state.activePartyIds.includes(p.id));
const start=()=>startCampaign(c,party,'t');
const say=(r:CampaignRun,text:string):CampaignRun=>({...r,log:[...r.log,{kind:'player',hero:'Kyra',text}]});
const sent=(r:CampaignRun)=>campaignTurns(c,r,'player').map(t=>t.content).join('\n');
const at={scene:'causeway',turn:1};

test('the example campaign is playable and the checker catches mistakes',()=>{
  expect(checkCampaign(c).errors).toEqual([]);
  const broken=structuredClone(c);broken.scenes.causeway.exits=[];broken.scenes.causeway.foes!.lookout.creature='made-up';broken.milestones[0].needs=['nope'];
  const e=checkCampaign(broken).errors.join('\n');
  for(const s of ['no exits','made-up','nope','lamp-room can never be reached'])expect(e).toContain(s);
});
test('live campaign portraits resolve unique authored art with legacy catalog fallback',()=>{
  const marches=readCampaign('the-broken-marches');
  expect(checkCampaign(marches).errors).toEqual([]);
  const keys=marches.npcs.map(n=>n.portrait);
  expect(keys).toHaveLength(13);
  expect(new Set(keys).size).toBe(13);
  for(const key of keys)expect(key?.startsWith('broken-marches-')).toBe(true);
  // Use a peaceful copy of the opening scene to exercise the runtime NPC projection for the entire cast.
  marches.scenes[marches.startScene].people=marches.npcs.map(n=>n.id);
  const cast=worldOf(marches,{scene:marches.startScene}).npcs;
  const catalog:Record<string,string>=LIVE_CAMPAIGN_PORTRAITS;
  expect(cast.map(n=>n.portraitUrl)).toEqual(keys.map(key=>catalog[key!]));
  expect(cast.map(n=>n.speech)).toEqual(marches.npcs.map(n=>n.speech));
  expect(cast.every(n=>Boolean(n.speech))).toBe(true);
  expect(cast.every(n=>Boolean(n.portraitUrl))).toBe(true);
  expect(new Set(cast.map(n=>n.portraitUrl)).size).toBe(13);
  expect(worldOf(c,{scene:'causeway'}).npcs[0].portraitUrl).toBe(catalog.watchClerkSela);
});
test('long authored clue ids survive check and friendly revelation without accepting prefixes',()=>{
  const marches=readCampaign('the-broken-marches'),id='blackgate-muster-lead';
  const initial=startCampaign({...marches,startScene:'blackgate-muster'},party,'long-clue');
  const check={do:'check',skill:'perception',difficulty:'standard',clue:id};
  const invalid=applyCampaignRequests(marches,initial,[{...check,clue:id.slice(0,20)}],'player');
  expect(invalid.pendingCheck).toBeNull();
  expect(invalid.clues).not.toContain(id);
  const pending=applyCampaignRequests(marches,initial,[check],'player');
  expect(pending.pendingCheck?.clue).toBe(id);
  const learned=settleCampaignRoll(marches,rollCheck(pending,pending.party[0].id,()=>20) as CampaignRun);
  expect(learned.clues).toContain(id);
  const friendly={...initial,attitudes:{...initial.attitudes,rowan:'friendly' as const}};
  const revealed=applyCampaignRequests(marches,friendly,[{do:'reveal',clue:id}],'player');
  expect(revealed.clues).toContain(id);
});
test('only notes that fit the moment are sent',()=>{
  let r=applyCampaignRequests(c,start(),[
    {do:'note',kind:'promise',title:'Boat for old Fenn',text:'Kyra promised Fenn the fisherman a new boat.',tags:['fenn','boat'],weight:2},
    {do:'note',kind:'fact',title:'Baker feud',text:'Two bakers in Copper Lane are feuding over rye.',tags:['baker','copper lane'],weight:1},
  ],'player');
  expect(r.notebook.length).toBe(2);
  const quiet=sent(say(r,'We listen to the wind.')),fenn=sent(say(r,'Does Sela know Fenn?'));
  expect(quiet).not.toContain('rye');expect(fenn).toContain('promised Fenn');expect(fenn).not.toContain('rye');
  r=applyCampaignRequests(c,say(r,'Remember the bakers?'),[{do:'recall',query:'bakers'}],'player');
  expect(r.lookup).toBe('bakers');expect(sent(r)).toContain('feuding over rye');
  expect(applyCampaignRequests(c,r,[{do:'recall',query:'again'}],'result').lookup).toBeNull();
});
test('a big notebook stays small on the wire',()=>{
  let book:Notebook=[];for(let i=0;i<400;i++)book=writeNote(book,{title:'Person '+i+' harbour',text:'Someone at the harbour. '.repeat(12),tags:['harbour','n'+i]},{scene:'x',turn:i}).book;
  const got=recall(book,{text:'the harbour',present:[],scene:'x',turn:400});
  expect(got.length).toBeGreaterThan(0);expect(got.length).toBeLessThanOrEqual(14);expect(got.reduce((n,x)=>n+x.text.length+x.title.length,0)).toBeLessThanOrEqual(4800);
});
test('notes update by title, close, and are still found later',()=>{
  let b=writeNote([],{kind:'thread',title:'The missing key',text:'Lost.',tags:['key']},at).book;
  b=writeNote(b,{kind:'thread',title:'The missing key',text:'Seen in the cellar.',tags:['cellar']},at).book;
  expect(b).toHaveLength(1);expect(b[0].tags).toContain('key');expect(b[0].tags).toContain('cellar');
  b=closeNote(b,'The missing key','Found.').book;expect(b[0].open).toBe(false);expect(search(b,'keys')[0].text).toContain('Found');
});
test('only one open authored route advances time, with no automatic rest or AI override',()=>{
  const story=structuredClone(c),r=start(),exit=story.scenes[r.scene].exits[0];
  exit.travelMinutes=20;exit.needs=['safe-path'];
  r.party=structuredClone(r.party);
  r.party[0].persistentConditions=[{name:'Clumsy',value:1,expiresAtSeconds:1200}];
  const go={do:'travel',scene:exit.to,travelMinutes:1};
  expect(liveSeconds(applyCampaignRequests(story,r,[go],'player'))).toBe(0);
  r.clues=['safe-path'];
  const moved=applyCampaignRequests(story,r,[go,{do:'travel',scene:r.scene}],'player');
  expect(liveSeconds(moved)).toBe(1200);
  expect(moved.party[0].persistentConditions).toEqual([]);
  expect(moved.scene).toBe(exit.to);
  expect(moved.breakMinutes).toBeUndefined();
  const late=advanceLiveTime(r,945);
  expect(campaignTurns(story,late,'player').at(-1)?.content).toContain('warn of fatigue before departure');
  const warned=applyCampaignRequests(story,late,[go],'player');
  expect(warned.journey?.spent).toBe(0);
  expect(liveSeconds(resolveJourney(story,warned,false))).toBe(liveSeconds(late));
  const tired=resolveJourney(story,warned,true);
  expect(tired.scene).toBe(exit.to);
  expect(tired.party.every(p=>p.persistentConditions?.some(x=>x.name==='Fatigued'))).toBe(true);
  expect(tired.breakMinutes).toBeUndefined();
  exit.travelMinutes=-1;
  expect(checkCampaign(story).errors.join()).toContain('invalid travelMinutes');
  expect(applyCampaignRequests(story,r,[go],'player').scene).toBe(r.scene);
  delete exit.travelMinutes;
  expect(liveSeconds(applyCampaignRequests(story,r,[go],'player'))).toBe(0);
});
test('safe waiting consumes time without granting a break or advancing the plot',()=>{
  const r=start(),story=structuredClone(c);
  expect(waitInSafety(story,r,10)).toBe(r);
  story.scenes[r.scene].safe=true;
  for(const n of [-1,0,1.5,241,NaN])expect(waitInSafety(story,r,n)).toBe(r);
  const busy={...r,lookup:'clue'};
  expect(waitInSafety(story,busy,10)).toBe(busy);
  const later=waitInSafety(story,r,60);
  expect(liveSeconds(later)).toBe(3600);
  expect(later.party).toEqual(r.party);
  expect(later.turn).toBe(r.turn);
  expect(later.breakMinutes).toBeUndefined();
  expect(later.clues).toEqual(r.clues);
});
test('walking pace, terrain and saved partial trips charge each leg once',()=>{
  const story=structuredClone(c),r=start(),exit=story.scenes[r.scene].exits[0];
  r.party=r.party.map((pc,i)=>({...pc,speedFt:i?30:20,source:'pathbuilder' as const}));
  exit.needs=[];exit.travelMinutes=21;exit.waypoint='the trail forks.';
  expect(routeMinutes(r,exit)).toBe(21);
  exit.terrain='greater';
  expect(routeMinutes(r,exit)).toBe(79);
  exit.terrain='difficult';
  expect(routeMinutes(r,exit)).toBe(53);
  const go={do:'travel',scene:exit.to,terrain:'normal',spent:1};
  const paused=JSON.parse(JSON.stringify(applyCampaignRequests(story,r,[go],'player'))) as CampaignRun;
  expect(paused.scene).toBe(r.scene);
  expect(paused.visited).toEqual(r.visited);
  expect(canEndSession(paused)).toBe(false);
  expect(applyCampaignRequests(story,paused,[go],'player')).toBe(paused);
  expect(liveSeconds(paused)).toBe(26*60);
  const back=resolveJourney(story,paused,false);
  expect(back.scene).toBe(r.scene);
  expect(liveSeconds(back)).toBe(52*60);
  exit.travelMinutes=60;
  const arrived=resolveJourney(story,paused,true);
  expect(arrived.scene).toBe(exit.to);
  expect(liveSeconds(arrived)).toBe(53*60);
  expect(resolveJourney(story,arrived,true)).toBe(arrived);
  const warned=applyCampaignRequests(story,advanceLiveTime(r,950),[go],'player');
  expect(warned.journey?.spent).toBe(0);
  expect(resolveJourney(story,warned,true).journey?.spent).toBe(75);
  exit.waypoint=' ';
  expect(checkCampaign(story).errors.join()).toContain('waypoint');
});
test('travel, secrets and milestones are the engine\'s to give',()=>{
  let r=start();expect(sent(r)).not.toContain('payments from Hasp');
  expect(applyCampaignRequests(c,r,[{do:'travel',scene:'nowhere'},{do:'rest'},{do:'finish'}],'player').refusals).toHaveLength(3);
  r=applyCampaignRequests(c,r,[{do:'check',skill:'perception',clue:'keeper-debt'}],'player');
  r=settleCampaignRoll(c,rollCheck(r,r.party[0].id,()=>20) as CampaignRun);
  expect(r.milestones).toEqual(['culprit']);
  r=applyCampaignRequests(c,r,[{do:'travel',scene:'lamp-room'}],'player');
  expect(r.scene).toBe('lamp-room');expect(r.log.at(-1)!.text).toContain('Four minutes');
  expect(sent(say(r,'We know about Hasp and your daughter, Orrin.'))).toContain('holds his daughter');
  expect(applyCampaignRequests(c,r,[{do:'finish',summary:'Done'}],'player').finished).toBe('Done');
});
test('old play is written up and trimmed, and a bad write-up loses nothing',()=>{
  let r=start();for(let i=0;i<120;i++)r=say(r,'line '+i);
  expect(recapTurns(c,r)).not.toBeNull();expect(foldRecap(c,r,'sorry')).toBe(r);
  const f=foldRecap(c,r,'Here: {"notes":[{"kind":"recap","title":"Recap: the causeway","text":"They crossed.","tags":["causeway"]}],"plans":[{"horizon":"long","title":"Orrin owes them","text":"He returns with help in the last act."}]}');
  expect(f.notebook).toHaveLength(1);expect(f.log).toHaveLength(80);expect(f.log.at(-1)!.text).toBe('line 119');expect(recapTurns(c,f)).toBeNull();expect(f.plans[0].horizon).toBe('long');expect(sent(f)).toContain('They crossed.');
});
const reload=(run:CampaignRun):CampaignRun=>JSON.parse(JSON.stringify(run));
test('Gull Rock carries a tactical settlement through travel, recovery, session restart and downtime',()=>{
  const game=campaignGame(c,'gull-loop');
  const ready=advanceLiveTime(start(),15);
  const r=game.apply(ready,[{do:'fight',foes:['cutthroat','cutthroat','lookout'],reason:'Ambush'}],'player');
  const fight=r.pendingFight!;
  expect(fight.xp).toBeLessThanOrEqual(90);
  const e=game.buildFight(r,fight,1);
  const sim=simulateEncounter(state,structuredClone(battleParty(r)),e,[],3,30,liveSeconds(r));
  expect(['victory','defeat']).toContain(sim.status);
  const result=sim.settlement!;
  const settled=game.settleFight(reload(r),result);
  expect(game.settleFight(settled,result)).toBe(settled);
  const combatEnd=900+result.rounds*6;
  expect(liveSeconds(settled)).toBe(combatEnd);
  const arrived=game.apply(settled,[{do:'travel',scene:'lamp-room'}],'result');
  expect(arrived.scene).toBe('lamp-room');
  expect(liveSeconds(arrived)).toBe(combatEnd+600);
  const resting=recoverLive(arrived);
  expect(resting.breakMinutes).toBe(10);
  const resumed=beginNextSession(reload(endSession(c,resting)));
  expect(sessionOf(resumed).number).toBe(2);
  expect(liveSeconds(resumed)).toBe(combatEnd+1200);
  expect(resumed.party.map(pc=>pc.currentHp)).toEqual(resting.party.map(pc=>pc.currentHp));
  expect(resumed.earned).toEqual(resting.earned);
  const offer=game.apply(resumed,[{do:'downtime',days:2,reason:'Wait for the tide.'}],'player');
  const later=settleDowntimeOffer(c,reload(offer),true);
  expect(liveSeconds(later)).toBe(combatEnd+1200+2*86400);
  expect(later.breakMinutes).toBe(0);
  expect(settleDowntimeOffer(c,later,true)).toBe(later);
},60000);

test('Broken Marches round trip preserves scene limits and distinct fight rewards across saves',()=>{
  const story=readCampaign('the-broken-marches');
  story.advancement='xp';
  const cramped=structuredClone(story);
  cramped.scenes.mill.map='sunbough-b1-kitchen-pests';
  // The game places the foes itself, so a small map with few authored spots no longer rules a fight out.
  expect(checkCampaign(cramped).warnings.join()).not.toContain('no legal fight');
  cramped.scenes.mill.foes={warden:{creature:'pathfinder-monster-core:NqbaJG3tPG0NGJud',name:'Iron Warden'}};
  expect(checkCampaign(cramped).warnings.join()).toContain('no legal fight for four level 1 heroes');
  const game=campaignGame(story,'marches-loop');
  let run=game.fresh(structuredClone(party),'loop'),seconds=0;
  const go=(scene:string)=>{
    const route=story.scenes[run.scene].exits.find(e=>e.to===scene)!;
    seconds+=routeMinutes(run,route)*60;
    run=game.apply(run,[{do:'travel',scene}],'player');
    expect(run.scene).toBe(scene);
    expect(liveSeconds(run)).toBe(seconds);
  };
  const fight={do:'fight',foes:['foe-2'],reason:'Ambush'};
  const ids=new Set<string>();
  for(const scene of ['missing-wagon','mill']){
    go(scene);
    if(scene==='missing-wagon'){
      const tooMany={...fight,foes:Array.from({length:13},(_,i)=>({kind:'foe-1',name:'Fang '+i}))};
      expect(game.apply(run,[tooMany],'player').pendingFight).toBeNull();
      // The wagon map was drawn for a single foe; wolves are still on offer.
      expect(game.turns(run,'player').at(-1)!.content).toContain('foe-1 (Wolf');
    }
    run=game.apply(run,[scene==='mill'?{...fight,foes:['foe-3','foe-1']}:fight],'player');
    const pending=run.pendingFight!;
    expect(pending,run.refusals.join()).toBeTruthy();
    expect(game.buildFight(run,pending,1).enemies).toHaveLength(scene==="mill"?2:1);
    ids.add(pending.id);
    const result={victory:true,rounds:3,survivingHp:{}} as Parameters<typeof game.settleFight>[1];
    run=game.settleFight(reload(run),result);
    seconds+=18;
    expect(run.earned.some(e=>e.id.endsWith('fight-'+pending.id)&&e.xp===pending.xp)).toBe(true);
    go('welcome');
    run=beginNextSession(reload(endSession(story,run)));
    run=waitInSafety(story,run,30);
    seconds+=1800;
    expect(liveSeconds(run)).toBe(seconds);
  }
  expect(ids.size).toBe(2);
  expect(sessionOf(run).number).toBe(3);
  const oldSave=reload(run);
  delete oldSave.fightsByScene;
  expect(game.apply(oldSave,[{do:'travel',scene:'mill'}],'player').fightsDone).toBe(1);
  go('missing-wagon');
  expect(run.fightsDone).toBe(1);
  expect(game.turns(run,'player').at(-1)!.content).toContain('Foes you may use: none');
  expect(game.apply(run,[fight],'player').pendingFight).toBeNull();
  story.scenes['missing-wagon'].maxFights=2;
  const again=game.apply(run,[fight],'player');
  expect(again.pendingFight).toBeTruthy();
  expect(ids.has(again.pendingFight!.id)).toBe(false);
  run=game.settleFight(again,{victory:false,rounds:1,survivingHp:{}} as Parameters<typeof game.settleFight>[1]);
  seconds+=6;
  go('welcome');
  run=reload(run);
  go('missing-wagon');
  expect(run.fightsDone).toBe(2);
  expect(run.earned.filter(e=>e.id.includes('-fight-'))).toHaveLength(2);
});
registerAdventurePathModule(liveModule(c));
const save=()=>createCampaignState(c.id);
test('a live campaign is an ordinary campaign save, and pays each reward once',()=>{
  const home=save();expect(home.campaignDefinitionId).toBe(c.id);expect(home.treasuryGp).toBe(24);
  let r=applyCampaignRequests(c,start(),[{do:'loot',cache:'lookout-purse'},{do:'loot',cache:'keeper-chest'}],'player');
  expect(r.earned).toEqual([]);expect(r.refusals).toHaveLength(2);
  r=applyCampaignRequests(c,{...r,won:['causeway']},[{do:'loot',cache:'lookout-purse'},{do:'loot',cache:'lookout-purse'}],'player');
  expect(r.earned).toHaveLength(1);expect(r.refusals).toHaveLength(1);
  const paid=payRewards(home,r.earned);expect(paid.treasuryGp).toBe(42);expect(paid.vaultItems![0].quantity).toBe(2);expect(paid.vaultItems![0].assignedToPcId).toBeTruthy();
  expect(payRewards(paid,r.earned)).toBe(paid);
});
test('improvised rewards stay inside a budget',()=>{
  expect(giftNamed('Minor Healing Potion',1)?.n).toBe('Healing Potion (Minor)');expect(giftNamed('Holy Avenger',1)).toBeUndefined();
  let r=applyCampaignRequests(c,start(),[{do:'reward',gold:5000},{do:'reward',item:'Holy Avenger'},{do:'reward',gold:-5}],'player');expect(r.earned).toHaveLength(0);expect(r.refusals).toHaveLength(3);
  for(let i=0;i<30;i++)r=applyCampaignRequests(c,r,[{do:'reward',gold:10,item:'Minor Healing Potion'}],'player');
  const given=payRewards({...save(),treasuryGp:0},r.earned);
  expect(given.treasuryGp!+4*given.vaultItems!.length).toBeLessThanOrEqual(improvisedBudget(1));expect(given.treasuryGp).toBeGreaterThan(0);
});
test('milestones grant levels through the normal level-up; XP campaigns pay XP instead',()=>{
  const all={...start(),clues:['keeper-debt','lamp-secret']};
  const r=applyCampaignRequests(c,all,[],'player');expect(earnedLevel(c,r)).toBe(2);
  const home=save(),flagged=flagLevels(home,earnedLevel(c,r));expect(flagged.roster.filter(p=>p.pendingLevelUp)).toHaveLength(4);expect(flagLevels(flagged,2)).toBe(flagged);
  const x={...c,advancement:'xp' as const},q=applyCampaignRequests(x,all,[],'player');expect(earnedLevel(x,q)).toBe(1);
  const xp=payRewards(home,q.earned).roster[0].xp;expect(xp).toBe(160);
});
test('plans have three horizons with limits, and threats move slowly and out of sight',()=>{
  let r=applyCampaignRequests(c,start(),[...[1,2,3,4,5].map(i=>({do:'plan',horizon:'medium',title:'M'+i,text:'t'+i})),{do:'plan',horizon:'long',title:'L',text:'far'}],'player');
  expect(r.plans.filter(p=>p.horizon==='medium').map(p=>p.title)).toEqual(['M2','M3','M4','M5']);expect(sent(r)).toContain('- L: far');
  r=applyCampaignRequests(c,r,[{do:'drop',title:'l'},{do:'advance',threat:'hasp-closes-in'},{do:'advance',threat:'hasp-closes-in'}],'player');
  expect(r.plans.some(p=>p.title==='L')).toBe(false);expect(r.clocks['hasp-closes-in']).toBe(1);
  expect(sent(r)).toContain('Lanterns move');expect(sent(r)).not.toContain('Hasp himself lands');
});
test('deep memory sends what the small call picked, and shrugs off nonsense',()=>{
  let r:CampaignRun={...start(),memory:'deep'};for(let i=0;i<12;i++)r={...r,notebook:writeNote(r.notebook,{title:'Odd fact '+i,text:'Zebra number '+i,tags:['zebra']},at).book};
  expect(pickTurns(c,{...r,memory:'fast'})).toBeNull();expect(pickTurns(c,r)![0].content).toContain('odd-fact-7');expect(pickTurns(c,r)![0].content).not.toContain('Zebra number');
  expect(sent(foldPick(r,'["odd-fact-7","made-up"]'))).toContain('Zebra number 7');expect(foldPick(r,'no idea')).toBe(r);
  expect(sent({...r,notebook:r.notebook.map(n=>n.id==='odd-fact-3'?{...n,pinned:true}:n)})).toContain('Zebra number 3');
});
test('finishing an arc asks for a chapter summary once, which then always goes along',()=>{
  const two=structuredClone(c);two.arcs.push({id:'after',title:'After',levels:{min:2,max:2},goal:'g',stakes:'s'});two.scenes['lamp-room'].arc='after';
  let r:CampaignRun={...startCampaign(two,party,'t'),scene:'lamp-room',visited:['causeway','lamp-room']};for(let i=0;i<20;i++)r=say(r,'line '+i);
  expect(recapTurns(two,r)![0].content).toContain('Chapter: The Dark Minute');
  expect(campaignGame(two,'t').recapTier!(r)).toBeUndefined();
  r=foldRecap(two,r,'{"notes":[{"kind":"chapter","title":"Chapter: The Dark Minute","text":"All that happened.","tags":["hasp"]}],"plans":[]}');
  expect(recapTurns(two,r)).toBeNull();expect(campaignGame(two,'t').recapTier!(r)).toBe('quick');
  expect(campaignTurns(two,r,'player')[1].content).toContain('All that happened.');
});
test('rest follows the ordinary rules',()=>{
  const hurt={...start(),scene:'lamp-room',party:party.map(p=>({...p,currentHp:1}))},r=applyCampaignRequests(c,hurt,[{do:'rest'}],'player');
  for(const p of r.party){expect(p.currentHp).toBeGreaterThan(1);expect(p.currentHp).toBeLessThan(p.maxHp);}
});

const opts=(...k:string[])=>k.map(skill=>({label:'Use '+skill,skill,difficulty:'standard'}));
const stages=[1,2,3].map(i=>({title:'S'+i,text:'t',options:opts('athletics','acrobatics','deception')}));
const rate=(scene:Parameters<typeof simulateChallenge>[0],won:string)=>Array.from({length:60},(_,i)=>simulateChallenge(scene,party,i+1)).map(r=>{expect(r.status).toBe('completed');return r.flags.includes(won)?1:0;}).reduce((a:number,b)=>a+b,0)/60;
test('authored challenges start only when listed, and their outcome opens clues',()=>{
  let r=applyCampaignRequests(c,start(),[{do:'start',activity:'nope'},{do:'start',activity:'race-the-tide'},{do:'rest'}],'player');
  expect(r.activity!.scene.type).toBe('chase');expect(r.refusals).toHaveLength(2);expect(applyCampaignRequests(c,r,[{do:'check',skill:'arcana',difficulty:'easy'}],'player').pendingCheck).toBeNull();expect(sent(r)).toContain('Challenge rotten-stair');
  const won=settleActivity(c,r,{won:true,flags:['win:race-the-tide'],summary:'Caught.',heroPoints:{[party[0].id]:0}});
  expect(won.activity).toBeNull();expect(won.clues).toContain('safe-path');expect(won.party[0].heroPoints).toBe(0);expect(sent(won)).not.toContain('Challenge race-the-tide');
  expect(applyCampaignRequests(c,won,[{do:'start',activity:'race-the-tide'}],'player').refusals).toHaveLength(1);
  expect(settleActivity(c,r,{won:false,flags:[],summary:'Lost.'}).clues).toEqual([]);
  expect(sent(declineActivity(r))).toContain('chose not to play');expect(applyCampaignRequests(c,declineActivity(r),[{do:'start',activity:'race-the-tide'}],'player').activity).not.toBeNull();
});
// Each simulated challenge gets the standard test timeout and its own failure report.
for(const kind of ['chase','infiltration'] as const)test(`DM-invented ${kind} is playable and fair`,()=>{
  for(const level of [1,5,12]){
    const a=inventActivity('own:x',{kind,title:'T',quarry:'a thief',stages},level);
    if(typeof a==='string')throw Error(a);
    expect(a.scene.type).toBe(kind);
    if(level===1&&a.scene.type!=='hazard'){
      const w=rate(a.scene as never,'win:own:x');
      expect(w).toBeGreaterThan(.35);
      expect(w).toBeLessThan(.98);
    }
  }
});
test('DM-invented influence is playable and challenges are limited to one a scene',()=>{
  const inf=inventActivity('own:x',{kind:'influence',title:'T',stages:[{options:opts('diplomacy','religion','society','intimidation')}]},1,{id:'sela',name:'Sela',role:'r'});if(typeof inf==='string')throw Error(inf);const w=rate(inf.scene as never,'win:own:x');expect(w).toBeGreaterThan(.35);
  expect(typeof inventActivity('x',{kind:'chase',stages:[{options:opts('juggling','perception')}]},1)).toBe('string');expect(typeof inventActivity('x',{kind:'influence',stages},1)).toBe('string');
  let r=applyCampaignRequests(c,start(),[{do:'challenge',kind:'influence',title:'Plead',npc:'sela',clue:'keeper-debt',stages:[{options:opts('diplomacy','society')}]}],'player');
  r=settleActivity(c,r,{won:true,flags:['win:own:causeway','great:own:causeway'],summary:'ok'});expect(r.goodwill).toEqual({npc:'sela',steps:2});expect(r.clues).toEqual(['keeper-debt']);
  expect(applyCampaignRequests(c,r,[{do:'challenge',kind:'chase',stages}],'player').activity).toBeNull();
});
test('safe local breaks and improvised DCs follow campaign constraints',()=>{
  const story=structuredClone(c),s=start(),here=story.scenes[s.scene];
  here.safe=true;
  const game=campaignGame(story,'test');
  expect(game.safeBreak?.(s)).toBe(true);
  const context=()=>game.turns(s,'player').map(t=>t.content).join(' ');
  expect(context()).toContain('{"do":"downtime"');
  expect(context()).not.toContain('{"do":"finish"');
  const pause={do:'break'};
  expect(applyCampaignRequests(story,s,[pause,{do:'rest'}],'player').breakMinutes).toBeUndefined();
  const resting=applyCampaignRequests(story,s,[pause],'player');
  expect(resting.breakMinutes).toBe(10);
  expect(applyCampaignRequests(story,resting,[{do:'rest'}],'player').breakMinutes).toBe(0);
  here.safe=false;
  expect(game.safeBreak?.(s)).toBe(false);
  expect(context()).not.toContain('{"do":"downtime"');
  expect(context()).toContain('No overnight rest or downtime here.');
  const options=opts('diplomacy','society').map(o=>({...o,difficulty:'extreme'}));
  const a=inventActivity('own:test',{kind:'influence',stages:[{options}]},1,{id:'sela',name:'Sela',role:'Guide',willDc:17,perceptionDc:19});
  if(typeof a==='string'||a.scene.type!=='influence')throw Error('Expected influence');
  expect(a.scene.npcs[0]).toMatchObject({willDC:17,perceptionDC:19});
  expect(a.scene.npcs[0].influenceSkills.map(o=>o.dc)).toEqual([15,17]);
  const active={...s,activity:a};
  here.safe=true;
  expect(game.safeBreak?.(active)).toBe(false);
  expect(applyCampaignRequests(story,active,[pause],'player').breakMinutes).toBeUndefined();
});
test('lasting hazards use the current clock after a break and expire after their own interval',()=>{
  const rested=recoverLive(start());
  const r=applyCampaignRequests(c,rested,[{do:'start',activity:'rotten-stair'}],'player');
  const h=structuredClone(r.activity!.scene as HazardScene);
  h.trap.lasting={name:'Numbing dust',clumsy:1,minutes:10};
  const hit=springHazard(h,r.party,party[0].id,()=>1,recoveryClock(r));
  const effects=(ps:typeof party)=>ps.flatMap(p=>p.persistentConditions??[]).filter(c=>c.note==='Numbing dust');
  expect(effects(hit.party!)[0]?.expiresAtSeconds).toBe(1200);
  expect(effects(recoverLive({...rested,party:hit.party!}).party)).toHaveLength(0);
});
test('hazards use the ordinary trap rules',()=>{
  const r=applyCampaignRequests(c,start(),[{do:'start',activity:'rotten-stair'}],'player'),h=r.activity!.scene as HazardScene,die=()=>dieRollerFromRandom(new SeededRandom(4));
  expect(attemptHazard(h,party,'stair-a',party[0].id,()=>20)!.result!.won).toBe(true);expect(attemptHazard(h,party,'stair-a','nobody',()=>20)).toBeUndefined();
  const hit=springHazard(h,party,party[0].id,die()),after=settleActivity(c,r,hit);
  expect(after.party.some((p,i)=>p.currentHp<party[i].currentHp)).toBe(true);for(const p of after.party)expect(p.currentHp).toBeGreaterThan(0);
  const own=inventActivity('own:x',{kind:'hazard',title:'Falling crates',save:'reflex',damage:'silliness',stages:[{options:[{label:'Catch the rope',skill:'athletics'}]},{options:opts('thievery','crafting')}]},1);if(typeof own==='string')throw Error(own);
  expect((own.scene as HazardScene).trap.damage![0]).toEqual({formula:'2d6',type:'bludgeoning'});expect(springHazard(own.scene as HazardScene,party,party[0].id,die()).summary).toContain('Falling crates');
});
test('the checker explains what a challenge lacks',()=>{
  const b=structuredClone(c);b.scenes.causeway.activities![0].scene.obstacles=[];b.scenes.causeway.activities![1].win=['zzz'];
  const e=checkCampaign(b).errors.join('\n');expect(e).toContain('scene needs obstacles');expect(e).toContain('zzz');
});

import {BATTLEMAP_INDEX} from '../src/data/battlemapIndexMetadata';
import {STAPLE_BATTLE_MAPS,stapleBattleMapUrl} from '../src/data/stapleBattleMaps';
test('every authored reusable illustrated battlemap has terrain',()=>{
  const library=mapLibrary();
  expect(library.size).toBeGreaterThan(350);
  expect([...library.values()].filter(map=>map.terrainTiles.length===0&&!Object.prototype.hasOwnProperty.call(BATTLEMAP_INDEX,map.id)).map(map=>map.id)).toEqual([]);
});

test('staple maps are discoverable in the actual reusable map library',()=>{
  for(const map of STAPLE_BATTLE_MAPS){
    const reusable=mapLibrary().get(map.id)!;
    expect(reusable.gridWidth).toBe(map.cols);
    expect(reusable.gridHeight).toBe(map.rows);
    expect(reusable.backgroundMapUrl).toBe(stapleBattleMapUrl(map));
    expect(reusable.enemies.length).toBe(6);
    expect(reusable.pcSpawns.length).toBe(4);
    expect(reusable.subtitle).toBe(map.category);
    expect(reusable.description).toBe(map.tacticalNotes);
    expect(reusable.terrainTiles.length).toBe(map.cols*map.rows);
    expect(reusable.terrainTiles.some(t=>t.terrain!=='open'||t.elevationFt)).toBe(true);
  }
});

test('live DM borrows staple map data into the real encounter compiler',()=>{
  const custom=structuredClone(c);
  custom.scenes.causeway.map='staple2-canyon-rope-bridge';
  const r=applyCampaignRequests(custom,start(),[{do:'fight',foes:['cutthroat','lookout'],reason:'Bridge ambush'}],'player');
  const fight=buildCampaignFight(custom,'causeway','staple-fight',r.pendingFight!.foes,1,'Bridge ambush');
  const game=campaignGame(custom,'stakes');
  const queued=game.apply(start(),[{do:'fight',foes:['cutthroat','lookout'],goal:'hold',ambush:true}],'player');
  expect(queued.pendingFight?.goal).toBe('hold');
  expect(queued.pendingFight?.activities).toBeDefined();
  expect(game.buildFight(queued,queued.pendingFight!,1).isAmbush).not.toBe(true);
  expect(fight.isAmbush).not.toBe(true);
  expect(fight.hasSpectators).not.toBe(true);
  custom.scenes.causeway.isAmbush=true;
  custom.scenes.causeway.hasSpectators=true;
  const authored=buildCampaignFight(custom,'causeway','authored',r.pendingFight!.foes,1,'Battle');
  expect(authored.isAmbush).toBe(true);
  expect(authored.hasSpectators).toBe(true);
  const source=mapLibrary().get('staple2-canyon-rope-bridge')!;
  expect(fight.gridWidth).toBe(36);
  expect(fight.gridHeight).toBe(18);
  expect(fight.terrainTiles).toEqual(source.terrainTiles);
  expect(fight.pcSpawns).toEqual(source.pcSpawns);
  expect(fight.enemies.map(e=>({spawnX:e.spawnX,spawnY:e.spawnY}))).toEqual(source.enemies.slice(0,fight.enemies.length));
});
test('each person is given their own way of talking',()=>{
  const p=sent(start());
  expect(p).toContain('Speaks: one short sentence');expect(p).toContain('HOW PEOPLE TALK');expect(p).toContain('The next person you invent: Speaks:');
  const next=(turn:number)=>/next person you invent: (.*)/.exec(sent({...start(),turn}))![1];expect(new Set([0,1,2,3,4,5].map(next)).size).toBe(6);
  const b=structuredClone(c);b.npcs[0].speech={...b.npcs[0].speech!,length:'epic' as never};b.npcs[1].speech=undefined;
  const r=checkCampaign(b);expect(r.errors.join()).toContain('speech.length must be one of clipped');expect(r.warnings.join()).toContain('no speech settings');
});
test('campaigns let the player lead, with a reminder allowed only now and then',()=>{
  let r=start();const allowed:number[]=[];
  for(let n=1;n<=12;n++){r=say(r,'I order a drink.');if(campaignTurns(c,r,'player').at(-1)!.content.includes('you may slip in'))allowed.push(n);}
  expect(allowed).toEqual([6,12]);expect(sent(start())).toContain('WHO LEADS');
});


test('the game follows the purpose of a scene by itself, and never spends a reply on it',()=>{
  const game=campaignGame(c,'t'),tail=(run:CampaignRun)=>campaignTurns(c,run,'player').at(-1)!.content,goal=c.scenes.causeway.goal;
  const quiet=(run:CampaignRun,n=1)=>{for(let i=0;i<n;i++)run=play(game,run,'Look around.','The wind blows.');return run;};
  let r=game.fresh(party,'t');expect(tail(r)).toContain('Make it clear within 3 replies');
  r=quiet(r,2);expect(purposeOf(r)).toMatchObject({prompts:2});expect(tail(r)).toContain('Scene purpose DUE NOW');
  // A result is not a player exchange, and a reload keeps the count.
  r=game.apply(JSON.parse(JSON.stringify(r)),[],'result');expect(purposeOf(r).prompts).toBe(2);
  // Being told once is enough: no correction call follows, whatever the reply said.
  r=quiet(r);expect(purposeOf(r).active).toBe(goal);expect(game.wantsFollowUp!(r)).toBe(false);expect(tail(r)).toContain('already clear');
  // Somebody saying it early counts at once.
  const early=play(game,game.fresh(party,'t'),'Hello.','[Sela] "Get past the lookouts to the lighthouse, and watch the keeper."');
  expect(purposeOf(early).active).toBe(goal);
  // A party with its own aim is left to it.
  const own=play(game,quiet(game.fresh(party,'t'),2),'We want to find a boat first.','There is one.');
  expect(purposeOf(own)).toMatchObject({prompts:0});expect(purposeOf(own).active).toBeUndefined();
  // What an older conversation still reports is passed over quietly, and an older save is not stuck on a correction.
  const stale=play(game,{...game.fresh(party,'t'),purpose:{scene:'causeway',prompts:3,repair:'pending'} as never},'Hi.','Hi.',[{do:'purpose',text:'whatever'}]);
  expect(stale.refusals).toEqual([]);expect(game.wantsFollowUp!(stale)).toBe(false);
  // Once the scene has given what it had, the way on becomes the purpose, with a fresh grace period.
  const done={...r,clues:['keeper-debt','safe-path'],milestones:['culprit']};
  expect(tail(done)).toContain('the way on: '+c.scenes.causeway.exits[0].label);
  expect(purposeOf(play(game,done,'Hm.','Hm.'))).toMatchObject({prompts:1});
  const moved=game.apply(r,[{do:'travel',scene:'lamp-room'}],'player');
  expect(purposeOf(moved)).toMatchObject({scene:'lamp-room',prompts:0});expect(purposeOf(moved).active).toBeUndefined();
});
test('telling a result takes a much shorter prompt that keeps what matters',()=>{
  const game=campaignGame(c,'t');let r=play(game,game.fresh(party,'t'),'I read her face.','You look closely.',[{do:'check',skill:'perception',reason:'Read the clerk',npc:'sela',clue:'keeper-debt'}]);
  r=game.settleRoll(rollCheck(r,r.party[0].id,()=>20) as CampaignRun);
  const all=(after:'player'|'result',run=r)=>campaignTurns(c,run,after).map(t=>t.content).join('\n'),full=all('player'),short=all('result');
  expect(short.length).toBeLessThan(full.length*.6);
  expect(short).toContain(c.scenes.causeway.clues.find(k=>k.id==='keeper-debt')!.truth);
  for(const kept of ['HOW PEOPLE TALK','SECRETS','"do":"attitude"','Locked clues','Sela Marsh',`${party[0].currentHp}/${party[0].maxHp} HP`])expect(short).toContain(kept);
  for(const gone of ['"do":"check"','"do":"cast"','"do":"challenge"','CAN THEY DO IT','YOUR PLANS','Trained:'])expect(short).not.toContain(gone);
  // A look-up answers the player, so it keeps every rule. A private receipt takes no requests at all.
  expect(all('result',{...r,lookup:'bakers'})).toContain('"do":"check"');
  const receipt=all('result',{...r,interpretationReply:true});expect(receipt).toContain('Make no requests');expect(receipt).not.toContain('{"do":');
});
test('only requests that could be granted are described',()=>{
  const r=start(),has=(run:CampaignRun,what:string)=>sent(run).includes(`{"do":"${what}"`);
  for(const w of ['fight','start','cast','attitude','loot','challenge'])expect(has(r,w)).toBe(true);
  expect(has({...r,fightsDone:1},'fight')).toBe(false);expect(has({...r,looted:['lookout-purse']},'loot')).toBe(false);
  expect(has({...r,played:{'race-the-tide':true,'rotten-stair':true,'own:causeway':true}},'start')).toBe(false);
  expect(has({...r,party:[party.find(p=>p.className==='Fighter')!]},'cast')).toBe(false);
  expect(has({...r,clockTurn:r.turn},'advance')).toBe(false);expect(has({...r,clockTurn:r.turn-8},'advance')).toBe(true);
});

test('interpreted scene arrival is automatic and re-entry does not repeat the observation',()=>{
 const roster=structuredClone(party),hero=roster[0];
 hero.feats=[...hero.feats,classifyImportedFeat("That's Odd",'Class',1)];
 const opened=startCampaign(c,roster,'odd');
 expect(opened.interpretationReply).toBe(true);
 expect(opened.observationReply).toEqual([hero.name]);
 expect(opened.log).toEqual(startCampaign(c,party,'odd').log);
 expect(opened.clues).toEqual([]);
 const prompt=campaignTurns(c,opened,'result').at(-1)!.content;
 expect(prompt).toContain('PRIVATE SCENE OBSERVATION');
 expect(prompt).toContain('already established');
 expect(prompt).toContain('meaningfully inform the current situation');
 expect(prompt).toContain('Never invent or embellish');
 expect(prompt).toContain('Do not name or explain the feat');
 expect(prompt).toContain('return only @@[] (no prose)');
 expect(campaignTurns(c,opened,'result').map(t=>t.content).join('\n')).not.toContain("DM Interpreted (narrative only): That's Odd");
 const silent=parseDmReply('@@[]');expect(silent.text).toBe('');expect(silent.requests).toEqual([]);
 const narrated=applyCampaignRequests(c,opened,silent.requests,'result');expect(narrated.interpretationReply).toBe(false);
 expect(narrated.observationReply).toBeUndefined();expect(narrated.log).toEqual(opened.log);
 expect(sent(narrated)).not.toContain('PRIVATE SCENE OBSERVATION');
 expect(sent(narrated)).not.toContain('FIRST VISIT OBSERVATION');
 const exit=c.scenes[opened.scene].exits.find(e=>!(e.needs??[]).length);
 expect(exit).toBeTruthy();
 const moved=applyCampaignRequests(c,narrated,[{do:'travel',scene:exit!.to}],'player');
 expect(moved.scene).toBe(exit!.to);expect(moved.interpretationReply).toBe(true);
 expect(moved.interpretedUses).toHaveLength(2);expect(moved.clues).toEqual([]);
 expect(moved.observationReply).toEqual([hero.name]);
 expect(moved.log.filter(e=>e.kind==='engine').map(e=>e.text).join(' ')).not.toContain('notices what is odd');
 const refused=applyCampaignRequests(c,moved,[{do:'reveal',clue:'invalid'}],'result');
 expect(refused.clues).toEqual([]);expect(refused.refusals).toHaveLength(1);
 const settled=applyCampaignRequests(c,moved,[],'result');
 const returned=applyCampaignRequests(c,{...settled,scene:opened.scene},[{do:'interpret',hero:hero.name,source:'feats:pIHjH1x0AVtiX5Tv'}],'player');
 expect(returned.refusals[0]).toContain('already noticed');
});

test('session pause and restart are persistent and never grant story or character benefits',()=>{
  const old=say(start(),'Search the harbour.');
  expect(sessionOf(old).number).toBe(1);
  expect(sessionRecapTurns(c,old)[0].content).toContain('Search the harbour.');
  const framing={recap:'The party investigated the harbour.',leadOut:'The investigation pauses at the harbour.',leadIn:'You return to the harbour. Will you pursue the investigation or leave?'};
  const ended=endSession(c,old,JSON.stringify(framing));
  expect(sessionOf(ended).recap).toBe(framing.recap);
  expect(sessionOf(ended).leadOut).toBe(framing.leadOut);
  expect(sessionOf(ended).leadIn).toBe(framing.leadIn);
  expect(ended.log.at(-2)).toEqual({kind:'dm',text:framing.leadOut,raw:framing.leadOut});
  expect(ended.notebook.at(-1)?.title).toBe('Session 1 recap');
  expect(ended.party).toBe(old.party);expect(ended.clocks).toBe(old.clocks);
  expect(ended.milestones).toBe(old.milestones);expect(ended.earned).toBe(old.earned);
  expect(endSession(c,ended)).toBe(ended);
  expect(applyCampaignRequests(c,ended,[{do:'rest'}],'player').party).toBe(old.party);
  const resumed=beginNextSession(JSON.parse(JSON.stringify(ended)));
  expect(sessionOf(resumed).number).toBe(2);expect(sessionOf(resumed).recap).toBeUndefined();
  expect(resumed.log.at(-1)).toEqual({kind:'dm',text:framing.leadIn,raw:framing.leadIn});
  expect(resumed.scene).toBe(old.scene);expect(resumed.clues).toEqual(old.clues);
  expect(beginNextSession(resumed)).toBe(resumed);
  expect(sessionRecapTurns(c,say(resumed,'Visit the tavern.'))[0].content).not.toContain('Search the harbour.');
  expect(sessionOf(endSession(c,old)).recap).toContain('Search the harbour.');
  expect(sessionOf(endSession(c,old,'not json')).leadOut).toContain(c.scenes[old.scene].title);
  const invalid=endSession(c,old,JSON.stringify({recap:framing.recap,leadOut:'@@ [{"do":"rest"}]',leadIn:123}));
  expect(sessionOf(invalid).leadOut).not.toContain('@@');expect(sessionOf(invalid).leadIn).toContain(c.scenes[old.scene].title);
  expect(invalid.party).toBe(old.party);
  const legacy={...ended,session:{...sessionOf(ended),leadIn:undefined,leadOut:undefined}};
  expect(beginNextSession(legacy).log.at(-1)?.text).toContain('pick up where we left off');
  const fenced=endSession(c,old,'```json\n'+JSON.stringify(framing)+'\n```');
  expect(sessionOf(fenced).leadIn).toBe(framing.leadIn);
  const checking=applyCampaignRequests(c,old,[{do:'check',skill:'perception',difficulty:'standard',reason:'Search'}],'player');
  expect(checking.pendingCheck).not.toBeNull();expect(canEndSession(checking)).toBe(false);expect(endSession(c,checking)).toBe(checking);
});

test('downtime requires safe, bounded, confirmed time skips and preserves project budget across resume',()=>{
  const story=structuredClone(c);story.scenes['lamp-room'].safe=true;
  const run={...start(),scene:'lamp-room',party:party.map(p=>({...p,currentHp:1}))};
  const offer={do:'downtime',days:3,reason:'Wait for the next boat.',projects:true};
  expect(applyCampaignRequests(story,{...run,scene:'causeway'},[offer],'player').downtime).toBeUndefined();
  expect(applyCampaignRequests(story,run,[{...offer,days:15}],'player').downtime).toBeUndefined();
  expect(applyCampaignRequests(story,run,[offer,{do:'rest'}],'player').downtime).toBeUndefined();
  const pending=applyCampaignRequests(story,run,[offer],'player');
  expect(pending.downtime?.status).toBe('offered');expect(pending.party).toEqual(run.party);
  expect(canEndSession(pending)).toBe(false);
  const declined=settleDowntimeOffer(story,pending,false);
  expect(declined.party).toEqual(run.party);expect(declined.elapsedDays).toBeUndefined();
  const accepted=settleDowntimeOffer(story,pending,true);
  expect(accepted.elapsedDays).toBe(3);expect(accepted.socialDay).toBe(3);
  for(const threat of story.threats??[])if(threat.onRest)expect(accepted.clocks[threat.id]).toBe(Math.min(3,threat.steps.length));
  expect(accepted.downtime?.status).toBe('open');expect(accepted.party.every(p=>p.currentHp>1)).toBe(true);
  expect(settleDowntimeOffer(story,accepted,true)).toBe(accepted);
  expect(accepted.clues).toEqual(run.clues);expect(accepted.earned).toEqual(run.earned);
  const home=syncDowntimeWindow(state,accepted.downtime),pc=home.roster[0];
  expect(getDowntimeBudget(home,pc).remaining).toBe(3);
  expect(prepareDowntimeProject(home,pc.id,'Recovery',1,'')).toBeUndefined();
  const plan=prepareDowntimeProject(home,pc.id,'Research',2,'Investigate shipping records')!;
  const worked=settleDowntimeActivity(home,plan.entry,plan.expectedUsed);
  expect(getDowntimeBudget(worked,worked.roster[0]).remaining).toBe(1);
  expect(syncDowntimeWindow(worked,accepted.downtime)).toBe(worked);
  const resumed=resumeDowntime(accepted,['Investigate shipping records']);
  expect(resumed.log.at(-2)?.text).toBe('Investigate shipping records');
  const closed=syncDowntimeWindow(worked,resumed.downtime);
  expect(getDowntimeBudget(closed,closed.roster[0]).remaining).toBe(0);
  expect(syncDowntimeWindow(closed,accepted.downtime)).toBe(closed);
  expect(resumed.party).toBe(accepted.party);expect(resumed.elapsedDays).toBe(3);
});

const told=(r:CampaignRun,text:string):CampaignRun=>({...r,log:[...r.log,{kind:'dm',text,raw:text}]});
/** One full exchange, through the same door the screen uses. */
const play=(game:ReturnType<typeof campaignGame>,r:CampaignRun,player:string,dm:string,requests:unknown[]=[])=>game.apply(told(say(r,player),dm),requests,'player');
test('the game files events, people and promises without being asked',()=>{
  const game=campaignGame(c,'t');let r=game.fresh(party,'t');
  const offered=/next person you invent: (.*)/.exec(sent(r))![1];
  r=play(game,r,'We promise to bring you back a lantern, Sela. Who is that?','[Sela] "Good."\n[Old Fenn] "Mind the weed."');
  expect(r.notebook.filter(n=>n.kind==='promise')).toHaveLength(1);expect(r.notebook[0].text).toContain('bring you back a lantern');
  expect(Object.values(r.chronicle!.people).filter(p=>p.invented).map(p=>p.name)).toEqual(['Old Fenn']);
  // The stranger keeps the manner they were given, although the offer to the next one has moved on.
  expect(sent(r)).toContain('- Old Fenn. '+offered);
  r=play(game,r,'We ask Fenn about the keeper.','[Fenn] "Ask Sela."',[{do:'check',skill:'perception',reason:'Read the clerk',npc:'sela',clue:'keeper-debt'}]);
  expect(Object.values(r.chronicle!.people).filter(p=>p.invented)).toHaveLength(1);
  r=game.settleRoll(rollCheck(r,r.party[0].id,()=>20) as CampaignRun);
  const kinds=r.chronicle!.deeds.map(d=>d.kind);expect(kinds).toEqual(['check','clue','milestone']);expect(r.chronicle!.deeds[0].who).toContain('sela');
  // Filing twice changes nothing, and saves survive a reload.
  const again=game.apply(JSON.parse(JSON.stringify(r)),[],'result');expect(again.chronicle!.deeds).toEqual(r.chronicle!.deeds);
  expect(play(game,r,'Do you promise to help us?','She nods.').notebook).toHaveLength(1);
  expect(play(game,r,'I swear at the gulls.','They leave.').notebook).toHaveLength(1);
  // Much later and elsewhere, naming somebody brings them and what happened back.
  r=game.apply(r,[{do:'travel',scene:'lamp-room'}],'player');
  for(let i=0;i<12;i++)r=play(game,r,'We wait.','The lamp turns.');
  expect(sent(say(r,'We wait.'))).not.toContain('Read the clerk');
  const later=sent(say(r,'What would Fenn and Sela say?'));
  expect(later).toContain('Old Fenn, last seen at');expect(later).toContain('Read the clerk');expect(later).toContain('last seen at '+c.scenes.causeway.title);
  expect(game.history!(r).join()).not.toContain('Read the clerk');
});
test('an older save gains a record from what its log still shows',()=>{
  const game=campaignGame(c,'t'),{chronicle:_,...old}=start();
  let r=play(game,told(say(old as CampaignRun,'I promise.'),'[Fenn] "Aye."'),'Hello.','[Brannoch] "Aye."');
  expect(Object.values(r.chronicle!.people).map(p=>p.name)).toContain('Fenn');expect(r.notebook).toEqual([]);
  expect(r.chronicle!.upto).toBe(r.log.length);
  for(let i=0;i<40;i++)r=play(game,r,'line '+i,'reply '+i);
  const f=game.foldRecap!(r,'{"notes":[{"kind":"recap","title":"Recap","text":"Much."}]}');
  expect(f.log.length).toBe(80);expect(f.chronicle!.upto).toBe(80);
});
test('play between the last write-up and the visible messages is never lost',()=>{
  const game=campaignGame(c,'t');let r=game.fresh(party,'t');
  r=play(game,r,'We hide the brass key under the third step.','It is hidden.');
  for(let i=0;i<12;i++)r=play(game,r,'We walk on.','The sea is loud.');
  expect(recapTurns(c,r)).toBeNull();expect(sent(r)).toContain('hide the brass key under the third step');
});
test('the game works out the next step and what each clue is for',()=>{
  let r=start();expect(sent(r)).toContain('needs clue keeper-debt, which can be learned here');expect(sent(r)).toContain('Leads to a milestone');
  r={...r,clues:['keeper-debt','safe-path'],milestones:['culprit']};
  expect(nextStep(c,r)?.step).toMatchObject({go:'lamp-room'});
  // A long campaign always has a step until its story is over, and the step never names a clue from elsewhere.
  const marches=readCampaign('the-broken-marches');let run={scene:marches.startScene,clues:[] as string[],milestones:[] as string[]};
  for(let i=0;i<400;i++){
    const next=nextStep(marches,run);if(!next)break;
    if('learn' in next.step){expect(marches.scenes[run.scene].clues.map(k=>k.id)).toContain(next.step.learn);run={...run,clues:[...run.clues,next.step.learn]};}
    else{const go=next.step.go,exit=marches.scenes[run.scene].exits.find(e=>e.to===go)!;expect((exit.needs??[]).every(k=>run.clues.includes(k))).toBe(true);run={...run,scene:go};}
    run={...run,milestones:marches.milestones.filter(m=>m.needs.every(k=>run.clues.includes(k))).map(m=>m.id)};
  }
  expect(run.milestones).toHaveLength(marches.milestones.length);
});
test('plans wait for their moment, and old ones lapse by themselves',()=>{
  const game=campaignGame(c,'t');
  let r=play(game,game.fresh(party,'t'),'Hm.','Hm.',[{do:'plan',horizon:'long',title:'Fenn returns',text:'He wants the key back.',when:'fenn'},{do:'plan',horizon:'medium',title:'Orrin begs',text:'He kneels.',when:'lamp-room'},{do:'plan',horizon:'short',title:'Gulls',text:'They scatter.'}]);
  expect(sent(r)).toContain('- Fenn returns (kept until: fenn)');expect(sent(r)).not.toContain('He wants the key back.');
  expect(sent(say(r,'Is Fenn about?'))).toContain('Due now, if it still fits:\n- Fenn returns: He wants the key back.');
  for(let i=0;i<22;i++)r=play(game,r,'We wait.','Time passes.');
  expect(r.plans.map(p=>p.title)).toEqual(['Fenn returns','Orrin begs']);
  expect(sent({...r,scene:'lamp-room'})).toContain('- Orrin begs: He kneels.');
  expect(sent(r)).toContain('replies without a check');
});
test('a threat nobody has moved for a long time moves when the party arrives somewhere new',()=>{
  const ready={...start(),clues:['safe-path','keeper-debt'],turn:30},go=[{do:'travel',scene:'lamp-room'}];
  expect(applyCampaignRequests(c,ready,go,'player').clocks['hasp-closes-in']).toBe(1);
  expect(applyCampaignRequests(c,{...ready,turn:4},go,'player').clocks['hasp-closes-in']).toBeUndefined();
  expect(applyCampaignRequests(c,{...ready,visited:['causeway','lamp-room']},go,'player').clocks['hasp-closes-in']).toBeUndefined();
});
test('one person keeps one note, and indirect mentions and forgotten threads come back',()=>{
  let b=writeNote([],{kind:'person',title:'Fenn Holt',text:'A fisherman.'},at).book;
  b=writeNote(b,{kind:'person',title:'Old Fenn',text:'Owes the harbour master.'},at).book;expect(b).toHaveLength(1);
  b=writeNote(b,{kind:'person',title:'Anna Holt',text:'His sister.'},at).book;expect(b).toHaveLength(2);
  b=writeNote(b,{kind:'thread',title:'The stolen ledger',text:'Somebody took it from Anna Holt.'},at).book;
  expect(closeNote(b,'ledger','Found.').book[2].open).toBe(false);
  expect(recall(b,{text:'We visit Anna Holt.',present:[],scene:'x',turn:2}).map(n=>n.title)).toContain('The stolen ledger');
  const run={...start(),notebook:b,turn:14};
  expect(sent(run)).toContain('An unfinished matter that could return in passing, only if it fits: The stolen ledger');expect(sent({...run,turn:15})).not.toContain('An unfinished matter');
});
test('text that repeats is sent apart from text that changes, in the same words',()=>{
  const marches=readCampaign('the-broken-marches'),game=campaignGame(marches,'m'),start=game.fresh(party,'m'),there=Object.keys(marches.scenes).filter(id=>id!==start.scene);
  const fixed=(r:CampaignRun,after:'player'|'result'='player')=>game.turns(r,after).filter(t=>t.fixed).map(t=>t.content);
  const [core,sceneStatic,allowed]=fixed(start);
  // Turn 0 (core) stays identical across all scenes and between player and result turns; Turn 1 (scene) stays identical between player and result in the same scene.
  for(const scene of there)expect(fixed({...start,scene})[0]).toBe(core);
  expect(fixed(start,'result')[0]).toBe(core);
  expect(fixed(start,'result')[1]).toBe(sceneStatic);
  expect(new Set(there.map(scene=>fixed({...start,scene})[1])).size).toBeGreaterThan(1);
  expect(new Set(there.map(scene=>fixed({...start,scene})[2])).size).toBeGreaterThan(1);
  expect(core).toContain('SECRETS');expect(core).not.toContain('"do":"travel"');
  // Play never joins the end of the fixed opening turns, whoever spoke first in the window.
  for(const kind of ['player','dm'] as const){
    const log=Array.from({length:3},(_,i)=>kind==='player'?{kind,hero:'Kyra',text:'line '+i}:{kind,text:'line '+i,raw:'line '+i});
    const turns=game.turns({...start,log} as CampaignRun,'player');
    expect(turns.slice(0,3).map(t=>t.content)).toEqual([core,sceneStatic,allowed]);expect(turns.slice(3).some(t=>t.fixed)).toBe(false);expect(turns.at(-1)!.role).toBe('user');
  }
  expect(fixed(start,'result')[2].length).toBeLessThan(allowed.length/2);
});
const marches=readCampaign('the-broken-marches');
const inMarches=(scene:string,more:Partial<CampaignRun>={}):CampaignRun=>({...startCampaign(marches,party,'m'),scene,visited:['welcome',scene],...more});
const decides=(r:CampaignRun,more:Record<string,unknown>,after:'player'|'result'='player')=>applyCampaignRequests(marches,r,[{do:'decide',...more}],after);
const spared={choice:'brann-fate',option:'recruited'};
test('a big decision changes later scenes, and can be taken back',()=>{
  const r=decides(inMarches('tollhouse'),spared);
  expect(r.decisions).toHaveLength(1);expect(r.log.at(-1)!.text).toStartWith('Decision: The party gave Brann Pike a second chance');expect(r.attitudes.brann).toBe('friendly');
  expect(decides(r,{choice:'brann-fate',option:'released'}).refusals[0]).toContain('already decided');
  const later=sceneNow(marches,r,'treaty-escort');
  expect(later.people).toContain('brann');expect(later.opening).toContain('touches two fingers to his hat');
  expect(campaignTurns(marches,{...r,scene:'treaty-escort'},'player').at(-1)!.content).toContain('What the party decided, which stays true:');
  const back=campaignGame(marches,'m').undecide!(r,r.decisions![0].id);
  expect(back.decisions).toEqual([]);expect(back.attitudes.brann).toBe('indifferent');expect(sceneNow(marches,back,'treaty-escort').people).not.toContain('brann');
  const jailed=decides(inMarches('tollhouse'),{choice:'brann-fate',option:'handed-over'});
  expect(sceneNow(marches,jailed,'tollhouse').people).toContain('brann');expect(sceneNow(marches,jailed,'pine-camp').people).not.toContain('brann');expect(sceneNow(marches,jailed,'lanterns').people).toContain('brann');
});
test('the DM cannot decide for people who are not there, or undo a death',()=>{
  expect(decides(inMarches('tollhouse'),{text:'The party betrayed the Marshal.',people:{voss:'dead'}}).refusals[0]).toContain('not here');
  expect(decides(inMarches('tollhouse'),{text:'They let him live.',people:{brann:'happy'}}).decisions).toBeUndefined();
  const dead=decides(inMarches('tollhouse'),{text:'The party killed Brann after he surrendered.',people:{brann:'dead'}});
  expect(decides(dead,{text:'Brann turns out to be alive after all.',people:{brann:'free'}}).refusals[0]).toContain('does not change');
  expect(decides(dead,{text:'The party killed Brann after he had surrendered.'}).refusals[0]).toContain('already recorded');
  // The clue he would have told is still there to be found, and the DM is told how.
  const camp=campaignTurns(marches,{...dead,scene:'pine-camp'},'player').at(-1)!.content;
  expect(camp).toContain('Brann Pike can no longer tell it');expect(camp).toContain('Cannot appear here: Brann Pike (dead)');
  const both=sceneNow(marches,{decisions:[{id:'d1',text:'x',turn:0,scene:'',people:{kargan:'dead'}}]},'grain-road');
  expect(both.opening).toContain('wagon train');expect(both.opening).not.toContain('Kargan');
  const fight={...inMarches('tollhouse'),pendingFight:{id:'f',foes:[{kind:'foe-2',name:'Brann Pike'}],reason:'r',xp:60}};
  const over=(fate:'dead'|'down')=>settleCampaignFight(marches,fight,{victory:true,rounds:2,survivingHp:{},foes:[{id:'x',name:'Brann Pike',fate,hpPercent:0}]} as unknown as Parameters<typeof settleCampaignFight>[2]);
  expect(over('dead').decisions?.[0].people).toEqual({brann:'dead'});expect(over('down').decisions).toBeUndefined();
});
test('a scene settled early counts once and is not played again',()=>{
  const from=inMarches('pine-camp',{clues:['missing-wagon-lead','pine-camp-lead']}),solve={do:'solve',scene:'tollhouse',how:'Brann talked his friends into going home'};
  const won={...from,log:[...from.log,{kind:'engine' as const,tone:'good' as const,text:'Merisiel rolls Diplomacy: success.'},{kind:'dm' as const,text:'It works.',raw:''}]};
  expect(applyCampaignRequests(marches,from,[solve],'result').solved).toBeUndefined();
  expect(applyCampaignRequests(marches,won,[solve],'player').solved).toBeUndefined();
  expect(campaignTurns(marches,{...won,log:won.log.slice(0,-1)},'result')[2].content).toContain('"do":"solve"');
  const r=applyCampaignRequests(marches,won,[solve],'result');
  expect(r.solved).toEqual({tollhouse:'Brann talked his friends into going home'});expect(r.clues).toContain('tollhouse-lead');expect(r.clues).not.toContain('tollhouse-ledger');
  expect(sceneNow(marches,r,'pine-camp').exits.map(e=>e.to)).toContain('lanterns');expect(worldOf(marches,{...r,scene:'tollhouse'}).maxFights).toBe(0);
  expect(applyCampaignRequests(marches,r,[solve],'result').refusals).toHaveLength(1);
  const travel={do:'travel',scene:'lanterns'};
  const arrived=applyCampaignRequests(marches,r,[travel],'player');
  expect(arrived.scene).toBe('lanterns');
  const leg=(from:string,to:string)=>routeMinutes(r,marches.scenes[from].exits.find(e=>e.to===to)!);
  expect(liveSeconds(arrived)-liveSeconds(r)).toBe(60*(leg('pine-camp','tollhouse')+leg('tollhouse','lanterns')));
  const locked={...r,clues:r.clues.filter(k=>k!=='pine-camp-lead')};
  expect(applyCampaignRequests(marches,locked,[travel],'player').scene).toBe('pine-camp');
});
test('the checker finds choices that lead nowhere',()=>{
  expect(checkCampaign(marches).errors).toEqual([]);
  const broken=structuredClone(marches);broken.scenes['treaty-escort'].exits.find(e=>e.to==='free-accord')!.if=['choice:brann-fate=recruited'];
  expect(checkCampaign(broken).errors.join()).toContain('With "brann-fate=released"');
  broken.scenes.welcome.variants=[{if:['choice:nothing'],setting:'x'}];
  expect(checkCampaign(broken).errors.join()).toContain('unknown condition "choice:nothing"');
});
test('prewritten gating, authored encounters, explicit npcId, clue DCs/skills/cover, factions, improvLevel and direct travel/rest work end to end',()=>{
  const story=structuredClone(c);
  story.improvLevel='strict';
  story.factions=[{id:'harbour',name:'Harbour Watch',start:0}];
  story.threats=[...(story.threats??[]),{id:'watch-alert',title:'Watch Alert',steps:['Bells ring.','Gates shut.'],stoppedBy:['safe-path'],onFight:true}];
  story.scenes.causeway.foes!.lookout.npcId='sela';
  story.scenes.causeway.encounters=[{id:'dock-ambush',title:'Dockside Ambush',when:'When the lookouts spring out.',foes:[{kind:'lookout',name:'Hooded Watcher',npcId:'sela',count:2}],toTheDeath:true}];
  story.scenes.causeway.variants=[{if:['won:causeway'],setting:'The causeway is quiet now.'}];
  story.scenes.causeway.clues[0].cover='Sela insists the ledger is just routine harbour tallies.';
  story.scenes.causeway.clues[0].skills=['perception','diplomacy'];
  story.scenes.causeway.clues[0].dc=16;
  story.scenes.causeway.clues[0].trained=false;
  story.scenes.causeway.clues[1].passiveActivity='Search';
  story.scenes.causeway.clues[1].dc=1; // Guaranteed passive discovery for a Searching hero.
  expect(checkCampaign(story).errors).toEqual([]);

  // Passive Search discovery fires on entry for a Searching hero.
  const searchParty=party.map((p,i)=>i===0?{...p,explorationActivity:'Search' as const}:p);
  const entered=startCampaign(story,searchParty,'prewritten');
  expect(entered.clues).toContain('safe-path');
  expect(entered.factions).toEqual({harbour:0});

  // Strict improvLevel omits stranger speech; locked clue shows cover and allowed skills; authored encounter is listed.
  const prompt=campaignTurns(story,entered,'player').map(t=>t.content).join('\n');
  expect(prompt).toContain('Follow the authored adventure closely');
  expect(prompt).not.toContain('The next person you invent:');
  expect(prompt).toContain('(appears: Sela insists the ledger is just routine harbour tallies.)');
  expect(prompt).toContain('[skills: perception/diplomacy]');
  expect(prompt).toContain('Encounter dock-ambush ("Dockside Ambush")');
  expect(prompt).toContain('Factions: Harbour Watch (harbour: indifferent)');

  // Disallowed skill for a clue is refused; allowed skill uses fixed authored DC 16.
  const wrongSkill=applyCampaignRequests(story,entered,[{do:'check',skill:'athletics',difficulty:'easy',clue:'keeper-debt',reason:'Force it'}],'player');
  expect(wrongSkill.pendingCheck).toBeNull();expect(wrongSkill.refusals[0]).toContain('requires one of: perception, diplomacy');
  const rightSkill=applyCampaignRequests(story,entered,[{do:'check',skill:'perception',difficulty:'easy',clue:'keeper-debt',reason:'Inspect ledger'}],'player');
  expect(rightSkill.pendingCheck?.dc).toBe(16);

  // Authored encounter expands roster, links explicit npcId on death even under a title name, and ticks onFight threat.
  const fighting=applyCampaignRequests(story,entered,[{do:'fight',encounter:'dock-ambush',reason:'Ambush'}],'player');
  expect(fighting.pendingFight?.toTheDeath).toBe(true);
  expect(fighting.pendingFight?.foes).toHaveLength(2);
  expect(fighting.pendingFight?.foes[0].npcId).toBe('sela');
  const afterFight=settleCampaignFight(story,fighting,{victory:true,rounds:2,survivingHp:{},foes:[{id:`${fighting.pendingFight!.id}-foe-1`,name:'Hooded Watcher',fate:'dead',hpPercent:0}]} as unknown as Parameters<typeof settleCampaignFight>[2]);
  expect(afterFight.decisions?.some(d=>d.people?.sela==='dead')).toBe(true);
  expect(sceneNow(story,afterFight,'causeway').setting).toContain('The causeway is quiet now.');
  // watch-alert was stopped by safe-path; verify an unstopped onFight threat ticks.
  const unstoppedFight=settleCampaignFight(story,{...fighting,clues:[]},{victory:true,rounds:2,survivingHp:{},foes:[]} as unknown as Parameters<typeof settleCampaignFight>[2]);
  expect(unstoppedFight.clocks['watch-alert']).toBe(1);

  // Faction reputation request shifts standing and updates holds('faction:harbour=friendly').
  const repUp=applyCampaignRequests(story,entered,[{do:'reputation',faction:'harbour',change:1}],'player');
  expect(repUp.factions?.harbour).toBe(1);
  expect(repUp.log.at(-1)?.text).toContain('Harbour Watch is now friendly');

  // Direct UI travel and safe rest bypass LLM turns cleanly.
  const game=campaignGame(story,'prewritten');
  expect(game.openExits!(entered).map(e=>e.to)).toContain('lamp-room');
  const moved=game.travelDirect!(entered,'lamp-room');
  expect(moved.scene).toBe('lamp-room');
  // Canon-safe earlier-clue retrieval: safe-path is referenced by causeway->lamp-room; if lamp-room needs a clue it always appears.
  const hurt={...moved,party:moved.party.map(p=>({...p,currentHp:1}))};
  const rested=game.restInSafety!(hurt);
  expect(rested.elapsedDays).toBe(1);
  expect(rested.party.every(p=>p.currentHp>1)).toBe(true);

  // Prompt section telemetry and pickTurns throttling.
  const secs=game.promptSections!(entered,'player');
  expect(secs.core).toBeGreaterThan(0);expect(secs.scene).toBeGreaterThan(0);expect(secs.total).toBeGreaterThan(secs.core);
  let deepRun:CampaignRun={...entered,memory:'deep',notebook:Array.from({length:9},(_,i)=>({id:'n'+i,kind:'fact' as const,title:'Note '+i,text:'Detail '+i,tags:['dock'],weight:1 as const,open:false,scene:'causeway',turn:i}))};
  deepRun=say(deepRun,'Check the dock');
  expect(pickTurns(story,deepRun)).not.toBeNull();
  deepRun=foldPick(deepRun,'["n0","n1"]');
  // Same scene, same words within 2 turns -> throttled (no extra AI call).
  expect(pickTurns(story,say(deepRun,'Check the dock'))).toBeNull();
  // New noun -> refreshes pick.
  expect(pickTurns(story,say(deepRun,'Ask about the lighthouse'))).not.toBeNull();
});

const goblin='Goblin Warrior',ask=(story:typeof c,run:CampaignRun,more:Record<string,unknown>)=>applyCampaignRequests(story,run,[{do:'fight',reason:'Trouble',...more}],'player');
const wilds=(more:Partial<(typeof c.scenes)[string]>={})=>{
  const story=structuredClone(c),{map,foes,encounters,maxFights,...bare}=story.scenes.causeway;
  story.scenes.causeway={...bare,...more};
  return story;
};
test('the DM may move a fight to another battle map, by id or in its own words',()=>{
  const game=campaignGame(c,'maps'),foes=['cutthroat','lookout'];
  const fightOn=(map?:string)=>{const run=ask(c,start(),{foes,...(map?{map}:{})}),fight=run.pendingFight;return {run,fight,built:fight?game.buildFight(run,fight,1):null};};
  const usual=fightOn();
  expect(usual.fight?.mapId).toBe(c.scenes.causeway.map);
  for(const [words,id] of [['staple-moonlit-graveyard','staple-moonlit-graveyard'],['sewers','staple-city-sewers-junction'],['the royal throne room','staple-royal-throne-room'],['spider cave','staple3-spider-webbed-cavern']]){
    const {run,fight,built}=fightOn(words),source=mapLibrary().get(id)!;
    expect(fight?.mapId,words).toBe(id);
    expect(built!.backgroundMapUrl).toBe(source.backgroundMapUrl);
    expect(built!.terrainTiles).toEqual(source.terrainTiles);
    expect(game.image(run)).toBe(source.backgroundMapUrl!);
  }
  const lost=fightOn('purple zeppelin');
  expect(lost.fight).toBeNull();
  expect(lost.run.refusals.join()).toContain('No battle map matches "purple zeppelin"');
  // A fight saved before maps could be chosen uses the scene's own; one whose map has gone still opens.
  const {mapId,...older}=usual.fight!;
  expect(game.buildFight(usual.run,older,1).backgroundMapUrl).toBe(usual.built!.backgroundMapUrl);
  expect(game.buildFight(usual.run,{...older,mapId:'gone'},1).backgroundMapUrl).toBe(usual.built!.backgroundMapUrl);
  // Twelve foes at most, on any map.
  expect(ask(c,start(),{foes:Array.from({length:13},(_,i)=>({creature:goblin,name:'Gob '+i}))}).pendingFight).toBeNull();
});
test('the DM may field bestiary creatures, and the fight comes back to the story in full',()=>{
  const id=bestiaryFoe({creature:goblin},1)!.id,world=worldOf(c,start());
  expect(bestiaryFoe({creature:'goblin warriors'},1)?.id).toBe(id);
  expect(bestiaryFoe({compendiumId:id},1)?.name).toBe(goblin);
  expect(bestiaryFoe({compendiumId:id},9)).toBeUndefined();
  // Creatures the battle map cannot run are never offered, by name or by id.
  const idle=searchCreatures({minLevel:1,maxLevel:9}).find(x=>!hasSupportedCombatAction(x)&&searchCreatures({query:x.name}).length===1)!;
  expect(idle).toBeTruthy();
  expect(bestiaryFoe({compendiumId:idle.id},idle.level)).toBeUndefined();
  expect(bestiaryFoe({creature:idle.name},idle.level)?.id).not.toBe(idle.id);

  // The scene's own foes come first, whichever key names them.
  const mixed=ask(c,start(),{foes:[{creature:'lookout'},{creature:goblin,name:'Snik'},{creature:goblin},{compendiumId:id},{creature:'Ancient Zorblax'}]});
  expect(mixed.pendingFight!.foes).toEqual([{kind:'lookout'},{kind:id,compendiumId:id,creatureName:goblin,name:'Snik'},...[1,2].map(()=>({kind:id,compendiumId:id,creatureName:goblin}))]);
  expect(mixed.refusals.join()).toContain('Ancient Zorblax');
  expect(foeSummary(world,mixed.pendingFight!.foes)).toBe('Lookout, Snik, Goblin Warrior ×2');

  // Budget: a level 1 foe is 40 XP, so 90 XP keeps two of five; the pack thins out instead of turning into smugglers.
  const wolf=bestiaryFoe({creature:'Wolf'},1)!;
  expect(wolf.level).toBe(1);
  const pack=ask(c,start(),{foes:Array(5).fill({creature:'Wolf'})});
  expect(pack.pendingFight!.foes).toEqual(Array(2).fill({kind:wolf.id,compendiumId:wolf.id,creatureName:'Wolf'}));
  expect(pack.pendingFight!.xp).toBe(80);
  expect(ask(c,start(),{foes:Array.from({length:5},(_,i)=>({creature:'Wolf',name:'Fang '+i}))}).refusals.join()).toContain('exceeds the party budget');
  expect(ask(c,start(),{foes:[{creature:goblin}]}).refusals.join()).toContain('No tactical fight needed');
  expect(ask(c,start(),{foes:[{creature:'Ancient Zorblax'}]}).refusals.join()).toContain('no creature of level -1 to 5');

  // Out to the battle map and back.
  const game=campaignGame(c,'beasts'),fight=mixed.pendingFight!,built=game.buildFight(reload(mixed),fight,1);
  expect(built.enemies.map(e=>e.name)).toEqual(['Lookout','Snik','Goblin Warrior 2','Goblin Warrior 3']);
  expect(built.enemies.slice(1).every(e=>e.compendiumId===id&&e.maxHp>0)).toBe(true);
  const hurt=mixed.party[0],payload={victory:true,rounds:4,survivingHp:{[hurt.id]:3},foes:[
    {id:`${fight.id}-foe-1`,name:'Lookout',fate:'unconscious',hpPercent:0},{id:`${fight.id}-foe-2`,name:'Snik',fate:'dead',hpPercent:0},{id:`${fight.id}-foe-3`,name:'Goblin Warrior 2',fate:'dead',hpPercent:0},
  ]} as unknown as Parameters<typeof game.settleFight>[1];
  const after=game.settleFight(reload(mixed),payload);
  expect(after.pendingFight).toBeNull();expect(after.fightsDone).toBe(1);expect(after.won).toContain('causeway');
  expect(after.party.find(p=>p.id===hurt.id)!.currentHp).toBe(3);
  const told=game.turns(after,'result').map(t=>t.content).join('\n');
  expect(told).toContain('[Engine] The party won the fight against Lookout, Snik, Goblin Warrior, Goblin Warrior in 4 rounds.');
  expect(told).toContain('Killed: Snik, Goblin Warrior 2.');expect(told).toContain('Knocked out, alive: Lookout.');
  const beaten=game.settleFight(reload(mixed),{...payload,victory:false,foes:[]});
  expect(beaten.log.some(e=>e.kind==='engine'&&e.text.startsWith('The party lost the fight against Lookout, Snik'))).toBe(true);
});
test('a fight over budget ends as close to it as its foes allow',()=>{
  const world=worldOf(c,start()),xp=(foes:Parameters<typeof fitBudget>[1])=>worldFoesXp(world,foes,1);
  const pick=(name:string,named?:string)=>{const x=bestiaryFoe({creature:name},1)!;return {kind:x.id,compendiumId:x.id,creatureName:x.name,...(named?{name:named}:{})};};
  const wolf=pick('Wolf'),gob=pick(goblin),big=bestiaryFoe({creature:'undead'},3)!,giant={kind:big.id,compendiumId:big.id,creatureName:big.name};
  expect([xp([wolf]),xp([gob]),xp([giant])]).toEqual([40,20,80]);
  // 80 is as near to 90 as these come. The giant alone is worth that too, but this keeps more of what was asked for.
  expect(fitBudget(world,[giant,wolf,gob,gob],1,90)).toEqual([wolf,gob,gob]);
  expect(xp(fitBudget(world,[wolf,wolf,gob,giant],1,120))).toBe(120);
  // A named foe stays, and the rest is fitted around it.
  const boss={...giant,name:'Old Bones'};
  expect(fitBudget(world,[wolf,gob,boss,gob],1,120)).toEqual([gob,boss,gob]);
  // Nothing is touched when the fight already fits.
  expect(fitBudget(world,[wolf,gob],1,90)).toEqual([wolf,gob]);
  // Twelve at once still works, and the map has room for them.
  const horde=ask(c,start(),{foes:Array(12).fill(goblin),dangerous:true,climax:true}).pendingFight!;
  expect(horde.foes).toHaveLength(8);expect(horde.xp).toBe(160);
});
test('trouble can break out where the author planned none',()=>{
  const story=wilds({place:'Old market square',tags:['market']}),run=startCampaign(story,party,'wild');
  const prompt=campaignTurns(story,run,'player').map(t=>t.content);
  expect(prompt.join('\n')).toContain('"map":"id or setting keywords"');
  expect(prompt.at(-1)).toContain('the scene lists none of its own. For unplanned trouble you may also name other PF2e creatures of level -1 to 5');
  const pending=ask(story,run,{foes:Array(3).fill(goblin)});
  expect(pending.pendingFight?.mapId,pending.refusals.join()).toBe('staple-town-market-square');
  const game=campaignGame(story,'wild');
  // Played out on the real engine, and told to the DM from what happened there.
  const built=game.buildFight(pending,pending.pendingFight!,1);
  expect(built.enemies).toHaveLength(3);
  const sim=simulateEncounter(state,structuredClone(battleParty(pending)),built,[],3,30,liveSeconds(pending));
  expect(['victory','defeat']).toContain(sim.status);
  const result=sim.settlement!,after=game.settleFight(pending,result);
  expect(after.party.map(p=>p.currentHp)).toEqual(pending.party.map(p=>Math.max(1,Math.min(p.maxHp,result.survivingHp[p.id]??p.currentHp))));
  const told=campaignTurns(story,after,'result').map(t=>t.content).join('\n');
  expect(told).toContain(`[Engine] The party ${result.victory?'won':'lost'} the fight against Goblin Warrior, Goblin Warrior, Goblin Warrior`);
  // One unplanned fight in a scene, unless the author allows more.
  expect(ask(story,after,{foes:Array(3).fill(goblin)}).refusals.join()).toContain('no room for another fight');
  // Nothing in the place or tags points to a map, so a plain one serves.
  const nowhere=wilds({place:'Xyzzy',tags:[]});
  expect(ask(nowhere,startCampaign(nowhere,party,'x'),{foes:Array(3).fill(goblin)}).pendingFight?.mapId).toBe('staple3-open-plains-road');
});
test('strict campaigns keep to their authored fights, and maxFights 0 rules fighting out',()=>{
  const strict=structuredClone(c);strict.improvLevel='strict';
  const run=startCampaign(strict,party,'strict'),foes=['cutthroat','lookout'];
  const prompt=campaignTurns(strict,run,'player').map(t=>t.content).join('\n');
  for(const gone of ['"map":"id or setting keywords"','For unplanned trouble'])expect(prompt).not.toContain(gone);
  const moved=ask(strict,run,{foes,map:'sewers'});
  expect(moved.pendingFight).toBeNull();expect(moved.refusals.join()).toContain('The battle map is fixed');
  const beast=ask(strict,run,{foes:Array(3).fill({creature:goblin})});
  expect(beast.pendingFight).toBeNull();expect(beast.refusals.join()).toContain('needs foes from the list');
  expect(ask(strict,run,{foes}).pendingFight?.mapId).toBe(strict.scenes.causeway.map);
  const empty=wilds();empty.improvLevel='strict';
  expect(worldOf(empty,{scene:'causeway'}).maxFights).toBe(0);
  for(const peaceful of [wilds({maxFights:0}),(()=>{const s=structuredClone(c);s.scenes.causeway.maxFights=0;return s;})()]){
    const calm=startCampaign(peaceful,party,'calm'),tried=ask(peaceful,calm,{foes:Array(3).fill(goblin),map:'sewers'});
    expect(tried.pendingFight).toBeNull();expect(tried.refusals.join()).toContain('no room for another fight');
    expect(campaignTurns(peaceful,calm,'player').at(-1)!.content).toContain('Foes you may use: none');
  }
});

test('engine slash commands run locally without entering AI prompts or chronicle',()=>{
  const game=campaignGame(c,'slash-test');
  let run=start();
  const basePrompt=campaignTurns(c,run,'player').map(t=>t.content).join('\n');
  const baseDeeds=run.chronicle?.deeds.length??0;

  expect(isSlashCommand('/help')).toBe(true);
  expect(isSlashCommand('hello')).toBe(false);

  // /help and /status append local engine entries and never leak into the AI prompt or chronicle.
  const helped=runSlashCommand('/help',{game,state:run,purse:'24 gp · 0 in the vault'});
  expect(helped.handled).toBe(true);
  run=helped.state;
  const lastHelp=run.log.at(-1);
  expect(lastHelp?.kind==='engine'&&lastHelp.local).toBe(true);
  expect(lastHelp?.text).toContain('Engine slash commands run locally');
  expect(lastHelp?.text).toContain('/tasks');

  const statused=runSlashCommand('/status',{game,state:run,purse:'24 gp · 0 in the vault'});
  run=statused.state;
  expect(run.log.at(-1)?.text).toContain('24 gp · 0 in the vault');
  expect(run.log.at(-1)?.text).toContain(run.party[0].name);

  // Prompt sent to AI is completely unchanged by local slash replies.
  expect(campaignTurns(c,run,'player').map(t=>t.content).join('\n')).toBe(basePrompt);
  expect(run.chronicle?.deeds.length??0).toBe(baseDeeds);

  // /remind saves a pinned open reminder, /tasks lists it, and /done closes it.
  run=runSlashCommand('/remind Ask Sela about the lantern oil',{game,state:run}).state;
  expect(run.notebook.some(n=>n.pinned&&n.open&&n.text.includes('lantern oil'))).toBe(true);
  run=runSlashCommand('/tasks',{game,state:run}).state;
  expect(run.log.at(-1)?.text).toContain('lantern oil');
  run=runSlashCommand('/done 1',{game,state:run}).state;
  expect(run.notebook.every(n=>!n.open&&!n.pinned)).toBe(true);

  // /npcs and /exits report current scene people and open routes.
  run=runSlashCommand('/npcs',{game,state:run}).state;
  expect(run.log.at(-1)?.text).toContain('People here:');
  run=runSlashCommand('/exits',{game,state:run}).state;
  expect(run.log.at(-1)?.text).toContain('Open exits:');

  // /explore updates a hero's exploration activity locally.
  const firstHero=run.party[0].name;
  run=runSlashCommand(`/explore ${firstHero} Search`,{game,state:run}).state;
  expect(run.party[0].explorationActivity).toBe('Search');
  expect(run.log.at(-1)?.text).toContain(`${firstHero} is now set to Search`);

  // /wait and /rest reject outside safe scenes; /wait advances time in a safe scene.
  const unsafeWait=runSlashCommand('/wait 10',{game,state:run}).state;
  expect(unsafeWait.log.at(-1)?.text).toContain('safe scene');
  const safeStory=structuredClone(c);
  safeStory.scenes[c.startScene].safe=true;
  const safeGame=campaignGame(safeStory,'slash-safe');
  let safeRun=startCampaign(safeStory,party,'slash-safe');
  safeRun=runSlashCommand('/wait 1h',{game:safeGame,state:safeRun}).state;
  expect(safeRun.restClock?.minutesSinceDailyPrep).toBe(60);
  safeRun=runSlashCommand('/rest',{game:safeGame,state:safeRun}).state;
  expect(safeRun.elapsedDays).toBe(1);

  // /go travels directly via an open exit.
  const beforeScene=run.scene;
  const open=game.openExits!(run);
  if(open.length){
    run=runSlashCommand('/go 1',{game,state:run}).state;
    expect(run.scene).not.toBe(beforeScene);
  }

  // Unknown commands fail locally instead of falling through to the AI.
  const bad=runSlashCommand('/nonexistent',{game,state:run});
  expect(bad.handled).toBe(true);
  expect(bad.state.log.at(-1)?.text).toContain('Unknown command "/nonexistent"');

  // Campaign-custom slash commands plug into /help and execute cleanly.
  const customGame={
    ...game,
    slashCommands:()=>[{name:'campus',usage:'/campus',summary:'Show Magaambya branch standing.',run:(_args:string,{state:s}:{state:CampaignRun})=>({state:s,reply:'Cascade Bearers L2'})}],
  };
  const customHelp=runSlashCommand('/help',{game:customGame,state:run}).state;
  expect(customHelp.log.at(-1)?.text).toContain('/campus');
  const customOut=runSlashCommand('/campus',{game:customGame,state:run}).state;
  expect(customOut.log.at(-1)?.text).toContain('Cascade Bearers L2');
});

test('Sunbough Book 1 Live DM preserves printed AP encounters, Campus Hub subsystems, AI awareness, and slash commands',()=>{
  const sb=readCampaign('sunbough-book1');
  const checked=checkCampaign(sb);
  expect(checked.errors).toEqual([]);

  // All 20 printed Book 1 encounters are wired via authoredEncounterId.
  const wired=new Set(Object.values(sb.scenes).flatMap(s=>(s.encounters??[]).map(e=>e.authoredEncounterId).filter(Boolean)));
  expect(wired.size).toBe(SUNBOUGH_BOOK1_ENCOUNTERS.length);
  for(const spec of SUNBOUGH_BOOK1_ENCOUNTERS)expect(wired.has(spec.id)).toBe(true);

  // Module inherits both Live DM and Sunbough Campus Hub subsystems + combined state lifecycle.
  const mod=liveModule(sb);
  expect(mod.customModes?.map(m=>m.id)).toEqual(['live-dm','campus-hub']);
  expect(mod.subsystems?.map(s=>s.id)).toEqual(['academia','peer-bonds','campus-life']);
  expect(mod.stateLifecycle).toBeDefined();
  const init=mod.stateLifecycle!.createInitialState();
  expect(mod.stateLifecycle!.validateState(init)).toBe(true);

  // Populate live SunboughApState (enrolled branch, mask, House Approach, peer bond, Silver Chiming Bell).
  const sbState=init as unknown as SunboughApState;
  const hero0=party[0];
  const populated:SunboughApState={
    ...sbState,
    activeHouseApproach:'cascade-weavers',
    activeFieldPartnerId:'kess-bonewhisper',
    characters:{
      ...sbState.characters,
      [hero0.id]:{
        characterId:hero0.id,primaryBranch:'cascade-weavers',secondaryBranch:'chroniclers-hearth',
        primaryLevel:2,secondaryLevel:1,primaryStarred:false,secondaryStarred:false,
        remedialSkipNext:false,cramFatiguePending:false,cramFatiguedToday:false,
        perquisiteCompleted:true,rank:'initiate',grantedMilestones:[],
        spiritMask:{motif:'Owl of the Banyan',craftedAtMonth:2,dailyUsed:false,tier:1},
      },
    },
    peers:{
      ...sbState.peers,
      'kess-bonewhisper':{peerId:'kess-bonewhisper',attitude:'Friendly',completedFavorIds:['favor-lost-hen'],advantageUnlocked:true,specialtyUnlocked:false},
    },
  };
  const campaign={
    ...createCampaignState(sb.id),
    roster:[...party],
    activePartyIds:party.map(p=>p.id),
    apModuleState:populated,
    vaultItems:[{id:'bell-1',name:SILVER_CHIMING_BELL,gpValue:4,description:'Silver bell',originSession:1}],
  };
  const game=campaignGame(sb,'sb-live-test',()=>campaign);
  let run=game.fresh(party,'sb-run');

  // Prompt tail carries compact read-only campus state without polluting Turn 0/1.
  const turns=game.turns(run,'player');
  const tail=turns.at(-1)!.content;
  expect(tail).toContain('MAGAAMBYA CAMPUS STATE');
  expect(tail).toContain('Cascade Bearers L2');
  expect(tail).toContain('Owl of the Banyan');
  expect(tail).toContain('Kess Bonewhisper (Friendly, favor done)');
  expect(tail).toContain(SILVER_CHIMING_BELL);
  expect(turns[0].content).not.toContain('Owl of the Banyan');

  // Custom slash commands (/campus, /branches, /peers) appear in /help and run locally.
  const helpOut=runSlashCommand('/help',{game,state:run}).state;
  expect(helpOut.log.at(-1)?.text).toContain('/campus');
  expect(helpOut.log.at(-1)?.text).toContain('/branches');
  expect(helpOut.log.at(-1)?.text).toContain('/peers');
  const branchOut=runSlashCommand('/branches',{game,state:run}).state;
  expect(branchOut.log.at(-1)?.text).toContain('Cascade Bearers L2');
  expect(branchOut.log.at(-1)?.text).toContain('Owl of the Banyan');
  const peerOut=runSlashCommand('/peers',{game,state:run}).state;
  expect(peerOut.log.at(-1)?.text).toContain('Kess Bonewhisper');
  expect(peerOut.log.at(-1)?.text).toContain('favor done');

  // Storage Barn printed encounter compiles exact objectives + Silver Chiming Bell DC reduction + House Approach buffs.
  const barnRun={...run,scene:'storage-barn'};
  const barnPending=applyCampaignRequests(sb,barnRun,[{do:'fight',encounter:'storage-barn-gremlins',reason:'Gremlins scatter traps'}],'player');
  expect(barnPending.pendingFight?.authoredEncounterId).toBe('sunbough-b1-storage-barn');
  const barnBuilt=game.buildFight(barnPending,barnPending.pendingFight!,1);
  expect(barnBuilt.id).toBe(barnPending.pendingFight!.id);
  const rattleObj=barnBuilt.objectives?.find(o=>o.id==='rattle-gremlins');
  expect(rattleObj).toBeDefined();
  expect(rattleObj!.dc).toBe(14); // 16 base - 2 from Silver Chiming Bell
  expect(barnBuilt.partyStartingConditions?.[hero0.id]?.length).toBeGreaterThan(0);

  // Welcome Walk climax printed encounter automatically brings in allied NPCs (welcomeWalkAllies).
  const l3Party=party.map(p=>({...p,level:3}));
  const walkRun={...run,party:l3Party,scene:'welcome-walk',clues:[...run.clues,'stone-ghost-stopped']};
  const walkPending=applyCampaignRequests(sb,walkRun,[{do:'fight',encounter:'welcome-walk-griffons',reason:'Griffons dive on Welcome Walk'}],'player');
  expect(walkPending.pendingFight?.authoredEncounterId).toBe('sunbough-b1-welcome-griffons');
  const walkBuilt=game.buildFight(walkPending,walkPending.pendingFight!,3);
  expect(walkBuilt.id).toBe(walkPending.pendingFight!.id);
  expect((walkBuilt.guests??[]).length).toBeGreaterThan(0);

  // Trivial printed bout (Starday First Bout) is allowed to run rather than skipped as trivial.
  const l2Party=party.map(p=>({...p,level:2}));
  const boutRun={...run,party:l2Party,scene:'starday-green'};
  const boutPending=applyCampaignRequests(sb,boutRun,[{do:'fight',encounter:'starday-bout-1',reason:'First bout begins'}],'player');
  expect(boutPending.pendingFight?.authoredEncounterId).toBe('sunbough-b1-starday-arena');
});
