import {startEncounter} from '../src/lib/rules/integration/encounterStart';
// @ts-expect-error Bun supplies this module at run time.
import {expect,test} from 'bun:test';
import {TAVERN_GAME} from '../src/lib/liveDm/liveGame';
import {searchCreatures} from '../src/lib/bestiary';
import {createCampaignState} from '../src/data/campaigns/factory';
import {OPENING,TAVERN_WORLD,TAVERN_TILES,buildTavernFight,type FoePick} from '../src/lib/liveDm/tavernStory';
import {battleParty,checkParty,liveEffects} from '../src/lib/liveDm/effects';
import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {liveSeconds,advanceLiveTime,recoveryDetails,recoveryOptions,recoveryClock,recoverLive,sleepLive} from '../src/lib/liveDm/recovery';
import {treatWoundsCooldown} from '../src/lib/restTracking';
import {quietLine,settleFight,fightBudget,fightOptions,applyDmRequests,newTavern,rollCheck,settleRoll,liveCheckModifier,type TavernState} from '../src/lib/liveDm/referee';
import {recordUsage,dmTurns,parseDmReply,proseLines,proseOf} from '../src/lib/liveDm/dmPrompt';
import {failureMessage} from '../src/lib/liveDm/connection';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {canChooseActivity,chooseActivity} from '../src/lib/liveDm/liveGame';
import {HOLD_ROUNDS,aftermathNote,readStakes,withStakes} from '../src/lib/liveDm/stakes';
import {applyObjectiveAttempt,objectiveAttemptIssue,rollObjective} from '../src/lib/combatObjectives';
import {encounterOutcome} from '../src/lib/rules/combat/encounterOutcome';
import {foeOutcomes,settleEncounter} from '../src/lib/rules/integration/encounterSettlement';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {challengeAidModifier} from '../src/lib/campaigns/challengeAid';
import {aiders,bestRoller,liveCheckStat} from '../src/lib/liveDm/referee';
import {lookupCreature} from '../src/lib/bestiary';
import {exploringParty} from '../src/lib/rules/exploration/standingEffects';
import {encounterScoutFacts} from '../src/lib/rules/combat/encounterExplorationSetup';
import {heroLine} from '../src/lib/liveDm/feasibility';
import {queueSceneNotices,finishCoercion} from '../src/lib/liveDm/socialInterpretation';
import {simulateEncounter} from '../scripts/campaign-sim/encounter';

const campaign=createCampaignState(),party=campaign.roster.filter(p=>campaign.activePartyIds.includes(p.id));
const start=()=>newTavern(party,OPENING,'t');
const win=(s:TavernState)=>settleRoll(rollCheck(s,s.party[0].id,()=>20));

