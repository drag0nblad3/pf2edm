// Creatures cast what their stat blocks print, through the shared spell route.
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import casting from '../src/data/compendium/creature-spells.json';
import {hasSupportedCombatAction,instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatSnapshots';
import {ownedPreparedCasts} from '../src/lib/rules/integration/publishedPreparedCast';
import {bestPublishedCast,publishedPreparedCandidates} from '../src/lib/rules/integration/publishedPreparedCandidates';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import type {ActionRequest,ReactionDecision} from '../src/lib/rules/core/contracts';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {COUNTERSPELL_REACTION} from '../src/lib/rules/integration/counterspell';
import {dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {ownedWeaponDelivery,weaponDeliveredSaveRequest} from '../src/lib/rules/integration/weaponDeliveredSave';
import {innateSelfSizeRequest} from '../src/lib/rules/integration/reviewedInnateSizeSpell';
import {innateTeleportRequest} from '../src/lib/rules/integration/astralBlink';
import {ownedInnateAura} from '../src/lib/rules/integration/reviewedInnateAura';
import {chooseInnateAuraAction} from '../src/lib/rules/integration/reviewedInnateAuraAI';
import {executeReviewedPaidAuraCast} from '../src/lib/rules/integration/reviewedAuraCast';
import type {ReviewedAuraEncounter} from '../src/lib/rules/integration/reviewedAuraTransactions';
import {CAST_WAITS,beginCastRequest} from '../src/lib/rules/integration/beginCast';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {enemySaveSpellId} from '../src/lib/rules/integration/publishedEnemySaveSpells';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {RAW_FOUNDRY_RAID_ENCOUNTER as FOUNDRY} from '../src/data/campaigns/starstone/sessionThreeEncounterPart01';
import {S5_GILDED_BARNACLE_ENCOUNTER as CAPTAIN} from '../src/data/sessionFive';
import {creatureCastings} from '../src/lib/monsterSpells';

function scene(root:string,template?:'weak'|'elite',ally?:string){
 const placed=[instantiateCreature({compendiumId:root,id:'caster',spawnX:4,spawnY:4,...(template?{template}:{})}),...(ally?[instantiateCreature({compendiumId:ally,id:'ally',spawnX:4,spawnY:6})]:[])];
 const encounter={id:'casting',name:'Casting',gridWidth:20,gridHeight:20,ambientLight:'bright' as const,enemies:placed,pcSpawns:[],terrainTiles:[]} as unknown as StrikeGeometry['encounter'];
 const all=initializeCombatants([],encounter,[]),by=(id:string)=>all.find(c=>c.sourceEnemyId===id)!;
 const actor:Combatant={...by('caster'),x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:6,defensiveWindows:false,outcomeWindows:false} as unknown as StrikeGeometry;
 const hero=(id:string,x:number,y=4):Combatant=>({...actor,id,name:id,side:'pc',sourceEnemyId:undefined,monsterSaveRoot:undefined,sourceCharacterId:id,abilities:[],weapons:[],x,y,maxHp:900,currentHp:900,ac:10,immunities:[],resistances:[],weaknesses:[],traits:['humanoid','human'],size:'Medium',vision:'normal',saves:{fortitude:0,reflex:0,will:0}});
 return {actor,g,hero,ally:ally?{...by('ally'),x:4,y:6,zFt:0,conditions:[]}:undefined};
}
const cast=(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry,name:string,roll=.5)=>{
 const before=initialCombatantSnapshot([...state]),request=publishedPreparedCandidates(before,actor.id,'cast',g,name).next().value;
 if(!request)return;
 const route=routeNativeDamageRequest(before,request,g,{next:()=>roll})?.route;
 assert.ok(route?.kind==='native'&&route.result.status==='completed',actor.name+' '+name);
 return {request,state:route.result.snapshot.state};
};
const rested=(a:Combatant):Combatant=>({...a,actionsRemaining:3,attacksThisTurn:0,conditions:[]});
const knight='pathfinder-npc-core:0cj7cQhgNnLxbUmR',prophet='pathfinder-npc-core:mbuHsZrLEieLEES0',hydromancer='pathfinder-monster-core-2:yFFw1Gsd4teXA97L',warpriest='pathfinder-monster-core:xTnBWwbZKbhCfHgJ';

// Prepared: the printed DC and attack, the prepared rank, and one use a copy.
{
 const {actor,g,hero}=scene(knight),rows=ownedPreparedCasts(actor,g),fireball=rows.find(r=>r.spell.name==='Fireball')!;
 assert.deepEqual([fireball.spell.rank,fireball.spell.damageFormula,fireball.statistic.spellDC,fireball.statistic.attackBonus],[4,'8d6',28,20]);
 const elite=scene(knight,'elite'),weak=scene(knight,'weak');
 assert.equal(ownedPreparedCasts(elite.actor,elite.g).find(r=>r.spell.name==='Fireball')!.statistic.spellDC,30);
 assert.equal(ownedPreparedCasts(weak.actor,weak.g).find(r=>r.spell.name==='Fireball')!.statistic.spellDC,26);
 const done=cast([actor,hero('far',13)],actor,g,'Fireball')!;
 const [after,victim]=done.state;
 assert.equal(after.actionsRemaining,1);assert.ok(victim.currentHp<900);
 assert.equal(cast([rested(after),victim],actor,g,'Fireball'),undefined,'one Fireball prepared');
 // Two copies of Invisibility.
 let state:readonly Combatant[]=[actor,hero('far',13)];
 for(let i=0;i<2;i++){const next=cast(state,actor,g,'Invisibility');assert.ok(next,'Invisibility '+i);state=[rested(next.state[0]),next.state[1]];}
 assert.equal(cast(state,actor,g,'Invisibility'),undefined,'two copies prepared');
 // Bespell Strikes: free, once a turn, 2d6 of the spell's own damage type.
 const mark=after.conditions.find(c=>c.name==='Bespelled Strikes');
 assert.deepEqual([mark?.damageType,mark?.weaponId],['fire',actor.weapons.find(w=>w.name==='Mace')!.id]);
 assert.equal(cast([actor,hero('near',6)],actor,g,'Electric Arc')!.state[0].conditions.some(c=>c.name==='Bespelled Strikes'),false,'a cantrip does not count');
}
// The same spell prepared at two ranks: each copy at its own rank.
{
 const {actor,g}=scene(warpriest),harm=ownedPreparedCasts(actor,g).filter(r=>r.spell.name==='Harm');
 assert.deepEqual(harm.map(r=>r.spell.rank).sort(),[1,2]);assert.equal(new Set(harm.map(r=>r.key)).size,2);
}
// Spontaneous: every spell of a rank draws on the same slots.
{
 const {actor,g,hero}=scene(prophet);let state:readonly Combatant[]=[{...actor,currentHp:1},hero('foe',7)];
 for(const name of ['Enfeeble','Sanctuary','Heal','Enfeeble']){const next=cast(state,actor,g,name);assert.ok(next,name);state=[{...rested(next.state[0]),currentHp:1,compiledEffects:undefined},{...next.state[1],conditions:[]}];}
 for(const name of ['Enfeeble','Sanctuary','Heal'])assert.equal(cast(state,actor,g,name),undefined,name+' after four slots');
 assert.ok(cast(state,actor,g,'Daze')??ownedPreparedCasts(actor,g).some(r=>r.spell.name==='Daze'),'cantrips go on');
}
// Focus spells share the printed Focus Points and rise with the creature.
{
 const {actor,g,hero}=scene(knight),bolt=ownedPreparedCasts(actor,g).find(r=>r.spell.name==='Force Bolt')!;
 assert.equal(bolt.spell.rank,5);
 let state:readonly Combatant[]=[actor,hero('foe',7)];
 for(let i=0;i<2;i++){const next=cast(state,actor,g,'Force Bolt');assert.ok(next,'Force Bolt '+i);state=[rested(next.state[0]),next.state[1]];}
 assert.equal(cast(state,actor,g,'Force Bolt'),undefined,'two Focus Points');
}
// Every caster: whatever is offered is printed, is never constant, and settles.
{
 let casters=0,spells=0;
 for(const root of Object.keys(casting.records)){
  const creature=lookupCreature(root)!;if(!hasSupportedCombatAction(creature))continue;
  const {actor,g,hero}=scene(root),printed=creatureCastings(root),rows=ownedPreparedCasts(actor,g);let able=false;
  for(const row of rows){
   const fact=printed.find(f=>f.spellSourceId===row.spell.publishedSpellSourceId&&(f.rank===0||f.rank===row.spell.rank)&&f.dc===row.statistic.spellDC);
   assert.ok(fact,creature.name+' '+row.spell.name);assert.ok(!/constant/i.test(fact.name));
   for(const x of [7,13,5]){
    const done=cast([actor,hero('foe',x)],actor,g,row.spell.name);
    if(!done)continue;
    assert.equal(done.state[0].actionsRemaining,3-Number(done.request.choices?.rank!==undefined?done.request.actionId.at(-1):0),creature.name+' '+row.spell.name);
    spells++;able=true;break;
   }
  }
  if(able)casters++;
 }
 assert.ok(casters>=370&&spells>=1450,'casters '+casters+', spells '+spells);
 console.log('Creature spellcasting: '+casters+' creatures cast '+spells+' printed spells through the shared route.');
}
// Choices. A caster burns a group, spares its ally, mends it when it is falling, and
// does not spend turn after turn on benefits.
{
 const {actor,g,hero}=scene(knight),group=[hero('a',13),hero('b',13,5),hero('c',14)];
 const first=bestPublishedCast(initialCombatantSnapshot([actor,...group]),actor.id,'pick',g)!;
 assert.equal(ownedPreparedCasts(actor,g).find(r=>r.optionKey===first.request.choices?.optionKey)?.spell.name,'Fireball');
 assert.deepEqual([...first.request.targetIds].sort(),['a','b','c']);
 const friend=scene(knight,undefined,prophet),held={...friend.ally!,x:13,y:6};
 const spared=bestPublishedCast(initialCombatantSnapshot([friend.actor,held,friend.hero('a',13)]),friend.actor.id,'pick',friend.g);
 assert.ok(!spared?.request.targetIds.includes(held.id));
 const healer=scene(prophet,undefined,knight),dying={...healer.ally!,currentHp:5,x:4,y:5};
 const mend=bestPublishedCast(initialCombatantSnapshot([healer.actor,dying,healer.hero('a',14)]),healer.actor.id,'pick',healer.g)!;
 assert.equal(ownedPreparedCasts(healer.actor,healer.g).find(r=>r.optionKey===mend.request.choices?.optionKey)?.spell.name,'Heal');
 assert.deepEqual(mend.request.targetIds,[dying.id]);
 const water=scene(hydromancer);
 assert.equal(bestPublishedCast(initialCombatantSnapshot([water.actor]),water.actor.id,'pick',water.g),undefined,'nobody to fight');
}
// Counterspell. Every kind of casting stops for a hero who has the same spell prepared:
// each printed spell once, then the castings with rules of their own.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',10),selectedFeats:[]});
 const arena={id:'counter',name:'Counter',gridWidth:20,gridHeight:20,ambientLight:'bright' as const,enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as StrikeGeometry['encounter'];
 const born=initializeCombatants([sheet],arena,[]).find(c=>c.side==='pc')!,book=born.spellcasters![0];
 const feat={id:'counterspell',name:'Counterspell (Prepared)',level:1,category:'Class'} as unknown as NonNullable<Combatant['feats']>[number];
 /** The slot is of rank 10, so that the check alone decides. */
 const wizard=(spell:{name:string;rank:number},x:number,y:number,id='counter-wizard'):Combatant=>({...born,id,x,y,zFt:0,heroPoints:0,maxHp:900,currentHp:900,conditions:[],weapons:[],reactionAvailable:true,feats:[feat],
  spellcasters:[{...book,attackBonus:30,spells:[{...resolveSpellEntry(spell.name,Math.max(1,spell.rank),'arcane',20,false),isFocus:undefined,isCantrip:undefined}],slotsMax:{10:1},slotsUsed:{},preparedSlots:{10:[{spellName:spell.name,expended:false}]}}]});
 const spent=(c:Combatant)=>Object.values(c.spellcasters![0].preparedSlots!).flat().every(s=>s?.expended);
 const isCounter=(c:{actionId:string})=>c.actionId===COUNTERSPELL_REACTION;
 type Step=(snapshot:ReturnType<typeof initialCombatantSnapshot>,decision?:ReactionDecision)=>{status:string;snapshot:ReturnType<typeof initialCombatantSnapshot>};
 /** Plays one casting, answering each Counterspell offer in turn and declining everything else. */
 const play=(state:Combatant[],step:Step,answers:readonly boolean[])=>{
  let result=step(initialCombatantSnapshot(state)),offers=0;
  for(let n=0;result.snapshot.pending&&n<30;n++){
   const p=result.snapshot.pending,choice=p.choices.find(isCounter),take=choice?answers[offers++]:undefined;
   const required=p.choices.find(c=>c.decisionLabel!==undefined);
   result=step(JSON.parse(JSON.stringify(result.snapshot)),{id:'answer'+n,transactionId:p.request.id,windowId:p.windowId,choiceId:take?choice!.id:required?.id??null});
  }
  return {...result,offers};
 };
 const native=(request:ActionRequest,g:StrikeGeometry,roll:number):Step=>(snapshot,decision)=>{
  const route=routeNativeDamageRequest(snapshot,request,g,{next:()=>roll},decision)?.route;
  assert.ok(route?.kind==='native',JSON.stringify(route));
  return {status:route.result.status,snapshot:route.result.snapshot};
 };
 const met=new Set<string>();let countered=0;
 for(const root of Object.keys(casting.records)){
  if(!hasSupportedCombatAction(lookupCreature(root)!))continue;
  const {actor,g:quiet,hero}=scene(root),g={...quiet,defensiveWindows:true,outcomeWindows:true};
  for(const row of ownedPreparedCasts(actor,quiet)){
   if(met.has(row.spell.name)||row.spell.isCantrip||row.spell.isFocus)continue;
   for(const x of [7,13,5]){
    const state=[actor,hero('foe',x)],request=publishedPreparedCandidates(initialCombatantSnapshot(state),actor.id,'counter',quiet,row.spell.name).next().value;
    if(!request)continue;
    met.add(row.spell.name);
    const mage=wizard(row.spell,4,12),where=actor.name+' '+row.spell.name;
    // An area that would take in the wizard too is another casting.
    const again=publishedPreparedCandidates(initialCombatantSnapshot([...state,mage]),actor.id,'counter',g,row.spell.name).next().value;
    assert.ok(again,where+' is still worth casting');
    const stopped=play([...state,mage],native(again,g,.99),[true]),[caster,foe,after]=stopped.snapshot.state;
    assert.deepEqual([stopped.status,stopped.offers],['disrupted',1],where);
    assert.deepEqual([foe.currentHp,foe.conditions.length,foe.compiledEffects?.groups.length??0],[900,0,0],where);
    assert.ok(caster.actionsRemaining<3&&!after.reactionAvailable&&spent(after),where);
    if(row.policy!=='unlimited')assert.equal(caster.abilityResources?.entries.filter(e=>e.uses.length).length,1,where+' is spent');
    countered++;
    break;
   }
  }
 }
 assert.ok(countered>=90,'countered '+countered);
 // Declined, failed, and answered by the second of two.
 {
  const {actor,g:quiet,hero}=scene(knight),g={...quiet,defensiveWindows:true,outcomeWindows:true},bolt=ownedPreparedCasts(actor,quiet).find(r=>r.spell.name==='Fireball')!.spell;
  const a=wizard(bolt,4,12,'a'),b=wizard(bolt,5,12,'b'),state=[actor,hero('foe',13),a,b];
  const request=[...publishedPreparedCandidates(initialCombatantSnapshot(state),actor.id,'two',g,'Fireball')].find(r=>r.targetIds.join()==='foe')!;
  assert.ok(request);assert.equal(bestPublishedCast(initialCombatantSnapshot(state),actor.id,'pick',g)?.request.actionId,request.actionId,'a wizard who could counter it does not keep the knight from casting');
  const by=(r:ReturnType<typeof play>,id:string)=>r.snapshot.state.find(c=>c.id===id)!;
  const no=play(state,native(request,g,.99),[false,false]);
  assert.deepEqual([no.status,no.offers,spent(by(no,'a')),by(no,'a').reactionAvailable],['completed',2,false,true]);assert.ok(by(no,'foe').currentHp<900);
  const first=play(state,native(request,g,.99),[true]);
  assert.deepEqual([first.status,first.offers,spent(by(first,'b')),by(first,'b').reactionAvailable,by(first,'foe').currentHp],['disrupted',1,false,true,900],'nobody is asked about a spell already stopped');
  const second=play(state,native(request,g,.99),[false,true]);
  assert.deepEqual([second.status,second.offers,spent(by(second,'a')),spent(by(second,'b'))],['disrupted',2,false,true]);
  const failed=play(state.map(c=>c.id==='a'?{...c,spellcasters:[{...c.spellcasters![0],attackBonus:0}]}:c),native(request,g,0),[true,false]);
  assert.deepEqual([failed.status,failed.offers,spent(by(failed,'a'))],['completed',2,true]);assert.ok(by(failed,'foe').currentHp<900);
  assert.equal(play(state.map(c=>({...c,feats:undefined})),native(request,g,.99),[]).offers,0,'requires the feat');
  assert.equal(play(state.map(c=>c.id==='foe'?c:{...c,spellcasters:c.spellcasters?.map(s=>({...s,preparedSlots:{10:[{spellName:null,expended:false}]}}))}),native(request,g,.99),[]).offers,0,'requires the spell');
 }
 // Spellbound Strike, and the innate castings with resolvers of their own.
 const placed=(encounter:StrikeGeometry['encounter'],pick:(c:Combatant)=>boolean)=>{
  const open={...encounter,gridWidth:30,gridHeight:20,terrainTiles:[],ambientLight:'bright' as const},actor:Combatant={...initializeCombatants([],open,[]).find(pick)!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
  const strike={encounter:open,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:6,defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
  return {actor,strike,ground:{encounter:open,tileMap:strike.tileMap,strike}};
 };
 const basic=(request:ActionRequest,ground:ReturnType<typeof placed>['ground'],roll:number):Step=>(snapshot,decision)=>{
  const r=decision?resumeCombatAction(snapshot,decision,snapshot.revision,ground,{next:()=>roll}):dispatchCombatAction(snapshot,request,snapshot.revision,ground,{next:()=>roll});
  assert.ok(r.route.route==='resolver',JSON.stringify(r.route));
  return {status:r.route.result.status,snapshot:r.snapshot};
 };
 const victim=(x:number)=>scene(knight).hero('foe',x);
 {
  const {actor,strike}=placed(CAPTAIN,c=>c.sourceEnemyId==='s5-boss-tide-arcanist'),foe=victim(7),slow=actor.abilities!.find(a=>a.name==='Slow')!,state=[actor,foe,wizard(slow.spell!,4,12)];
  const request=weaponDeliveredSaveRequest(reviewedSaveAbilityRequest('spellbound',actor.id,enemySaveSpellId(actor.sourceEnemyId!,slow),{kind:'direct',targetId:foe.id}),ownedWeaponDelivery(actor,strike)!.weaponId);
  const stopped=play(state,native(request,strike,.99),[true]);
  assert.deepEqual([stopped.status,stopped.offers,stopped.snapshot.state[0].actionsRemaining,stopped.snapshot.state[1].currentHp],['disrupted',1,0,900]);
  const on=play(state,native(request,strike,.99),[false]);
  assert.equal(on.status,'completed');assert.ok(on.snapshot.state[1].currentHp<900);
 }
 {
  const {actor,ground}=placed(FOUNDRY,c=>c.sourceEnemyId==='s3-foundry-earth-scamp'),state=[actor,wizard({name:'Enlarge',rank:2},4,12)];
  for(const take of [true,false]){
   const r=play(state,basic(innateSelfSizeRequest('grow',actor.id),ground,.99),[take]);
   assert.deepEqual([r.status,r.offers,r.snapshot.state[0].size,r.snapshot.state[0].abilityResources?.entries[0].uses.length],[take?'disrupted':'completed',1,take?actor.size:'Large',1]);
  }
 }
 {
  const {actor,ground}=placed(FOUNDRY,c=>c.name.includes('Stalker Automaton')),state=[actor,wizard({name:'Translocate',rank:4},4,12)];
  for(const take of [true,false]){
   const r=play(state,basic(innateTeleportRequest('blink',actor.id,20,4),ground,.99),[take]);
   assert.deepEqual([r.status,r.offers,r.snapshot.state[0].x],[take?'disrupted':'completed',1,take?4:20]);
  }
 }
 {
  const fight=Object.values(createInitialCampaignState().sessions.find(s=>s.sessionNumber===2)!.nodes).flatMap(n=>n.type==='combat'?[n.encounter]:[]).find(e=>initializeCombatants([],e,[]).some(c=>ownedInnateAura(c)))!;
  const {actor,ground}=placed(fight,c=>!!ownedInnateAura(c)),foe={...victim(5),level:0},state=[actor,foe,wizard({name:'Bane',rank:1},4,12)];
  const choice=(value:ReviewedAuraEncounter)=>{const c=chooseInnateAuraAction(value.snapshot.state[0],value,ground);assert.equal(c?.kind,'cast');return c as Extract<NonNullable<typeof c>,{kind:'cast'}>;};
  const cast=(snapshot:ReviewedAuraEncounter['snapshot'])=>{const value={snapshot,authority:{groups:[],applications:[],nowSeconds:6}},c=choice(value);return executeReviewedPaidAuraCast(value,snapshot.revision,'bane',c.selection,c.review,ground,{next:()=>.5});};
  const early=cast(initialCombatantSnapshot(state));
  assert.ok(early.status==='rejected'&&early.reason===CAST_WAITS,'the heroes are asked first');
  for(const take of [true,false]){
   const begun=play(state,basic(beginCastRequest('begin',actor.id),ground,.99),[take]),done=cast(begun.snapshot);
   assert.deepEqual([begun.offers,done.status,done.value.authority.groups.length,done.value.snapshot.state[0].actionsRemaining,spent(done.value.snapshot.state[2])],[1,take?'disrupted':'completed',take?0:1,1,take]);
  }
 }
 console.log('Counterspell: '+countered+' printed creature spells stop for it, and so do a Spellbound Strike, innate Enlarge, Translocate and Bane.');
}
