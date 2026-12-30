// @ts-expect-error Bun supplies this module at run time.
import {expect,test} from 'bun:test';
import {createCampaignState} from '../src/data/campaigns/factory';
import {readCampaign} from '../scripts/live-campaign';
import {applyCampaignRequests,buildCampaignFight,campaignTurns,checkCampaign,foldRecap,recapTurns,settleCampaignRoll,startCampaign,type CampaignRun} from '../src/lib/liveDm/campaign';
import {rollCheck} from '../src/lib/liveDm/referee';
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
  ],'player',party);
  expect(r.notebook.length).toBe(2);
  const quiet=sent(say(r,'We listen to the wind.')),fenn=sent(say(r,'Does Sela know Fenn?'));
  expect(quiet).not.toContain('rye');expect(fenn).toContain('promised Fenn');expect(fenn).not.toContain('rye');
  r=applyCampaignRequests(c,say(r,'Remember the bakers?'),[{do:'recall',query:'bakers'}],'player',party);
  expect(r.lookup).toBe('bakers');expect(sent(r)).toContain('feuding over rye');
  expect(applyCampaignRequests(c,r,[{do:'recall',query:'again'}],'result',party).lookup).toBeNull();
});
test('a big notebook stays small on the wire',()=>{
  let book:Notebook=[];for(let i=0;i<400;i++)book=writeNote(book,{title:'Person '+i+' harbour',text:'Someone at the harbour. '.repeat(12),tags:['harbour','n'+i]},{scene:'x',turn:i}).book;
  const got=recall(book,{text:'the harbour',present:[],scene:'x',turn:400});
  expect(got.length).toBeGreaterThan(0);expect(got.length).toBeLessThanOrEqual(10);expect(got.reduce((n,x)=>n+x.text.length+x.title.length,0)).toBeLessThanOrEqual(3200);
});
test('notes update by title, close, and are still found later',()=>{
  let b=writeNote([],{kind:'thread',title:'The missing key',text:'Lost.',tags:['key']},at).book;
  b=writeNote(b,{kind:'thread',title:'The missing key',text:'Seen in the cellar.',tags:['cellar']},at).book;
  expect(b).toHaveLength(1);expect(b[0].tags).toContain('key');expect(b[0].tags).toContain('cellar');
  b=closeNote(b,'The missing key','Found.').book;expect(b[0].open).toBe(false);expect(search(b,'keys')[0].text).toContain('Found');
});
test('travel, secrets and milestones are the engine\'s to give',()=>{
  let r=start();expect(sent(r)).not.toContain('payments from Hasp');
  expect(applyCampaignRequests(c,r,[{do:'travel',scene:'nowhere'},{do:'rest'},{do:'finish'}],'player',party).refusals).toHaveLength(3);
  r=applyCampaignRequests(c,r,[{do:'check',skill:'perception',clue:'keeper-debt'}],'player',party);
  r=settleCampaignRoll(c,rollCheck(r,r.party[0].id,()=>20) as CampaignRun);
  expect(r.milestones).toEqual(['culprit']);
  r=applyCampaignRequests(c,r,[{do:'travel',scene:'lamp-room'}],'player',party);
  expect(r.scene).toBe('lamp-room');expect(r.log.at(-1)!.text).toContain('Four minutes');
  expect(sent(say(r,'We know about Hasp and your daughter, Orrin.'))).toContain('holds his daughter');
  expect(applyCampaignRequests(c,r,[{do:'finish',summary:'Done'}],'player',party).finished).toBe('Done');
});
test('old play is written up and trimmed, and a bad write-up loses nothing',()=>{
  let r=start();for(let i=0;i<120;i++)r=say(r,'line '+i);
  expect(recapTurns(c,r)).not.toBeNull();expect(foldRecap(r,'sorry')).toBe(r);
  const f=foldRecap(r,'Here: [{"kind":"recap","title":"Recap: the causeway","text":"They crossed.","tags":["causeway"]}]');
  expect(f.notebook).toHaveLength(1);expect(f.log).toHaveLength(80);expect(f.log.at(-1)!.text).toBe('line 119');expect(recapTurns(c,f)).toBeNull();
});
test('a borrowed map hosts a working fight',()=>{
  const r=applyCampaignRequests(c,start(),[{do:'fight',foes:['cutthroat','cutthroat','lookout'],reason:'Ambush'}],'player',party);
  expect(r.pendingFight!.xp).toBeLessThanOrEqual(90);
  const e=buildCampaignFight(c,'causeway','x',r.pendingFight!.foes,1,'Ambush');
  expect(['victory','defeat']).toContain(simulateEncounter(state,structuredClone(party),e,[],3,30).status);
},60000);