test('the DM cannot hand out secrets, goodwill or endings',()=>{
  const s=applyDmRequests(start(),[{do:'reveal',clue:'tonight'},{do:'reveal',clue:'fear'},{do:'attitude',npc:'maren',change:3},{do:'attitude',npc:'pell',change:1},{do:'finish',summary:'x'},{do:'gold',amount:900}],'player');
  expect(s.clues).toEqual([]);expect(s.attitudes.maren).toBe('indifferent');expect(s.finished).toBeNull();expect(s.refusals.length).toBe(6);
});
test('locked answers never reach the DM, opened ones do',()=>{
  const locked=dmTurns(start(),'player').map(t=>t.content).join();
  expect(locked).not.toContain('is alive in the cellar');expect(locked).not.toContain('Merry Constance');
  const s=win(applyDmRequests(start(),[{do:'check',skill:'perception',difficulty:'easy',clue:'fear',npc:'maren'}],'player'));
  expect(s.clues).toEqual(['fear']);expect(dmTurns(s,'result').map(t=>t.content).join()).toContain('keeps glancing');
});
test('a successful check earns one or two steps of goodwill',()=>{
  let s=win(applyDmRequests(start(),[{do:'check',skill:'diplomacy',npc:'maren'}],'player'));
  s=applyDmRequests(s,[{do:'attitude',npc:'maren',change:1},{do:'attitude',npc:'hasp',change:1}],'result');
  expect(s.attitudes.maren).toBe('friendly');expect(s.attitudes.hasp).toBe('unfriendly');
  expect(applyDmRequests(s,[{do:'reveal',clue:'fear'}],'player').clues).toEqual(['fear']);
});
test('a failed approach stays failed, and a clue cannot be made easier',()=>{
  let s=applyDmRequests(start(),[{do:'check',skill:'society',difficulty:'easy',clue:'salvage'}],'player');
  expect(s.pendingCheck!.dc).toBe(15);
  s=settleRoll(rollCheck(s,s.party[0].id,()=>1));
  expect(applyDmRequests(s,[{do:'check',skill:'society',clue:'salvage'}],'player').pendingCheck).toBeNull();
  expect(applyDmRequests(s,[{do:'check',skill:'deception',clue:'salvage'}],'player').pendingCheck).not.toBeNull();
});
test('fights are held to the budget',()=>{
  const s=applyDmRequests(start(),[{do:'fight',foes:Array(9).fill({kind:'bosun'})}],'player');
  expect(s.pendingFight!.xp).toBeLessThanOrEqual(90);
  expect(applyDmRequests(start(),[{do:'fight',foes:['pirate','pirate','pirate']}],'player').pendingFight!.foes.map(f=>f.kind)).toEqual(['pirate','dockhand']);
  expect(applyDmRequests(start(),[{do:'fight',foes:['dragon']}],'player').pendingFight).toBeNull();
});
test('a scene with no affordable foe or only zero-XP opposition never starts a battle',()=>{
  const foe=searchCreatures({minLevel:7,maxLevel:7,limit:1})[0];
  const world={...TAVERN_WORLD,weakest:'solo',foes:{solo:{id:foe.id,name:foe.name}}};
  const ask=(level:number,dangerous:boolean)=>{
    const s=start();
    s.party=s.party.map(p=>({...p,level}));
    return applyDmRequests(s,[{do:'fight',foes:['solo'],dangerous}],'player',world);
  };
  for(const result of [ask(1,true),ask(4,false),ask(12,false)]){
    expect(result.pendingFight).toBeNull();
    expect(result.fightsDone).toBe(0);
    expect(result.clues).toEqual([]);
    expect(result.refusals).toHaveLength(1);
  }
  expect(ask(4,true).pendingFight?.xp).toBe(120);
  expect(ask(11,false).pendingFight).toBeNull();
});
test('Live DM encounter boundaries scale, awards stay normalized and the level ceiling is independent',()=>{
  const setup=(size:number,level:number,count=1,dangerous=true,climax=true)=>{
    const s=start(),foe=searchCreatures({minLevel:level,maxLevel:level,limit:1})[0];
    s.party=Array.from({length:size},(_,i)=>({...s.party[0],id:String(i),level:1}));
    const world={...TAVERN_WORLD,weakest:'solo',foes:{solo:{id:foe.id,name:foe.name}}};
    const result=applyDmRequests(s,[{do:'fight',foes:Array(count).fill('solo'),dangerous,climax}],'player',world);
    return {fight:result.pendingFight,options:fightOptions(world,s.party)};
  };
  expect(fightBudget(4)).toEqual({low:60,normal:90,severe:120,extreme:160});
  expect(setup(4,1).fight).toBeNull();
  expect(setup(4,2).fight?.xp).toBe(60);
  expect(setup(4,5,1,true,false).fight).toBeNull();
  expect(setup(4,5,1,false,true).fight).toBeNull();
  expect(setup(4,5).fight?.xp).toBe(160);
  expect(setup(4,3,3).fight?.foes).toHaveLength(2);
  expect(setup(3,1).fight?.xp).toBe(60);
  expect(setup(3,4).fight?.xp).toBe(160);
  expect(setup(3,5).fight).toBeNull();
  expect(setup(5,2).fight).toBeNull();
  expect(setup(5,3).fight?.xp).toBe(60);
  expect(setup(5,1,5).fight?.xp).toBe(160);
  expect(setup(5,7)).toEqual({fight:null,options:'none in range'});
});
test('targeted social rolls use the present NPC defense and respect authored clue floors',()=>{
  const s=start(),world={...TAVERN_WORLD,npcs:TAVERN_WORLD.npcs.map(n=>({...n,willDc:19,perceptionDc:12}))};
  const ask=(action:string,skill:string,npc='maren',clue?:string)=>applyDmRequests(s,[{do:'check',action,skill,npc,clue,difficulty:'easy',dc:1}],'player',world).pendingCheck;
  expect(ask('lie','deception')?.dc).toBe(12);
  expect(ask('make-impression','diplomacy')?.dc).toBe(19);
  expect(ask('coerce','intimidation')?.dc).toBe(19);
  expect(ask('lie','deception','absent')).toBeNull();
  s.attitudes.maren='friendly';
  expect(ask('lie','deception','maren','salvage')?.dc).toBe(15);
  expect(ask('other','diplomacy','maren','salvage')?.dc).toBe(17);
});
test('Perception only uses the requested action context',()=>{
  for(const action of ['seek','sense-motive','unknown',undefined]){
    const s=applyDmRequests(start(),[{do:'check',skill:'perception',action}],'player');
    const rolled=rollCheck(s,s.party[0].id,()=>10);
    expect(rolled.lastRoll!.check.perceptionAction).toBe(action==='unknown'?undefined:action);
  }
});
test('oversized groups cannot silently replace named opponents',()=>{
  const s=applyDmRequests(start(),[{do:'fight',foes:[{kind:'bosun',name:'Captain'},{kind:'bosun',name:'Mate'}]}],'player');
  expect(s.pendingFight).toBeNull();
});
test('usage keeps old totals and separates replies from housekeeping without storing prose',()=>{
  const s={...start(),calls:3,chars:120};
  const input=[{role:'user' as const,content:'secret'}];
  for(const kind of ['player','recap','player'] as const)Object.assign(s,recordUsage(s,kind,input,'ok'));
  expect(s.calls).toBe(6);
  expect(s.chars).toBe(144);
  expect(s.usage).toEqual({player:{calls:2,input:12,output:4},recap:{calls:1,input:6,output:2}});
});
test('counts from the service add up apart from our own estimate',()=>{
  const s=start(),turns=[{role:'user' as const,content:'secret'}];
  Object.assign(s,recordUsage(s,'player',turns,'ok',{input:6000,cached:0,output:300,marks:'sent'}));
  Object.assign(s,recordUsage(s,'result',turns,'ok',{input:3000,cached:1200,output:200,marks:'sent'}));
  Object.assign(s,recordUsage(s,'recap',turns,'ok'));
  expect(s.reported).toEqual({calls:2,input:9000,cached:1200,output:500,last:{input:3000,cached:1200},marks:'sent'});
});
test('replies parse while streaming and when malformed',()=>{
  const raw='Rain.\n[Maren Tull] "Hm."\n@@ [{"do":"note","text":"a"}]';
  expect(proseOf('Rain.\n@')).toBe('Rain.');expect(parseDmReply(raw).requests).toHaveLength(1);expect(parseDmReply(raw).text).not.toContain('@@');
  expect(parseDmReply('Hi\n@@ [{oops').problem).toBeTruthy();expect(parseDmReply('Hi\n@@ ```json\n[{"do":"note"}]\n```').requests).toHaveLength(1);
  expect(proseLines(raw)[1].speaker).toBe('Maren Tull');
});
test('conversations always end on the player side and stay bounded',()=>{
  let s=start();for(let i=0;i<60;i++)s={...s,log:[...s.log,{kind:'player',hero:'A',text:'x'},{kind:'dm',text:'y',raw:'y'}]};
  const turns=dmTurns(s,'player');expect(turns[0].role).toBe('user');expect(turns.at(-1)!.role).toBe('user');expect(turns.length).toBeLessThan(32);
});
test('bar fights play to an end on the tavern map',()=>{
  const blocked=new Set(TAVERN_TILES.filter(t=>t.terrain!=='open').map(t=>t.x+','+t.y));
  const sets:FoePick[][]=[[{kind:'pirate'},{kind:'commoner' as never}].slice(0,1) as FoePick[],[{kind:'dockhand'},{kind:'dockhand'}],[{kind:'guard'}],[{kind:'bandit'}],[{kind:'bruiser'}],[{kind:'bosun'}]];
  const seen:Record<string,number>={};
  for(const foes of sets)for(const seed of [1,2,3]){
    const e=buildTavernFight('x',foes,1,'r');
    for(const p of [...e.pcSpawns,...e.enemies.map(x=>({x:x.spawnX,y:x.spawnY}))])expect(blocked.has(p.x+','+p.y)).toBe(false);
    const run=simulateEncounter(campaign,structuredClone(party),e,[],seed,20);seen[run.status]=(seen[run.status]??0)+1;
    if(run.status==='blocked')throw Error(foes[0].kind+': '+run.reason);
  }
  console.log(seen);
},120000);
test('the DM may point to the plot only now and then',()=>{
  const after=(n:number)=>{let s=start();for(let i=0;i<n;i++)s={...s,log:[...s.log,{kind:'player',hero:'A',text:'x'},{kind:'dm',text:'y',raw:'y'}]};return dmTurns(s,'player').at(-1)!.content;};
  const allowed=Array.from({length:19},(_,n)=>n).filter(n=>after(n).includes('you may slip in'));
  expect(allowed).toEqual([6,12,18]);expect(after(1)).toContain('not in this reply');
  expect(dmTurns(start(),'player')[0].content).toContain('WHO LEADS');
});
test('the DM is told what each hero can do, and what they have left',()=>{
  const s=start(),kyra=s.party.find(p=>p.name==='Kyra')!;
  kyra.consumables=kyra.consumables.map(c=>c.name==='Minor Healing Potion'?{...c,usedThisSession:c.quantity}:c);
  s.log=[...s.log,{kind:'player',hero:'The party',text:'Kyra, Ezren and Merisiel get ready.'}];
  const sent=dmTurns(s,'player').at(-1)!.content,line=sent.slice(sent.indexOf('- Kyra'),sent.indexOf('- Ezren'));
  expect(line).toContain('Medicine +');expect(line).toContain('Kelish');expect(line).toContain('Heal (rank 1, ×');
  expect(line).toContain('Healer’s Toolkit');expect(line).not.toContain('Minor Healing Potion');expect(sent).toContain('Thieves’ Toolkit');
  const ezren=sent.slice(sent.indexOf('- Ezren'));expect(ezren).toMatch(/prepared: [^;]*Force Barrage/);expect(ezren).toMatch(/known but not ready today: [^\n]*Fear/);
  for(const part of ['CAN THEY DO IT?','LIMITS.','TIME.'])expect(dmTurns(s,'player')[0].content).toContain(part);
});
test('only heroes in play send their full sheet; the rest send highlights',()=>{
  const sheets=(text:string,hero='The party')=>{const s=start();s.log=[...s.log,{kind:'player',hero,text}];const sent=dmTurns(s,'player').at(-1)!.content;return Object.fromEntries(s.party.map(p=>{const from=sent.indexOf('- '+p.name+',');return [p.name,sent.slice(from,sent.indexOf('\n- ',from))];}));};
  const full=(text:string,hero?:string)=>Object.entries(sheets(text,hero)).filter(([,t])=>!t.split('\n')[0].includes('[highlights]')).map(([n])=>n);
  expect(full('We talk to the baker.')).toEqual([]);expect(full('I climb the wall.','Valeros')).toEqual(['Valeros']);expect(full('Merisiel slips inside.')).toEqual(['Merisiel']);
  // Something only the full sheet tells about brings it back, whoever is meant.
  expect(full('Somebody reads a spell of fear from a book.')).toContain('Ezren');
  const {Kyra,Merisiel}=sheets('We talk to the baker.');
  for(const part of ['16/16 HP','Medicine +7','Kelish','Heal','Healer’s Toolkit'])expect(Kyra).toContain(part);
  expect(Merisiel).toContain('low-light vision');expect(Merisiel).toContain('Thieves’ Toolkit');expect(Merisiel).not.toContain('Torch');
  const quiet=dmTurns(start(),'player').at(-1)!.content;expect(quiet).toContain('Never say they lack something');
  // Who acted a message ago is still in play.
  const s=start();s.log=[...s.log,{kind:'player',hero:'Valeros',text:'I lean on the bar.'},{kind:'dm',text:'It creaks.',raw:'It creaks.'},{kind:'player',hero:'The party',text:'And then?'}];
  const sent=dmTurns(s,'player').at(-1)!.content;expect(sent).toMatch(/- Valeros[^\n]*\n  Trained:/);
});
test('the game itself tells a plain failed search, and nothing that matters more',()=>{
  const failed=(request:object,die=5)=>{const s=applyDmRequests(start(),[{do:'check',difficulty:'hard',...request}],'player');return quietLine(rollCheck(s,s.party[0].id,()=>die));};
  expect(failed({skill:'perception',action:'seek'})).toMatch(/^Valeros /);expect(failed({skill:'perception',action:'sense-motive',npc:'maren'})).toMatch(/^Valeros /);
  // A critical failure, a success, a check with consequences, or no roll at all still goes to the DM.
  for(const line of [failed({skill:'perception',action:'seek'},1),failed({skill:'perception',action:'seek'},20),failed({skill:'perception'}),failed({skill:'athletics'}),quietLine(start())])expect(line).toBeUndefined();
});
test('ordinary checks need a playable roller, including on incomplete sheets',()=>{
  const s=start(),pc=s.party[0],ask=(skill:string)=>applyDmRequests(s,[{do:'check',skill}],'player');
  s.party=s.party.map(p=>({...p,currentHp:0}));
  for(const skill of ['perception','society']){
    const refused=ask(skill);
    expect(refused.pendingCheck).toBeNull();
    expect(refused.refusals[0]).toContain('Nobody can roll');
    expect(refused.tried).toEqual([]);
  }
  const incomplete=structuredClone(pc);
  Reflect.deleteProperty(incomplete.skills,'society');
  s.party=[incomplete];
  expect(ask('society').pendingCheck).toBeNull();
  expect(rollCheck(ask('perception'),pc.id,()=>10).lastRoll?.heroId).toBe(pc.id);
  s.party=[incomplete,...party.filter(p=>p.id!==pc.id)];
  const ready=ask('society');
  expect(rollCheck(ready,pc.id,()=>10)).toBe(ready);
  expect(rollCheck(ready,s.party[1].id,()=>10).lastRoll?.heroId).toBe(s.party[1].id);
});
test('a check that needs training is only for trained heroes',()=>{
  const ask={do:'check',skill:'thievery',trained:true,hero:'Valeros'},s=applyDmRequests(start(),[ask],'player'),has=(n:string)=>s.party.find(p=>p.name===n)!;
  expect(s.pendingCheck).toMatchObject({trained:true});expect(s.pendingCheck!.heroId).toBeUndefined();
  expect(rollCheck(s,has('Valeros').id,()=>20)).toBe(s);expect(rollCheck(s,has('Merisiel').id,()=>20).lastRoll!.degree).toContain('uccess');
  const none=start();none.party=none.party.filter(p=>p.name!=='Merisiel').map(p=>({...p,skills:{...p.skills,thievery:{...p.skills.thievery,profRank:0 as const}}}));
  const no=applyDmRequests(none,[ask],'player');expect(no.pendingCheck).toBeNull();expect(no.log.at(-1)!.text).toContain('trained in Thievery');
});
const hero=(s:TavernState,n:string)=>s.party.find(p=>p.name===n)!;
const act=(s:TavernState,r:object,after:'player'|'result'='player')=>applyDmRequests(s,[r],after,undefined,()=>4);
const hurt=()=>{const s=start();hero(s,'Valeros').currentHp=5;return s;};
test('multi-patient treatment validates the whole group and applies one Assurance check',()=>{
  const s=start(),medic=hero(s,'Kyra'),a=hero(s,'Valeros'),b=hero(s,'Ezren'),c=hero(s,'Merisiel');
  medic.level=6;medic.skills.medicine={...medic.skills.medicine,profRank:4};
  for(const p of [a,b,c]){p.maxHp=60;p.currentHp=10;p.persistentConditions=[{name:'Wounded',value:1}];}
  const one={kind:'treat' as const,actor:medic.id,target:a.id};
  const pair={...one,additional:[b.id],assured:true};
  expect(recoverLive(s,{...one,assured:true})).toBe(s);
  expect(recoverLive(s,{...pair,assured:false})).toBe(s);
  medic.feats.push(classifyImportedFeat('Ward Medic','Skill',2),classifyImportedFeat('Assurance (Medicine)','Skill',1));
  expect(recoveryDetails(s,one)).toMatchObject({capacity:2,fixed:20});
  expect(recoverLive(s,{...pair,additional:[a.id]})).toBe(s);
  expect(recoverLive(s,{...pair,additional:[b.id,c.id]})).toBe(s);
  expect(recoverLive(s,{...pair,additional:['missing']})).toBe(s);
  const treated=recoverLive(s,pair);
  expect(liveSeconds(treated)).toBe(600);
  expect(treated.log.at(-1)?.text).toContain('Assurance');
  for(const p of [a,b]){
    expect(hero(treated,p.name).currentHp).toBeGreaterThan(20);
    expect(hero(treated,p.name).persistentConditions).toEqual([]);
    expect(treatWoundsCooldown(recoveryClock(treated),p.id)).toBe(50);
  }
  expect(recoverLive(treated,{...pair,target:c.id})).toBe(treated);
  expect(treatWoundsCooldown(recoveryClock(treated),c.id)).toBe(0);
});
test('Aeonbound: no toolkit is needed, and a failed treatment gets one step better once a day',()=>{
  const s=start(),medic=hero(s,'Kyra'),val=hero(s,'Valeros'),ez=hero(s,'Ezren'),real=Math.random;
  for(const p of [val,ez]){p.maxHp=60;p.currentHp=30;}
  ez.ancestry='Human';ez.heritage='Nephilim';ez.level=5;ez.feats.push({...classifyImportedFeat('Aeonbound','Ancestry',1),slot:'Ancestry'});
  for(const p of s.party){p.equipment=p.equipment.filter(e=>!/heal/i.test(e));p.inventory=p.inventory?.filter(i=>!/heal/i.test(i.name));}
  const kind=(state:TavernState)=>recoveryOptions(state).filter(o=>o.choice.kind==='treat').map(o=>o.choice.target);
  expect([...new Set(kind(s))]).toEqual([ez.id]);
  const choice={kind:'treat' as const,actor:medic.id,target:ez.id};
  try{
    Math.random=()=>0;
    const treated=recoverLive(s,choice),spent=hero(treated,'Ezren').daily,again=recoverLive({...s,party:s.party.map(p=>p.id===ez.id?{...p,daily:spent}:p)},choice);
    expect(hero(treated,'Ezren').daily?.ancestryUses).toEqual(['Aeonbound']);
    expect(treated.log.at(-1)?.text).toContain('Aeonbound');
    expect(hero(treated,'Ezren').currentHp).toBe(30);
    expect(again.log.at(-1)?.text).toContain('Treat Wounds on Ezren');
    expect(again.log.at(-1)?.text).not.toContain('Aeonbound');
  }finally{Math.random=real;}
});
test('a rest heals heroes whose surroundings suit them, on top of treatment, and sunlight heals a conrasu once a day',()=>{
  const s=start(),kyra=hero(s,'Kyra'),val=hero(s,'Valeros'),ez=hero(s,'Ezren');
  for(const p of [val,ez]){p.level=9;p.attributes={...p.attributes,con:3};p.maxHp=100;p.currentHp=10;}
  val.feats.push(classifyImportedFeat('Nodal Healing','Ancestry',9),classifyImportedFeat('Solar Rejuvenation','Ancestry',9));
  ez.ancestry='Conrasu';ez.heritage='Rite of Passage';
  const sun=recoveryOptions(s).find(o=>o.choice.kind==='sun')!,light=recoveryOptions(s).find(o=>o.choice.kind==='sunlight')!;
  expect(sun.label).toContain('Valeros');expect(light.label).toContain('5d8');
  expect(recoveryOptions(s).some(o=>o.choice.kind==='water')).toBe(false);
  expect(hero(recoverLive(s),'Valeros').currentHp).toBe(22);
  expect(hero(recoverLive(s,sun.choice),'Valeros').currentHp).toBe(34);
  const mended=recoverLive(s,light.choice);
  expect(hero(mended,'Ezren').currentHp).toBeGreaterThanOrEqual(15);expect(liveSeconds(mended)).toBe(600);
  expect(recoverLive(mended,light.choice)).toBe(mended);
  kyra.level=6;kyra.skills.medicine={...kyra.skills.medicine,profRank:4};
  kyra.feats.push(classifyImportedFeat('Assurance (Medicine)','Skill',1));
  val.persistentConditions=[{name:'Wounded',value:1}];
  const treated=recoverLive(s,{kind:'treat',actor:kyra.id,target:val.id,assured:true});
  expect(hero(treated,'Valeros').currentHp).toBeGreaterThan(33);
  expect(hero(treated,'Valeros').persistentConditions).toEqual([]);
});
test('repair Assurance requires the correct owned skill and cannot add patients',()=>{
  const s=start(),v=hero(s,'Valeros');
  v.shield!.currentHp=1;v.level=6;
  const repair={kind:'repair' as const,actor:v.id,target:v.id,assured:true};
  v.feats.push(classifyImportedFeat('Assurance (Medicine)','Skill',1));
  expect(recoverLive(s,repair)).toBe(s);
  v.feats.push(classifyImportedFeat('Assurance (Crafting)','Skill',1));
  expect(recoverLive(s,{...repair,additional:[v.id]})).toBe(s);
  const done=recoverLive(s,repair);
  expect(hero(done,'Valeros').shield!.currentHp).toBeGreaterThan(1);
  expect(done.log.at(-1)?.text).toContain('Assurance');
});
test('combat effects retain recipient and deadline through saves, checks and the next encounter',()=>{
  const s=start(),v=hero(s,'Valeros'),k=hero(s,'Kyra');
  const def:CompiledEffectDefinition={source:{id:'spell:portable-check',name:'Portable check',kind:'spell',origin:'test'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},
    members:[{id:'spell:portable-check/rule:0',kind:'modifier',selectors:['perception'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false}]};
  const state=activateCompiledEffect(emptyCompiledEffects(),def,{id:'portable-check',originId:'comb-pc-'+k.id,recipientId:'comb-pc-'+v.id,clock:{kind:'elapsed',nowSeconds:0}});
  const fight=act(s,{do:'fight',foes:['pirate']});
  const result=settleFight(fight,{victory:true,rounds:2,survivingHp:{},compiledEffectsByPc:{[v.id]:{settledAtSeconds:12,state}}} as Parameters<typeof settleFight>[1]);
  const restored:TavernState=JSON.parse(JSON.stringify(result));
  const check=act(restored,{do:'check',skill:'perception'});
  const projected=checkParty(restored).find(p=>p.id===v.id)!;
  const mod=liveCheckModifier(v,check.pendingCheck!);
  expect(liveCheckModifier(projected,check.pendingCheck!)).toBe(mod+2);
  expect(rollCheck(check,v.id,()=>10).lastRoll?.text).toContain('= '+(12+mod)+' against');
  expect(hero(restored,v.name).explorationCompiledEffects).toBeUndefined();
  expect(battleParty(restored).find(p=>p.id===v.id)?.encounterCompiledEffects?.groups).toHaveLength(1);
  expect(battleParty(restored).find(p=>p.id===k.id)?.encounterCompiledEffects).toBeUndefined();
  expect(liveEffects(restored,restored.party.filter(p=>p.id!==v.id))).toEqual({});
  const expired=advanceLiveTime(restored,.8);
  expect(expired.portableEffects).toBeUndefined();
  expect(battleParty(expired).find(p=>p.id===v.id)?.encounterCompiledEffects).toBeUndefined();
});
test('ordinary Medicine spends one interval, blocks a second medic after reload and allows parallel recovery',()=>{
  const s=start(),patient=hero(s,'Valeros'),medic=hero(s,'Kyra');
  patient.currentHp=patient.maxHp-1;
  medic.focusPointsCurrent=0;
  const other=hero(s,'Merisiel');
  other.focusPointsMax=1;other.focusPointsCurrent=0;
  const choice={kind:'treat' as const,actor:medic.id,target:patient.id};
  expect(recoveryOptions(s).some(o=>o.choice.actor===medic.id)).toBe(true);
  expect(recoverLive(s,{...choice,actor:'unknown'})).toBe(s);
  const done:TavernState=JSON.parse(JSON.stringify(recoverLive(s,choice)));
  expect(liveSeconds(done)).toBe(600);
  expect(hero(done,'Kyra').focusPointsCurrent).toBe(0);
  expect(hero(done,'Merisiel').focusPointsCurrent).toBe(1);
  expect(done.log.at(-1)?.text).toContain('Treat Wounds');
  expect(treatWoundsCooldown(recoveryClock(done),patient.id)).toBe(50);
  hero(done,'Valeros').currentHp=patient.maxHp-1;
  expect(recoverLive(done,{...choice,actor:other.id})).toBe(done);
  let ready=done;
  for(let i=0;i<5;i++)ready=recoverLive(ready);
  expect(treatWoundsCooldown(recoveryClock(ready),patient.id)).toBe(0);
  expect(liveSeconds(recoverLive(ready,choice))).toBe(4200);
  expect(treatWoundsCooldown(recoveryClock(sleepLive(done)),patient.id)).toBe(0);
});
test('Repair uses a live shield, respects damage limits and rejects destroyed shields',()=>{
  const s=start(),owner=hero(s,'Valeros'),shield=owner.shield!;
  const choice={kind:'repair' as const,actor:owner.id,target:owner.id};
  shield.currentHp=0;
  expect(recoverLive(s,choice)).toBe(s);
  shield.currentHp=shield.maxHp;
  expect(recoverLive(s,choice)).toBe(s);
  shield.currentHp--;
  const done=recoverLive(s,choice);
  expect(liveSeconds(done)).toBe(600);
  expect(done.log.at(-1)?.text).toContain('Repairs');
  expect(hero(done,'Valeros').shield!.currentHp).toBeLessThanOrEqual(shield.maxHp);
  expect(hero(done,'Valeros').shield!.currentHp).toBeGreaterThanOrEqual(0);
});
test('combat, rest and downtime share absolute time without ticking round conditions twice',()=>{
  const s=start();
  const v=hero(s,'Valeros');
  v.persistentConditions=[{name:'Frightened',value:1,expiresAtSeconds:612},{name:'Sickened',value:1,durationRounds:2}];
  const fight=act(recoverLive(s),{do:'fight',foes:['pirate']});
  expect(liveSeconds(fight)).toBe(600);
  expect(hero(fight,'Valeros').persistentConditions).toHaveLength(2);
  const payload={victory:true,rounds:2,survivingHp:{},shieldHpByPc:{[v.id]:3},shieldPatchesByPc:{[v.id]:false}} as Parameters<typeof settleFight>[1];
  const result=settleFight(fight,payload);
  expect(hero(result,'Valeros').shield?.currentHp).toBe(3);
  expect(settleFight(result,payload)).toBe(result);
  expect(liveSeconds(result)).toBe(612);
  expect(hero(result,'Valeros').persistentConditions).toEqual([{name:'Sickened',value:1,durationRounds:2}]);
  expect(liveSeconds(sleepLive(result,true))).toBe(612+86400);
});
test('breaks settle renewable resources once, exclude incapacitated heroes and survive reload',()=>{
  const s=start(),v=hero(s,'Valeros'),k=hero(s,'Kyra'),m=hero(s,'Merisiel');
  v.currentHp=v.maxHp;v.persistentConditions=[{name:'Wounded',value:1}];
  v.className='Alchemist';v.daily={...v.daily,vials:{current:1,max:4}};
  k.focusPointsCurrent=k.focusPointsMax;k.persistentConditions=[{name:'Cursebound',value:2}];
  m.currentHp=0;m.focusPointsMax=1;m.focusPointsCurrent=0;
  const pause={do:'break'};
  const first=act(s,pause);
  expect(first.breakMinutes).toBe(10);
  expect(hero(first,'Valeros').persistentConditions).toEqual([]);
  expect(hero(first,'Kyra').persistentConditions).toEqual([{name:'Cursebound',value:1}]);
  expect(hero(first,'Valeros').daily?.vials?.current).toBe(3);
  expect(hero(first,'Merisiel').focusPointsCurrent).toBe(0);
  const second=act(JSON.parse(JSON.stringify(first)),pause);
  expect(second.breakMinutes).toBe(20);
  expect(hero(second,'Valeros').daily?.vials?.current).toBe(4);
  expect(hero(second,'Kyra').persistentConditions).toEqual([]);
  expect(applyDmRequests(s,[pause,pause],'player').breakMinutes).toBeUndefined();
  expect(act(first,pause,'result').breakMinutes).toBe(10);
  expect(act(act(first,{do:'check',skill:'society'}),pause).breakMinutes).toBe(10);
});
test('activity choice survives reload and feeds combat without retroactive changes',()=>{
  const s=start(),id=hero(s,'Valeros').id;
  const quiet=chooseActivity(s,id,'Search');
  expect(chooseActivity(quiet,id,'Detect Magic')).toBe(quiet);
  expect(chooseActivity(quiet,id,'Deception Initiative (GM)')).toBe(quiet);
  expect(encounterScoutFacts(exploringParty(quiet.party),[]).hasPartyScout).toBe(false);
  const restored:TavernState=JSON.parse(JSON.stringify(chooseActivity(quiet,id,'Scout')));
  expect(encounterScoutFacts(exploringParty(restored.party),[]).hasPartyScout).toBe(true);
  const fighting=act(restored,{do:'fight',foes:['pirate']});
  expect(fighting.pendingFight).not.toBeNull();
  expect(chooseActivity(fighting,id,'Defend')).toBe(fighting);
});
test('Live DM locks activities at fight request and applies only usable opening benefits',()=>{
  const s=start(),v=hero(s,'Valeros'),rogue=hero(s,'Merisiel');
  for(const pc of s.party)pc.explorationActivity='Search';
  expect(canChooseActivity(v,'Defend')).toBe(true);
  expect(canChooseActivity(v,'Follow the Expert',s.party)).toBe(false);
  expect(canChooseActivity(v,'Repeat a Spell')).toBe(false);
  expect(canChooseActivity(v,'Solo Dancer Initiative')).toBe(false);
  expect(canChooseActivity(v,'Gladiator Performance Initiative')).toBe(false);
  v.explorationActivity='Defend';
  rogue.explorationActivity='Avoid Notice';
  const scout=s.party.find(p=>p!==v&&p!==rogue)!;
  scout.explorationActivity='Scout';
  const waiting:TavernState=JSON.parse(JSON.stringify(act(s,{do:'fight',foes:['pirate']})));
  const pending=waiting.pendingFight!;
  const board=buildTavernFight(pending.id,pending.foes,1,pending.reason);
  for(const pc of waiting.party)pc.explorationActivity='Search';
  const enter=()=>startEncounter(exploringParty(battleParty(waiting)),board,[],'none',[],{next:()=>0.5});
  const first=enter(),actor=(result:typeof first,id:string)=>result.combatants.find(c=>c.sourceCharacterId===id)!;
  expect(actor(first,rogue.id).initiativeStatistic).toBe('stealth');
  expect(actor(first,v.id).conditions.some(c=>c.name==='Shield Raised')).toBe(true);
  const defender=hero(waiting,'Valeros');
  defender.shield={...defender.shield!,currentHp:0};
  expect(canChooseActivity(defender,'Defend')).toBe(false);
  hero(waiting,scout.name).persistentConditions=[{name:'Unconscious'}];
  const second=enter();
  expect(actor(second,v.id).conditions.some(c=>c.name==='Shield Raised')).toBe(false);
  expect(actor(first,rogue.id).initiative-actor(second,rogue.id).initiative).toBe(1);
  expect(defender.explorationActivity).toBe('Search');
});
test('hero context includes exploration and only sends the interpretation protocol when applicable',()=>{
  const s=start(),v=hero(s,'Valeros');
  v.explorationActivity='Avoid Notice';
  const context=()=>dmTurns(s,'player').map(t=>t.content).join(' ');
  expect(context()).toContain('Avoid Notice');
  expect(context()).not.toContain('DM INTERPRETED:');
  v.feats=[...v.feats,classifyImportedFeat('Group Impression','Skill',1)];
  expect(context()).toContain('DM INTERPRETED:');
  expect(context()).toContain('Group Impression');
});
test('a spell cast in conversation costs its slot, heals, and runs out',()=>{
  let s=act(hurt(),{do:'cast',hero:'Kyra',spell:'heal',target:'Valeros'});
  expect(hero(s,'Valeros').currentHp).toBe(17);expect(s.log.at(-1)!.text).toBe('Kyra casts Heal (3 left). Valeros regains 12 HP.');
  for(let i=0;i<3;i++)s=act(s,{do:'cast',hero:'Kyra',spell:'Heal'});
  expect(s.refusals).toEqual([]);const out=act(s,{do:'cast',hero:'Kyra',spell:'Heal',target:'Valeros'});
  expect(out.refusals[0]).toContain('no Heal ready');expect(out.party).toEqual(s.party);
  expect(dmTurns(s,'player').at(-1)!.content.split('- Ezren')[0]).not.toContain('Heal (rank');
  // The fight starts from what is left.
  expect(buildCastOptions(hero(s,'Kyra')).filter(o=>o.spell.name==='Heal'&&o.usable)).toEqual([]);
});
test('only what a hero has can be used, and a result is never charged twice',()=>{
  expect(act(start(),{do:'cast',hero:'Ezren',spell:'Fear'}).refusals[0]).toContain('no Fear ready');
  expect(act(start(),{do:'cast',hero:'Valeros',spell:'Heal'}).refusals).toHaveLength(1);
  const cantrip=act(start(),{do:'cast',hero:'Ezren',spell:'Light'});expect(cantrip.party).toEqual(start().party);
  const twice=act(hurt(),{do:'cast',hero:'Kyra',spell:'Heal',target:'Valeros'},'result');expect(hero(twice,'Valeros').currentHp).toBe(5);expect(twice.refusals).toHaveLength(1);
  const scroll=act(start(),{do:'cast',hero:'Ezren',spell:'Grim Tendrils'});
  expect(scroll.log.at(-1)!.text).toContain('scroll is used up');expect(act(scroll,{do:'cast',hero:'Ezren',spell:'Grim Tendrils'}).refusals).toHaveLength(1);
});
test('potions and elixirs heal and are used up; tools are not',()=>{
  const s=act(hurt(),{do:'use',hero:'Valeros',item:'Minor Healing Potion'});
  expect(hero(s,'Valeros').currentHp).toBe(9);expect(hero(s,'Valeros').inventory!.some(i=>i.name==='Minor Healing Potion')).toBe(false);
  expect(act(s,{do:'use',hero:'Valeros',item:'Healing Potion'}).refusals[0]).toContain('has no');
  const shared=act(hurt(),{do:'use',hero:'Ezren',item:'elixir of life',target:'Valeros'});expect(hero(shared,'Valeros').currentHp).toBe(9);expect(shared.log.at(-1)!.text).toContain('(1 left)');
  const tool=act(start(),{do:'use',hero:'Merisiel',item:'Thieves’ Toolkit'});expect(tool.refusals).toEqual([]);expect(tool.log).toHaveLength(1);
});
test('ten quiet minutes bring back a Focus Point, never more than the pool',()=>{
  const s=act(start(),{do:'cast',hero:'Kyra',spell:'Fire Ray'});expect(hero(s,'Kyra').focusPointsCurrent).toBe(0);
  const rested=act(act(s,{do:'break'}),{do:'break'});expect(hero(rested,'Kyra').focusPointsCurrent).toBe(1);
});
test('a failed reply says what Claude reported, without mixing up the two kinds of limit',()=>{
  expect(failureMessage({code:'rate_limited',reason:'usage_limit'})).toMatch(/Claude reports.*\(rate_limited: usage_limit\)$/);
  expect(failureMessage({code:'rate_limited'})).toMatch(/not your plan limit.*\(rate_limited\)$/);
  expect(failureMessage({code:'cancelled'})).toBe('');
});

test('DM Interpreted ownership, narrated receipt, and combat/resource isolation',()=>{
 const s=start(),v=hero(s,'Valeros'),e=hero(s,'Ezren');
 const sign=classifyImportedFeat('Sign Language','Skill',1);
 v.feats=[...v.feats,sign];
 const request={do:'interpret',hero:'Valeros',source:sign.publishedFeatSourceId!};
 expect(heroLine(v)).toContain('DM Interpreted (narrative only): Sign Language');
 expect(act(s,{...request,hero:'Ezren'}).refusals[0]).toContain('does not own');
 expect(act(s,{...request,source:'Sign Language'}).refusals[0]).toContain('not an approved');
 const valid=act(s,request);
 expect(valid.interpretationReply).toBe(true);
 expect(valid.log.at(-1)!.text).toContain('uses Sign Language');
 expect(applyDmRequests(s,[request,{do:'fight',foes:['dockhand']}],'player').pendingFight).toBeNull();
 expect(act(valid,{do:'reveal',clue:'fear'},'result').clues).toEqual([]);
 expect(act(valid,request,'result').interpretationReply).toBe(false);
 const prest=resolveSpellEntry('Prestidigitation',0,'arcane',e.level);
 const obj=resolveSpellEntry('Object Reading',1,'occult',e.level);
 const pool=e.spellcasters.find(sc=>sc.castingType==='prepared')!;
 pool.spells=[...pool.spells,prest,obj];
 pool.preparedCantrips=[...(pool.preparedCantrips??[]),prest.name];
 pool.preparedSlots={...pool.preparedSlots,1:(pool.preparedSlots?.[1]??[{spellName:null,expended:false}]).map((slot,i)=>i===0?{spellName:obj.name,expended:false}:{...slot,expended:true})};
 // Object Reading is occult; the prepared test caster has the matching tradition.
 pool.tradition='occult';
 const can={do:'interpret',hero:e.name,source:prest.publishedSpellSourceId!};
 const cast={do:'interpret',hero:e.name,source:obj.publishedSpellSourceId!,rank:1};
 expect(heroLine(e)).toContain('range: 10 feet');
 expect(heroLine(e)).toContain('ready rank(s): 1');
 expect(buildCastOptions(e).some(o=>o.spell.name===prest.name||o.spell.name===obj.name)).toBe(false);
 expect(act(s,can).refusals).toEqual([]);
 expect(act(s,{do:'cast',hero:e.name,spell:obj.name}).refusals).toHaveLength(1);
 expect(act(s,{...cast,rank:1.5}).refusals).toHaveLength(1);
 const spent=act(s,cast);
 expect(spent.refusals).toEqual([]);
 expect(spent.log.at(-1)!.text).toContain('casts Object Reading');
 expect(act(spent,cast).refusals[0]).toContain('no Object Reading ready');
});

test('interpreted social checks use one owner roll against each present target and settle only once',()=>{
 const s=start(),v=hero(s,'Valeros');
 const add=(n:string,level=1)=>{const feat=classifyImportedFeat(n,'Skill',level);v.feats=[...v.feats,feat];return feat.publishedFeatSourceId!;};
 const impression=add('Group Impression'),coerce=add('Group Coercion'),lie=add('Charming Liar'),pick=add('Pickpocket');
 v.skills={...v.skills,diplomacy:{profRank:2,modifier:8},intimidation:{profRank:2,modifier:8},deception:{profRank:2,modifier:8},thievery:{profRank:2,modifier:8}};
 const world={...TAVERN_WORLD,npcs:TAVERN_WORLD.npcs.map(n=>({...n,willDc:n.id==='maren'?16:29,perceptionDc:15}))};
 const req=(state:TavernState,source:string,extra:object)=>applyDmRequests(state,[{do:'interpret',hero:v.name,source,...extra}],'player',world,()=>10);
 expect(req(s,impression,{targets:['maren','maren']}).refusals).toHaveLength(1);
 expect(req(s,impression,{targets:['maren','pell']}).refusals).toHaveLength(1);
 expect(req(s,impression,{targets:['maren'],dc:1}).refusals).toHaveLength(1);
 const crowd={...world,npcs:Array.from({length:21},(_,i)=>({id:'guest'+i,name:'Guest '+i,role:'guest',voice:'quiet',start:'indifferent' as const,willDc:15}))};
 const crowdAction=(source:string,count:number)=>applyDmRequests(s,[{do:'interpret',hero:v.name,source,targets:crowd.npcs.slice(0,count).map(n=>n.id)}],'player',crowd);
 expect(crowdAction(impression,11).refusals).toHaveLength(1);expect(crowdAction(coerce,6).refusals).toHaveLength(1);
 v.skills.diplomacy={profRank:4,modifier:8};v.skills.intimidation={profRank:4,modifier:8};
 expect(crowdAction(impression,20).pendingCheck?.social?.targets).toHaveLength(20);
 expect(crowdAction(impression,21).refusals).toHaveLength(1);
 expect(crowdAction(coerce,10).pendingCheck?.social?.targets).toHaveLength(10);
 v.skills.diplomacy={profRank:2,modifier:8};v.skills.intimidation={profRank:2,modifier:8};
 const staged=req(s,impression,{targets:['maren','hasp']});
 expect(staged.pendingCheck?.social?.targets.map(t=>t.dc)).toEqual([16,29]);
 expect(rollCheck(staged,hero(s,'Ezren').id,()=>20)).toBe(staged);
 let calls=0;
 const rolled=rollCheck(staged,v.id,()=>{calls++;return 12;});
 expect(calls).toBe(1);
 expect(rolled.lastRoll?.outcomes?.map(o=>o.degree)).toEqual(['success','failure']);
 const settled=settleRoll(rolled,world);
 expect(settled.attitudes.maren).toBe('friendly');expect(settled.attitudes.hasp).toBe('unfriendly');
 expect(settled.clues).toEqual([]);expect(settled.interpretationReply).toBe(true);
 expect(applyDmRequests(settled,[{do:'reveal',clue:'fear'}],'result',world).clues).toEqual([]);
 expect(req(settled,impression,{targets:['maren']}).refusals).toHaveLength(1);
 expect(settleRoll(settled,world)).toBe(settled);
 const intimidate=settleRoll(rollCheck(req(s,coerce,{targets:['maren','hasp']}),v.id,()=>20),world);
 expect(intimidate.attitudes.maren).toBe('indifferent');expect(intimidate.log.at(-2)?.text).toContain('temporarily complies');
 expect(finishCoercion(intimidate,'tavern').attitudes.maren).toBe('unfriendly');
 const hostile=settleRoll(rollCheck(req(s,coerce,{npc:'maren'}),v.id,()=>1),world);expect(hostile.attitudes.maren).toBe('hostile');
 expect(hostile.coercionImmunity?.[0].untilDay).toBe(7);
 expect(applyDmRequests(hostile,[{do:'interpret',hero:v.name,source:coerce,npc:'maren'}],'player',{...world,sceneId:'new-room'}).refusals).toHaveLength(1);
 const lieStaged=req(s,lie,{targets:['maren','hasp'],favor:'hasp',purpose:'ingratiate'});
 const lied=settleRoll(rollCheck(lieStaged,v.id,()=>20),world);
 expect(lied.attitudes.maren).toBe('indifferent');expect(lied.attitudes.hasp).toBe('indifferent');
 expect(req(lied,lie,{npc:'maren',purpose:'inflate-status'}).refusals).toHaveLength(1);
 const failed=settleRoll(rollCheck(req(s,lie,{npc:'maren',purpose:'ingratiate'}),v.id,()=>1),world);
 expect(failed.attitudes.maren).toBe('indifferent');expect(req(failed,lie,{npc:'maren',purpose:'ingratiate'}).pendingCheck).not.toBeNull();
 const theft=req(s,pick,{npc:'maren',item:'small wooden token',action:'steal'});
 expect(theft.pendingCheck?.dc).toBe(15);
 const robbed=settleRoll(rollCheck(theft,v.id,()=>20),world);
 expect(robbed.party).toEqual(s.party);expect(robbed.log.at(-1)?.text).toContain('no inventory reward');
 expect(robbed.clues).toEqual([]);
});

test('interpreted observations are scoped to one location and plant requests stack the published bonus',()=>{
 const s=start(),v=hero(s,'Valeros');v.level=6;
 v.feats=[...v.feats,classifyImportedFeat("That's Odd",'Class',1),classifyImportedFeat('Green Empathy','Class',6)];
 v.skills={...v.skills,diplomacy:{profRank:2,modifier:10}};
 const odd=v.feats.at(-2)!.publishedFeatSourceId!,green=v.feats.at(-1)!.publishedFeatSourceId!;
 expect(dmTurns(s,'player').at(-1)?.content).toContain('FIRST VISIT OBSERVATION');
 const arrival=queueSceneNotices(s,TAVERN_WORLD);expect(arrival.interpretationReply).toBe(true);expect(arrival.clues).toEqual([]);expect(queueSceneNotices(arrival,TAVERN_WORLD)).toBe(arrival);
 expect(arrival.log).toEqual(s.log);expect(arrival.observationReply).toEqual([v.name]);
 const prompt=dmTurns(arrival,'result').at(-1)!.content;
 expect(prompt).toContain('PRIVATE SCENE OBSERVATION');
 expect(prompt).toContain('return only @@[] (no prose)');
 expect(prompt).toContain('Never invent or embellish');
 expect(heroLine(v)).not.toContain("That's Odd [");
 const silent=applyDmRequests(arrival,parseDmReply('@@[]').requests,'result');
 expect(silent.observationReply).toBeUndefined();expect(silent.log).toEqual(s.log);
 expect(dmTurns(silent,'player').at(-1)!.content).not.toContain('FIRST VISIT OBSERVATION');
 const seen=act(s,{do:'interpret',hero:v.name,source:odd});
 expect(seen.interpretationReply).toBe(true);expect(seen.clues).toEqual([]);
 expect(seen.log).toEqual(s.log);expect(seen.observationReply).toEqual([v.name]);
 expect(dmTurns(seen,'player').at(-1)?.content).not.toContain('FIRST VISIT OBSERVATION');
 expect(act(seen,{do:'interpret',hero:v.name,source:odd}).refusals).toHaveLength(1);
 expect(applyDmRequests(seen,[{do:'interpret',hero:v.name,source:odd}],'player',{...TAVERN_WORLD,sceneId:'new-room'}).refusals).toEqual([]);
 expect(act(s,{do:'interpret',hero:v.name,source:green,npc:'maren',action:'request'}).refusals).toHaveLength(1);
 const world={...TAVERN_WORLD,npcs:[...TAVERN_WORLD.npcs,{id:'plant',name:'Leshy',role:'plant visitor',voice:'quiet',start:'indifferent' as const,tags:['plant'],willDc:18}]};
 const req=(action:string)=>applyDmRequests(s,[{do:'interpret',hero:v.name,source:green,npc:'plant',action}],'player',world);
 const talk=req('talk');expect(talk.pendingCheck).toBeNull();expect(talk.interpretationReply).toBe(true);
 const influence=req('impression'),request=req('request');
 expect(request.pendingCheck?.social?.mode).toBe('plant-request');
 expect(liveCheckModifier(v,request.pendingCheck!)-liveCheckModifier(v,influence.pendingCheck!)).toBe(2);
 const outcome=settleRoll(rollCheck(request,v.id,()=>20),world);
 expect(outcome.attitudes.plant).toBeUndefined();expect(outcome.clues).toEqual([]);
});

test('the tavern remembers its strangers, promises and early play by itself',()=>{
  let s=TAVERN_GAME.fresh(party,'mem');
  const turn=(player:string,dm:string)=>{s={...s,log:[...s.log,{kind:'player',hero:'Kyra',text:player}]};const offer=/next person you invent: (.*)/.exec(TAVERN_GAME.turns(s,'player').at(-1)!.content)![1];s=TAVERN_GAME.apply({...s,log:[...s.log,{kind:'dm',text:dm,raw:dm}]},[],'player');return offer;};
  const offer=turn('I promise to pay for the broken stool.','[Brannoch] "See that you do."');
  expect(s.notes.join()).toContain('pay for the broken stool');
  expect(TAVERN_GAME.turns(s,'player').at(-1)!.content).toContain('- Brannoch. '+offer);
  for(let i=0;i<16;i++)turn('We drink.','The fire pops.');
  const sent=TAVERN_GAME.turns(s,'player').at(-1)!.content;
  expect(sent).toContain('Earlier tonight');expect(sent).toContain('broken stool');
});

const brawl=(extra:Record<string,unknown>={})=>{
  const state=act(start(),{do:'fight',foes:[{kind:'pirate',name:'Gaff'},'pirate'],...extra}),fight=state.pendingFight!;
  const encounter=withStakes(buildTavernFight(fight.id,fight.foes,1,fight.reason),fight,1);
  return {state,fight,encounter,fighters:initializeCombatants(state.party,encounter,[])};
};
const finish=(b:ReturnType<typeof brawl>,combatants:typeof b.fighters,done:string[]=[],battleOutcome:'victory'|'defeat'='victory')=>{
  const r=settleEncounter({party:b.state.party,combatants,initialRestrictedAuthority:new Map(),encounter:b.encounter,completedObjectiveIds:done,battleOutcome,round:3,consumablesUsedByPc:{},adjudicationNotes:[]});
  if(!r.ok)throw Error(r.reason);
  return settleFight(b.state,r.payload);
};
const felled=(c:ReturnType<typeof brawl>['fighters'][number])=>({...c,currentHp:0,defeated:true});
test('a beaten foe is not reported dead: each one leaves the fight in its own way',()=>{
  const b=brawl(),gaff=b.fighters.find(c=>c.name==='Gaff')!;
  const over=finish(b,b.fighters.map(c=>c.side!=='enemy'?c:c.id===gaff.id?{...felled(c),conditions:[{name:'Unconscious' as const}]}:felled(c)));
  const said=over.log.at(-1)!.text;
  expect(said).toContain('Knocked out, alive: Gaff.');expect(said).toMatch(/Beaten and down: \S/);expect(said).not.toMatch(/Killed|dead/);
  const told=dmTurns(over,'result').at(-1)!.content;
  expect(told).toContain('not dead');expect(told).toContain('Prisoners can talk');
  expect(aftermathNote([...over.log,{kind:'dm',text:'The room falls quiet.'}])).toBe('');
  const dead={...felled(gaff),conditions:[{name:'Dead' as const}]},bones={...felled(gaff),traits:['Undead']};
  expect(foeOutcomes([dead,bones,gaff]).map(f=>f.fate)).toEqual(['dead','destroyed','standing']);
});
test('foes who are half beaten can be talked into yielding, and nobody has to fight on',()=>{
  const b=brawl(),yieldTo=b.encounter.objectives!.find(o=>o.kind==='morale_surrender')!,pc=b.fighters.find(c=>c.side==='pc')!,ready={...pc,actionsRemaining:3};
  const at=(share:number)=>b.fighters.map(c=>c.id===pc.id?ready:c.side==='enemy'?{...c,currentHp:Math.floor(c.maxHp*share)}:c);
  expect(objectiveAttemptIssue(yieldTo,ready,at(1),1,[])).toBe('Enemies not yet broken');
  expect(objectiveAttemptIssue(yieldTo,ready,at(.4),1,[])).toBeUndefined();
  const tried=rollObjective(yieldTo,ready,0,20,1);
  expect(tried.complete).toBe(true);
  const after=applyObjectiveAttempt(at(.4),yieldTo,pc.id,true,1,tried.gain);
  expect(encounterOutcome(after,b.encounter,[yieldTo.id])).toBe('victory');
  expect(finish(b,after,[yieldTo.id]).log.at(-1)!.text).toMatch(/Surrendered: .*Gaff/);
  const failed=applyObjectiveAttempt(at(.4),yieldTo,pc.id,false,1,0);
  expect(objectiveAttemptIssue(yieldTo,failed.find(c=>c.id===pc.id),failed,1,[])).toBe('Already attempted this round');
  expect(brawl({toTheDeath:true}).encounter.objectives).toBeUndefined();
});
test('a fight can be about more than beating the foes',()=>{
  const reach=brawl({goal:'reach',prize:'cut the boatman loose.',skills:['thievery','juggling'],ambush:true}),goal=reach.encounter.objectives!.find(o=>o.kind==='interact_check')!;
  expect(reach.encounter.isAmbush).toBe(true);expect(goal.title).toBe('Cut the boatman loose');expect(goal.skills).toEqual(['thievery']);
  expect(reach.encounter.enemies.some(e=>e.spawnX===goal.x&&e.spawnY===goal.y)).toBe(true);
  const freed=finish(reach,reach.fighters,[goal.id]).log.at(-1)!.text;
  expect(freed).toContain('They managed to cut the boatman loose.');expect(freed).toMatch(/Still standing: .*Gaff/);
  const hold=brawl({goal:'hold'}),last=hold.encounter.objectives!.find(o=>o.kind==='survive_rounds')!;
  expect(last.requiredSuccesses).toBe(HOLD_ROUNDS+1);
  const lost=finish(hold,hold.fighters,[],'defeat').log.find(e=>e.text.startsWith('The party lost the fight'))!.text;
  expect(lost).toContain('Still standing');
  expect(readStakes({goal:'reach'})).toEqual({});expect(readStakes({goal:'conquer',ambush:'yes'})).toEqual({});
});

const tryIt=(s:TavernState,more:Record<string,unknown>)=>applyDmRequests(s,[{do:'check',reason:'Open the cellar lock',risky:true,...more}],'player');
const levelled=(s:TavernState,level:number):TavernState=>({...s,party:s.party.map(p=>({...p,level}))});
const lock={skill:'thievery',target:'cellar lock',quality:'ordinary'};
test('a thing is as hard as it is made, and its number holds',()=>{
  const first=tryIt(start(),lock);
  expect(first.pendingCheck!.dc).toBe(15);
  const later=levelled({...first,pendingCheck:null},9);
  expect(tryIt(later,lock).pendingCheck!.dc).toBe(15);
  // Nothing the DM says later makes it harder, under any name for the same thing.
  expect(tryIt(later,{...lock,target:'the lock',quality:'superb',difficulty:'extreme'}).pendingCheck!.dc).toBe(15);
  expect(tryIt(later,{...lock,difficulty:'easy'}).pendingCheck!.dc).toBe(13);
  expect(dmTurns(later,'player').at(-1)!.content).toContain('cellar lock');
  // Without a quality it goes by level, once.
  const wall=tryIt(start(),{skill:'athletics',target:'harbour wall',reason:'Climb'});
  expect(tryIt(levelled({...wall,pendingCheck:null},9),{skill:'athletics',target:'harbour wall',reason:'Climb'}).pendingCheck!.dc).toBe(wall.pendingCheck!.dc);
});
test('people resist with their own defenses, whoever the party has become',()=>{
  const first=tryIt(start(),{skill:'stealth',npc:'hasp',reason:'Slip past'}),dc=first.pendingCheck!.dc;
  expect(tryIt(levelled({...first,pendingCheck:null},9),{skill:'stealth',npc:'hasp',reason:'Slip past'}).pendingCheck!.dc).toBe(dc);
  const pirate=lookupCreature(TAVERN_WORLD.foes.pirate.id)!;
  expect(tryIt(start(),{skill:'stealth',npc:'pirate',reason:'Slip past'}).pendingCheck!.dc).toBe(10+pirate.perception);
  expect(tryIt(start(),{skill:'intimidation',npc:'pirate',action:'coerce',reason:'Lean on him'}).pendingCheck!.dc).toBe(10+pirate.saves.will);
});
test('the odds are checked before anyone is asked to roll',()=>{
  const beyond=tryIt(start(),{...lock,quality:'legendary'});
  expect(beyond.pendingCheck).toBeNull();expect(beyond.refusals[0]).toContain('real chance');expect(beyond.log.at(-1)!.text).toContain('beyond everyone');
  const strong=start(),able=strong.party[0];able.skills={...able.skills,thievery:{...able.skills.thievery,modifier:20,profRank:2}};
  const simple={...lock,hero:able.name,risky:undefined},done=tryIt(strong,simple);
  expect(done.pendingCheck).toBeNull();expect(done.settled).toBe(true);expect(done.lastRoll).toBeNull();
  expect(done.log.at(-1)!.text).toBe(`${able.name} manages it without a roll: Open the cellar lock.`);
  expect(TAVERN_GAME.wantsFollowUp!(done)).toBe(true);expect(applyDmRequests(done,[],'result').settled).toBe(false);
  // Danger always gets its roll.
  expect(tryIt(strong,{...simple,risky:true}).pendingCheck).not.toBeNull();
  const clue=tryIt(strong,{...simple,clue:'fear',reason:'Search'});
  expect(clue.clues).toEqual(['fear']);expect(clue.log.at(-1)!.text).toStartWith('Learned: ');
});
test('a failure stands until something changes',()=>{
  const miss=(s:TavernState)=>settleRoll(rollCheck(s,s.party[0].id,()=>2)),failed=miss(tryIt(start(),lock));
  const again=tryIt(failed,lock);
  expect(again.pendingCheck).toBeNull();expect(again.log.at(-1)!.text).toContain('already failed');
  expect(tryIt(failed,{...lock,skill:'athletics',reason:'Break it'}).pendingCheck).not.toBeNull();
  expect(tryIt(failed,{...lock,target:'strongbox'}).pendingCheck).not.toBeNull();
  expect(tryIt(failed,{...lock,changed:'They found the spare key, bent'}).pendingCheck).not.toBeNull();
  expect(tryIt({...failed,fightsDone:1},lock).pendingCheck).not.toBeNull();
  const asked=miss(tryIt(start(),{skill:'diplomacy',npc:'maren',reason:'Ask for a free room'}));
  expect(tryIt(asked,{skill:'diplomacy',npc:'maren',reason:'Beg for a free room tonight'}).pendingCheck).toBeNull();
  expect(tryIt(asked,{skill:'diplomacy',npc:'maren',reason:'Borrow her rowing boat'}).pendingCheck).not.toBeNull();
});
test('one hero can Aid another, and the player picks who',()=>{
  const s=tryIt(start(),lock),[a,b]=s.party,check=s.pendingCheck!,own=liveCheckModifier(a,check);
  expect(aiders(s.party,a.id,check).some(p=>p.id===a.id)).toBe(false);
  const dice=(...n:number[])=>()=>n.shift()!,need=15-challengeAidModifier(b,a,'thievery');
  const helped=rollCheck(s,a.id,dice(need,10),false,b.id);
  expect(helped.log.at(-2)!.text).toContain(b.name+' Aids: 15 against DC 15, success. +1');
  expect(helped.log.at(-1)!.text).toContain(`= ${10+own+1} against`);
  // A Hero Point rerolls the check and keeps the help.
  const ready={...helped,party:helped.party.map(p=>({...p,heroPoints:1}))};
  expect(rollCheck(ready,a.id,dice(12),true).log.at(-1)!.text).toContain(`= ${12+own+1} against`);
  expect(rollCheck(s,a.id,dice(1,10),false,b.id).log.at(-1)!.text).toContain(`= ${10+own-1} against`);
  expect(rollCheck(s,a.id,dice(10),false,a.id).log).toHaveLength(s.log.length+1);
});

test('a hero with a fitting Lore rolls it, at an easier DC',()=>{
  const s=start(),b=s.party[1],lore=(name:string)=>({name,modifier:20,profRank:2 as const});
  const withLore=(name:string):TavernState=>({...s,party:s.party.map(p=>({...p,lores:p.id===b.id?[lore(name)]:[]}))});
  const ask=(from:TavernState,more:object)=>tryIt(from,{skill:'religion',difficulty:'hard',risky:true,...more}).pendingCheck!;
  // Found from the words of the check itself.
  const known=withLore('Ghoul Lore'),check=ask(known,{reason:'Recall what ghouls fear'}),stat=liveCheckStat(known.party[1],check);
  expect([stat.label,stat.modifier,stat.dc]).toEqual(['Ghoul Lore',20,check.dc-2]);
  expect(bestRoller(known.party,check)?.id).toBe(b.id);
  const rolled=rollCheck({...known,pendingCheck:check},b.id,()=>10);
  expect(rolled.log.at(-1)!.text).toContain(`rolls Ghoul Lore: 10 + 20 = 30 against DC ${check.dc-2}.`);
  expect(liveCheckStat(known.party[0],check).label).toBe('Religion');
  // Named by the DM, for expertise the words do not show.
  const sailor=withLore('Sailing Lore'),named=ask(sailor,{skill:'survival',reason:'Bring her about in time',lore:['Sailing']});
  expect(liveCheckStat(sailor.party[1],named).label).toBe('Sailing Lore');
  // Naming a Lore nobody has, or a physical task, changes nothing.
  expect(liveCheckStat(sailor.party[1],ask(sailor,{reason:'Recall what ghouls fear',lore:['Ghoul']})).label).toBe('Religion');
  expect(liveCheckStat(sailor.party[1],ask(sailor,{skill:'athletics',reason:'Haul in the anchor',lore:['Sailing']})).label).toBe('Athletics');
  // A very broad Lore from an older character gives no easier DC.
  const broad=withLore('Monster Lore'),wide=ask(broad,{reason:'Recall what ghouls fear',lore:['Monster']});
  expect(liveCheckStat(broad.party[1],wide).dc).toBe(wide.dc);
});
