// Every spell that is an aura, cast and Sustained the way the board does it:
// who it reaches, what they gain, when it ends, and that a saved fight restores it.
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {restoredBoardPaidAuras} from '../src/lib/rules/integration/boardPaidAuraCheckpoint';
import {paidAuraReview} from '../src/lib/rules/integration/compiledSpellAuras';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {reviewedAuraCheckClock,settleReviewedAuraBoundary,withAuraTurnEnds} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {auraSummary,executeReviewedPaidAuraCast} from '../src/lib/rules/integration/reviewedAuraCast';
import {reviewedAuraRadius} from '../src/lib/rules/integration/reviewedAuraMembership';
import {opposingAuraTarget,opposingPolicyForReview} from '../src/lib/rules/integration/reviewedOpposingAura';
import {executeReviewedAuraLifecycle,type ReviewedAuraEncounter} from '../src/lib/rules/integration/reviewedAuraTransactions';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import type {Combatant,CombatEncounterData,SpellEntry} from '../src/types/pf2e';

const level=12,arena={id:'spell-auras',title:'Auras',subtitle:'Fixture',description:'Auras',severity:'Low',xpReward:0,gridWidth:30,gridHeight:30,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0}]} as unknown as CombatEncounterData;
const tileMap=new Map(),never={next:():number=>{throw Error('Unexpected die');}};
const at=(turnOwnerId:string,round:number,authority?:ReviewedAuraEncounter['authority'])=>({encounter:arena,tileMap,movementConsequences:{encounterLevel:level,hazardsDisabled:false,turnOwnerId},strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round,nowSeconds:round*6,turnOwnerId,defensiveWindows:false,outcomeWindows:false,...(authority?{reviewedAuras:authority}:{})}}) as unknown as GroundGeometry;
/** A caster at the corner; friends 5 and 25 feet away, foes 10 and 25 feet away. */
function table(className:string,spells:readonly SpellEntry[]):Combatant[]{
 const party=[{...buildCharacterSheetFromDraft(createRecommendedDraft(className,level)),id:'caster'}] as never;
 const me=initializeCombatants(party,arena,[]).find(c=>c.sourceCharacterId==='caster')!;
 const caster={...me,id:'caster',x:0,y:0,actionsRemaining:3,focusPointsCurrent:3,focusPointsMax:3,reactionAvailable:false,focusSpells:spells.filter(s=>s.isFocus),
  spellcasters:me.spellcasters!.map((s,i)=>i?s:{...s,castingType:'spontaneous' as const,slotsMax:{1:3,2:3,3:3},slotsUsed:{},spells:spells.filter(s=>!s.isFocus) as SpellEntry[]})} as Combatant;
 const body=(id:string,x:number,over:Partial<Combatant>={})=>({...caster,id,name:id,sourceCharacterId:undefined,x,y:1,spellcasters:[],focusSpells:[],heroPoints:0,ac:20,...over}) as Combatant;
 return [caster,body('near',1),body('away',5),body('foe',2,{side:'enemy'}),body('far-foe',5,{side:'enemy',y:2})];
}
/** The board: cast, Sustain, end turns, and settle after every commit as its hook does. */
function board(actors:readonly Combatant[]){
 let value:ReviewedAuraEncounter={snapshot:initialCombatantSnapshot([...actors]),authority:{groups:[],applications:[],nowSeconds:6}},round=1,sequence=0;
 const settle=()=>{
  const now=round*6,event=now>value.authority.nowSeconds!?{kind:'time' as const,nowSeconds:now}:undefined,next=settleReviewedAuraBoundary(value.snapshot.state,arena,tileMap,withAuraTurnEnds(value.authority,value.snapshot.receipts),event);
  value={snapshot:{...value.snapshot,state:next.actors},authority:next.authority};
  // A saved fight rebuilds exactly this from its receipts; who is inside is a set.
  const sorted=(a:ReviewedAuraEncounter['authority'])=>({...a,groups:a.groups.map(g=>({...g,members:g.members.map(m=>JSON.stringify(m)).sort()}))});
  assert.deepEqual(sorted(restoredBoardPaidAuras(value.snapshot,arena,round,now)),sorted(value.authority));
 };
 const clock=()=>reviewedAuraCheckClock(value.snapshot.state,arena,tileMap,value.authority),find=(id:string)=>value.snapshot.state.find(c=>c.id===id)!;
 return {
  find,value:()=>value,
  cast(name:string,by='caster',random:{next():number}=never,against?:string){
   const option=buildCastOptions(find(by)).find(o=>o.usable&&o.spell.name===name)!,rank=option.defaultRank??option.spell.rank,review=paidAuraReview(option.spell)!;
   assert.ok(review,name);
   const result=executeReviewedPaidAuraCast(value,value.snapshot.revision,'cast-'+(++sequence),{actorId:by,optionKey:option.key,rank,actionCost:option.spell.actions as 1|2|3},review,at(by,round),random,against);
   if(result.status==='completed'){value=result.value;settle();}
   return {status:result.status,why:'reason' in result?result.reason:'',said:auraSummary(review,value)};
  },
  sustain(index=0,random:{next():number}=never){
   const result=executeReviewedAuraLifecycle(value,value.snapshot.revision,'sustain-'+(++sequence),'caster',value.authority.groups[index].id,'sustain',at('caster',round),random);
   if(result.status==='completed'){value=result.value;settle();}
   return result.status;
  },
  /** The caster ends their turn, and a new round comes to them. */
  next(){
   const ended=executeEndTurn(value.snapshot,endTurnRequest('end-'+(++sequence),'caster'),{turnOwnerId:'caster',round,encounterId:arena.id,sizeGeometry:{encounter:arena,tileMap}} as never,value.snapshot.revision,never);
   assert.equal(ended.status,'completed',JSON.stringify('issues' in ended?ended.issues:''));
   value={...value,snapshot:ended.snapshot as typeof value.snapshot};settle();round++;
   value={...value,snapshot:{...value.snapshot,state:value.snapshot.state.map(c=>({...c,actionsRemaining:3}))}};settle();
  },
  radius:()=>value.authority.applications.map(a=>reviewedAuraRadius(a.application)),
  gets:(selector:string)=>value.snapshot.state.map(c=>stackModifiers(liveCompiledModifiers(c,selector,undefined,clock())).total),
  resists:()=>value.snapshot.state.map(c=>projectPacketDefenses(c,clock()).resistances.find(r=>r.type==='all-damage')?.value??0),
  strike(by:string,target:string,natural:number){
   const me=find(by),result=dispatchCombatAction(value.snapshot,strikeRequest('strike-'+(++sequence),by,target,me.weapons[0].id),value.snapshot.revision,at(by,round,value.authority),{next:()=>(natural-0.5)/20});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route).slice(0,500));
   return result.snapshot.state.find(c=>c.id===target)!.currentHp;
  }
 };
}
const spell=(name:string,rank=1,focus=false)=>resolveSpellEntry(name,rank,focus?'focus':'divine',level,focus);
export function spellAuraCases(){
 // Bonus auras: the caster and friends inside, never a foe; growth once a round, not on the turn it is cast.
 for(const [name,selector] of [['Bless','attack'],['Benediction','ac']]){
  const b=board(table('Cleric',[spell(name)])),done=b.cast(name);
  assert.equal(done.status,'completed',name+' '+done.why);
  assert.match(done.said,selector==='ac'?/^15-ft aura: you and allies inside get \+1 status to AC\.$/:/\+1 status to attack rolls/);
  assert.deepEqual(b.gets(selector),[1,1,0,0,0],name);
  assert.equal(b.sustain(),'rejected','not on the turn it is cast');
  b.next();
  assert.equal(b.sustain(),'completed');assert.equal(b.sustain(),'rejected','once a round');
  assert.deepEqual([b.radius(),b.gets(selector)],[[25],[1,1,1,0,0]],name);
  // It lasts its minute without another Sustain.
  for(let r=3;r<=10;r++)b.next();
  assert.deepEqual(b.radius(),[25]);b.next();assert.deepEqual(b.radius(),[]);
 }
 // Penalty auras: foes who fail a save against the caster's own DC. The rest try again as it grows.
 for(const [name,selector] of [['Bane','attack'],['Malediction','ac']]){
  const b=board(table('Cleric',[spell(name)]).map(c=>c.id==='far-foe'?{...c,x:3}:c));
  assert.equal(b.cast(name,'caster',{next:()=>0.999}).status,'completed');
  assert.deepEqual(b.gets(selector),[0,0,0,0,0],'a success is not affected');
  b.next();assert.equal(b.sustain(0,{next:()=>0}),'completed');
  assert.deepEqual([b.radius(),b.gets(selector)],[[20],[0,0,0,-1,-1]],name);
 }
 // The new AC reaches a real Strike: a roll that just hits misses inside Benediction.
 const plain=table('Cleric',[spell('Benediction')]),attack=(b:ReturnType<typeof board>,n:number)=>b.strike('foe','near',n)<b.find('near').currentHp;
 const hits=Array.from({length:18},(_,i)=>i+2).find(n=>attack(board(plain.map(c=>c.id==='near'?{...c,ac:36}:c)),n))!;
 const blessed=board(plain.map(c=>c.id==='near'?{...c,ac:36}:c));
 assert.ok(hits>2&&hits<20,String(hits));
 assert.equal(blessed.cast('Benediction').status,'completed');
 assert.equal(attack(blessed,hits),false);
 // Benediction and Malediction can counteract each other, and nothing else.
 {
  const actors=table('Cleric',[spell('Malediction')]),rival=table('Cleric',[spell('Benediction'),spell('Bless')])[0];
  const b=board([{...actors[0]},...actors.slice(1).map(c=>c.id==='near'?{...rival,id:'near',name:'near',x:1,y:1,side:'enemy' as const}:c)]);
  assert.equal(b.cast('Malediction','caster',{next:()=>0}).status,'completed');
  const {value}=b,group=value().authority.groups[0].id,me=b.find('near'),found=(name:string)=>{const review=paidAuraReview(spell(name))!;return opposingAuraTarget(value(),me,group,15,tileMap,opposingPolicyForReview(review)!);};
  assert.equal(found('Bless'),undefined);
  assert.equal(found('Benediction')?.dc,value().snapshot.receipts[0].changes[1].data.castDC);
 }
 // Protective Wards: 5 ft larger with every Sustain, to 30 ft, and over once a turn passes without one.
 {
  const b=board(table('Wizard',[spell('Protective Wards',1,true)])),done=b.cast('Protective Wards');
  assert.equal(done.status,'completed',done.why);
  assert.deepEqual([b.radius(),b.gets('ac'),b.find('caster').focusPointsCurrent],[[5],[1,1,0,0,0],2]);
  assert.deepEqual([b.sustain(),b.sustain(),b.sustain()],['completed','completed','rejected']);
  assert.deepEqual(b.radius(),[15]);
  b.next();assert.deepEqual([b.sustain(),b.sustain(),b.sustain()],['completed','completed','completed']);
  assert.deepEqual([b.radius(),b.gets('ac')],[[30],[1,1,1,0,0]]);
  b.next();assert.equal(b.sustain(),'completed','renewed at its largest');assert.equal(b.sustain(),'rejected','nothing more to gain');
  assert.deepEqual(b.radius(),[30]);
  b.next();assert.deepEqual(b.radius(),[30],'still up through the next turn');
  b.next();assert.deepEqual([b.radius(),b.gets('ac')],[[],[0,0,0,0,0]],'one turn without a Sustain ends it');
 }
 // Protector's Sphere: resistance to all damage that grows with rank, in a real Strike too.
 {
  const actors=table('Cleric',[spell("Protector's Sphere",1,true)]),bare=board(actors),b=board(actors),before=bare.find('near').currentHp;
  const done=b.cast("Protector's Sphere");
  assert.equal(done.status,'completed',done.why);
  assert.deepEqual(b.resists(),[5,5,0,0,0],'rank 6: 3, and 1 more for each rank over 4');
  const lost=before-bare.strike('foe','near',19),less=before-b.strike('foe','near',19);
  assert.ok(lost>5);assert.equal(less,lost-5);
  b.next();assert.equal(b.sustain(),'completed');assert.equal(b.sustain(),'rejected','it does not grow');
  b.next();assert.deepEqual(b.resists(),[5,5,0,0,0]);b.next();assert.deepEqual(b.resists(),[0,0,0,0,0]);
 }
 console.log('Spell auras on the board: membership, growth, saves, Sustain, expiry and saved fights');
}
