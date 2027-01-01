import {battleParty} from '../src/lib/liveDm/effects';
import {advanceLiveTime,liveSeconds,recoveryClock,recoverLive} from '../src/lib/liveDm/recovery';
// @ts-expect-error Bun supplies this module at run time.
import {expect,test} from 'bun:test';
import {createCampaignState} from '../src/data/campaigns/factory';
import {registerBuiltInAdventurePaths} from '../src/data/campaigns/registerBuiltInAdventurePaths';
import {readCampaign} from '../scripts/live-campaign';
import { waitInSafety,resolveJourney,routeMinutes,applyCampaignRequests, beginNextSession, canEndSession, endSession, sessionOf, sessionRecapTurns, settleDowntimeOffer, resumeDowntime, buildCampaignFight, campaignTurns, checkCampaign, earnedLevel, foldPick, foldRecap, pickTurns, recapTurns, settleActivity, settleCampaignRoll, declineActivity, startCampaign, worldOf, type CampaignRun, mapLibrary } from '../src/lib/liveDm/campaign';
import {getDowntimeBudget,prepareDowntimeProject,settleDowntimeActivity} from '../src/lib/campaignDowntime';
import {rollCheck} from '../src/lib/liveDm/referee';
import {purposeOf,purposeRepairPending,PURPOSE_WITHIN} from '../src/lib/liveDm/pacing';
import {campaignGame} from '../src/lib/liveDm/campaignGame';
import {parseDmReply} from '../src/lib/liveDm/dmPrompt';
import {LIVE_CAMPAIGN_PORTRAITS} from '../src/lib/liveDm/portraitCatalog';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {flagLevels,giftNamed,improvisedBudget,payRewards,syncDowntimeWindow} from '../src/lib/liveDm/rewards';
import {liveModule} from '../src/lib/liveDm/register';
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
      const tooMany={...fight,foes:['foe-2',{kind:'foe-1',name:'Fang'}]};
      expect(game.apply(run,[tooMany],'player').pendingFight).toBeNull();
      expect(game.turns(run,'player').at(-1)!.content).not.toContain('foe-1 (Wolf');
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
  r=foldRecap(two,r,'{"notes":[{"kind":"chapter","title":"Chapter: The Dark Minute","text":"All that happened.","tags":["hasp"]}],"plans":[]}');
  expect(recapTurns(two,r)).toBeNull();expect(campaignTurns(two,r,'player').at(-1)!.content).toContain('All that happened.');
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


test('local purposes are due within three player exchanges, independently of plot nudges',()=>{
  let r=start();
  const tail=(run:CampaignRun,after:'player'|'result'='player')=>campaignTurns(c,run,after).at(-1)!.content;
  const dm=(run:CampaignRun,text:string):CampaignRun=>({...run,log:[...run.log,{kind:'dm',text,raw:text}]});
  expect(PURPOSE_WITHIN).toBe(3);
  for(let n=1;n<=2;n++){
    r=say(r,'Look around.');
    expect(tail(r)).toContain(`Local purpose not yet recorded (${n}/3`);
    r=applyCampaignRequests(c,r,[],'player');
    r=applyCampaignRequests(c,r,[],'result');
    expect(purposeOf(r).prompts).toBe(n);
  }
  r=JSON.parse(JSON.stringify(r));
  expect(tail(say(r,'Look around some more.'))).toContain('Local purpose DUE NOW');
  expect(tail(r,'result')).not.toContain('Local purpose DUE NOW');
  const invisible=applyCampaignRequests(c,say(r,'Look around more.'),[{do:'purpose',text:'Find the secret that has not been communicated'}],'player');
  expect(purposeOf(invisible).active).toBeUndefined();expect(invisible.refusals.join()).toContain('visible in this scene');
  expect(purposeRepairPending(invisible)).toBe(true);expect(campaignGame(c,'test').wantsFollowUp?.(invisible)).toBe(true);expect(tail(invisible,'result')).toContain('Perform only the local purpose correction');
  const corrected=applyCampaignRequests(c,dm(invisible,'Find a safe route across the causeway.'),[{do:'purpose',text:'Find a safe route across the causeway'},{do:'rest'}],'result');
  expect(purposeOf(corrected).active).toBe('Find a safe route across the causeway');
  expect(corrected.party).toBe(invisible.party);expect(corrected.elapsedDays).toBe(invisible.elapsedDays);
  expect(corrected.refusals.join()).toContain('narration only');expect(purposeRepairPending(corrected)).toBe(false);expect(campaignGame(c,'test').wantsFollowUp?.(corrected)).toBe(false);
  const failedCorrection=applyCampaignRequests(c,invisible,[],'result');
  expect(purposeRepairPending(failedCorrection)).toBe(false);
  expect(purposeRepairPending(applyCampaignRequests(c,say(failedCorrection,'Still looking.'),[],'player'))).toBe(false);
  const text='Find a safe route across the causeway';
  r=applyCampaignRequests(c,dm(r,'You could '+text.toLowerCase()+' before deciding what to do at the lighthouse.'),[{do:'purpose',text}],'player');
  expect(purposeOf(r).active).toBe(text);expect(tail(r)).toContain('Local purpose already communicated');
  for(let n=0;n<8;n++)r=applyCampaignRequests(c,say(r,'We keep exploring.'),[],'player');
  expect(tail(r)).not.toContain('Local purpose DUE NOW');expect(purposeOf(r).prompts).toBe(0);
  const closed=applyCampaignRequests(c,dm(r,'The party has decided to abandon that route.'),[{do:'purpose',done:true}],'player');
  expect(purposeOf(closed)).toMatchObject({scene:r.scene,prompts:0,previous:text});
  expect(tail(closed)).toContain('Prior purpose no longer active');
  const repeated=applyCampaignRequests(c,closed,[{do:'purpose',text}],'player');
  expect(purposeOf(repeated).active).toBeUndefined();
  let waiting=closed;
  for(let n=0;n<2;n++)waiting=applyCampaignRequests(c,say(waiting,'What else is here?'),[],'player');
  expect(tail(waiting)).toContain('Local purpose DUE NOW');
  const nextText='Ask Sela what she knows about the lighthouse';
  const changed=applyCampaignRequests(c,dm(r,nextText),[{do:'purpose',done:true,text:nextText}],'player');
  expect(purposeOf(changed).active).toBe(nextText);
  expect(changed.party).toBe(r.party);expect(changed.earned).toEqual(r.earned);expect(changed.clues).toEqual(r.clues);
  const milestone=applyCampaignRequests(c,{...changed,clues:c.milestones[0].needs},[],'player');
  expect(milestone.milestones).toContain(c.milestones[0].id);
  expect(purposeOf(milestone).active).toBeUndefined();expect(purposeOf(milestone).previous).toBe(nextText);
  expect(purposeOf(milestone).prompts).toBe(0);
  const arrived=applyCampaignRequests(c,{...changed,clues:['safe-path','keeper-debt']},[{do:'travel',scene:'lamp-room'}],'player');
  expect(arrived.scene).toBe('lamp-room');expect(purposeOf(arrived).active).toBeUndefined();
  expect(purposeOf(arrived).prompts).toBe(0);
  const stale=applyCampaignRequests(c,arrived,[{do:'purpose',text:nextText}],'player');
  expect(purposeOf(stale).active).toBeUndefined();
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
