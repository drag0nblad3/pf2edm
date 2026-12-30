// @ts-expect-error Bun supplies this module at run time.
import {expect,test} from 'bun:test';
import {createCampaignState} from '../src/data/campaigns/factory';
import {readCampaign} from '../scripts/live-campaign';
import {applyCampaignRequests,buildCampaignFight,campaignTurns,checkCampaign,earnedLevel,foldPick,foldRecap,pickTurns,recapTurns,settleCampaignRoll,startCampaign,type CampaignRun} from '../src/lib/liveDm/campaign';
import {rollCheck} from '../src/lib/liveDm/referee';
import {flagLevels,giftNamed,improvisedBudget,payRewards} from '../src/lib/liveDm/rewards';
import {liveModule} from '../src/lib/liveDm/register';
import {registerAdventurePathModule} from '../src/lib/campaigns/apFramework/registry';
import {closeNote,recall,search,writeNote,type Notebook} from '../src/lib/liveDm/notebook';
import {simulateEncounter} from '../scripts/campaign-sim/encounter';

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
test('a borrowed map hosts a working fight',()=>{
  const r=applyCampaignRequests(c,start(),[{do:'fight',foes:['cutthroat','cutthroat','lookout'],reason:'Ambush'}],'player');
  expect(r.pendingFight!.xp).toBeLessThanOrEqual(90);
  const e=buildCampaignFight(c,'causeway','x',r.pendingFight!.foes,1,'Ambush');
  expect(['victory','defeat']).toContain(simulateEncounter(state,structuredClone(party),e,[],3,30).status);
},60000);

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
