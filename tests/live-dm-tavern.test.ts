// @ts-expect-error Bun supplies this module at run time.
import {expect,test} from 'bun:test';
import {createCampaignState} from '../src/data/campaigns/factory';
import {OPENING,TAVERN_TILES,buildTavernFight,type FoePick} from '../src/lib/liveDm/tavernStory';
import {applyDmRequests,newTavern,rollCheck,settleRoll,type TavernState} from '../src/lib/liveDm/referee';
import {dmTurns,parseDmReply,proseLines,proseOf} from '../src/lib/liveDm/dmPrompt';
import {failureMessage} from '../src/lib/liveDm/connection';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {heroLine} from '../src/lib/liveDm/feasibility';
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
  const s=applyDmRequests(start(),[{do:'fight',foes:Array(9).fill({kind:'bosun',name:'Ogre King'})}],'player');
  expect(s.pendingFight!.xp).toBeLessThanOrEqual(90);
  expect(applyDmRequests(start(),[{do:'fight',foes:['pirate','pirate','pirate']}],'player').pendingFight!.foes.map(f=>f.kind)).toEqual(['pirate','dockhand']);
  expect(applyDmRequests(start(),[{do:'fight',foes:['dragon']}],'player').pendingFight).toBeNull();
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
  const sent=dmTurns(s,'player').at(-1)!.content,line=sent.slice(sent.indexOf('- Kyra'),sent.indexOf('- Ezren'));
  expect(line).toContain('Medicine +');expect(line).toContain('Kelish');expect(line).toContain('Heal (rank 1, ×');
  expect(line).toContain('Healer’s Toolkit');expect(line).not.toContain('Minor Healing Potion');expect(sent).toContain('Thieves’ Toolkit');
  const ezren=sent.slice(sent.indexOf('- Ezren'));expect(ezren).toMatch(/prepared: [^;]*Force Barrage/);expect(ezren).toMatch(/known but not ready today: [^\n]*Fear/);
  for(const part of ['CAN THEY DO IT?','LIMITS.','TIME.'])expect(dmTurns(s,'player')[0].content).toContain(part);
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
