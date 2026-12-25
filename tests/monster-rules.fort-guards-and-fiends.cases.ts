import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {chooseNativeEnemyActivity,routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {choosePublishedStrikeSeries} from '../src/lib/rules/integration/publishedStrikeSeries';
import {dispatchCombatAction,immediateNativeFollowupHit,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {advancePersistentAfflictions} from '../src/lib/rules/integration/afflictionConditions';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
import {loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
import {guildDuty} from '../src/lib/rules/integration/guildDuty';
import {auraContacts,settleAuraContact} from '../src/lib/rules/integration/creatureSaveAuras';
import {fortEncounter} from './fortEncounter';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';

/** One placed creature, as the campaign places it, and people around it. */
function board(placement:unknown){
 const encounter={id:'fort',title:'Fort',gridWidth:30,gridHeight:30,ambientLight:'bright',terrainTiles:[],pcSpawns:[],flagEffects:[],enemies:[placement]} as unknown as CombatEncounterData;
 const tileMap=buildTileMap([]),me={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,x:10,y:10,zFt:0,actionsRemaining:3} as Combatant;
 const foe=(id:string,x:number,y:number,ac=5):Combatant=>({...guardTarget,id,name:id,side:'pc',x,y,zFt:0,ac,currentHp:900,maxHp:900,conditions:[],reactionAvailable:false,immunities:[],resistances:[],weaknesses:[]});
 const strike=(over:object={})=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:me.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true,...over});
 return {encounter,tileMap,me,foe,strike};
}
const place=(compendiumId:string)=>instantiateCreature({compendiumId,id:'guard',spawnX:10,spawnY:10});
/** One whole turn, as the board plays it: activities first, then the ordinary decision. */
function turn(b:ReturnType<typeof board>,people:Combatant[],draw:()=>number=()=>.5){
 let snapshot=initialCombatantSnapshot([b.me,...people]);const did:string[]=[];
 for(let step=0;step<6;step++){
  const actor=snapshot.state.find(c=>c.id===b.me.id)!,strike=b.strike({immediateFollowupHit:immediateNativeFollowupHit(snapshot)}) as never,geometry={encounter:b.encounter,tileMap:b.tileMap,strike} as never;
  const activity=chooseNativeEnemyActivity(snapshot,actor.id,'activity-'+step,strike);
  if(activity){
   const route=routeNativeDamageRequest(snapshot,activity,strike,{next:()=>.5})!.route;
   assert.ok(route.kind==='native'&&route.result.status==='completed','the activity settles');
   snapshot=route.result.snapshot;did.push(activity.actionId);continue;
  }
  const decision=decideEnemyAction(actor,snapshot.state,b.encounter,b.tileMap,1,[],[],geometry,draw);
  if(decision.type==='end')break;
  const request=decision.type==='move'||decision.type==='fly'?undefined:nativeEnemyDecisionRequest('step-'+step,actor,decision);
  if(!request)break;
  const run=dispatchCombatAction(snapshot,request,snapshot.revision,geometry,{next:()=>.5});
  assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',decision.type+' settles');
  snapshot=run.snapshot;did.push(decision.thirdAction?.kind??decision.type);
 }
 return {did,snapshot,actor:snapshot.state.find(c=>c.id===b.me.id)!};
}

{ // The phalanx on the wall uses its published abilities: javelins from afar, then shields up.
 const placement=fortEncounter().enemies.find(e=>e.id==='s8-fort-bastion-phalanx')!;
 const b=board({...placement,spawnElevationFt:0}),played=turn(b,[b.foe('far',18,11)]);
 assert.match(played.did[0],/hurl-javelins/);
 assert.match(played.did[1],/shields-up/);
 assert.equal(played.actor.actionsRemaining,0);
 assert.deepEqual(played.actor.compiledEffects?.modifiers.map(m=>[m.member.type,m.member.value]),[['circumstance',2]]);
 const roots=new Map([[b.me.id,b.me.monsterSaveRoot!]]),store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}};
 const value={version:1,identity:'wall',snapshot:played.snapshot,ownerId:b.me.id,round:1,sequence:3,presentedReceipts:played.snapshot.receipts.length,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'} as never;
 saveEncounterCheckpoint(storage as never,'k',value,roots,undefined,undefined,undefined,undefined,undefined,b.encounter);
 assert.equal(loadEncounterCheckpoint(storage as never,'k','wall',roots,undefined,undefined,undefined,undefined,undefined,b.encounter).status,'loaded','a saved fight keeps the shields');
 assert.match(turn(b,[b.foe('near',14,11)]).did[0],/spears-out/);
}
{ // Wing Snap is used once a turn, and the turn goes on after it.
 const b=board(place('pathfinder-monster-core:VbN33np2jBfaxhAz')),near=b.foe('near',11,10);
 assert.ok(choosePublishedStrikeSeries(b.me,[b.me,near],b.strike() as never));
 const used={...b.me,turnSourceUses:['pathfinder-monster-core:VbN33np2jBfaxhAz/item:'+wingSnapId()]};
 assert.equal(choosePublishedStrikeSeries(used,[used,near],b.strike() as never),undefined);
}
{ // Despairing Shriek frightens only holy creatures that fail.
 const b=board(place('pathfinder-monster-core:VbN33np2jBfaxhAz')),weak={fortitude:-20,reflex:-20,will:-20};
 const people=[{...b.foe('holy',12,10),traits:['Holy'],saves:weak},{...b.foe('plain',12,11),saves:weak},{...b.foe('fearless',12,12),traits:['holy'],immunities:['fear'],saves:weak}] as Combatant[];
 const start=initialCombatantSnapshot([b.me,...people]),shriek=reviewedSaveAbilityRequest('shriek',b.me.id,PUBLISHED_MONSTER_SAVE_PREFIX+'pathfinder-monster-core:VbN33np2jBfaxhAz/despairing-shriek',{kind:'area'});
 const route=routeNativeDamageRequest(start,shriek,b.strike() as never,{next:()=>.3})!.route;
 assert.ok(route.kind==='native'&&route.result.status==='completed');
 const fright=Object.fromEntries(route.result.snapshot.state.filter(c=>c.side==='pc').map(c=>[c.id,c.conditions.find(x=>x.name==='Frightened')?.value]));
 assert.deepEqual(fright,{holy:2,plain:undefined,fearless:undefined});
 assert.ok(route.result.snapshot.state.filter(c=>c.side==='pc').every(c=>c.currentHp<900),'the sound hurts everyone');
}
{ // The commodore sets up at most once, and then attacks whoever is in reach.
 const b=board(place('pathfinder-npc-core:fadWrz7SnifBx4yz'));
 for(const draw of [.01,.3,.5,.7,.99]){
  const {did}=turn(b,[b.foe('one',11,10,20),b.foe('two',11,11,20)],()=>draw),attack=did.findIndex(d=>['strike','shove','trip','grapple','disarm'].includes(d));
  assert.ok(attack>=0&&attack<=1,'he attacks by his second action: '+did.join(', '));
 }
}
{ // Bogwid fever: nothing for a day, then it weakens the victim and keeps wounds open.
 const b=board(place('pathfinder-monster-core:UuAvrw7KUEjOM6uN')),victim={...b.foe('victim',11,10),saves:{fortitude:5,reflex:5,will:5}} as Combatant,tentacle=b.me.weapons.find(w=>w.name==='Tentacle')!;
 const geometry={encounter:b.encounter,tileMap:b.tileMap,strike:b.strike()} as never,start=initialCombatantSnapshot([b.me,victim]);
 const run=dispatchCombatAction(start,strikeRequest('tentacle',b.me.id,victim.id,tentacle.id),0,geometry,{next:()=>.4});
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed');
 const bitten=run.snapshot.state.find(c=>c.id===victim.id)!;
 assert.ok(bitten.conditions.some(c=>c.affliction)&&!bitten.conditions.some(c=>c.name==='Enfeebled'),'it has an onset');
 const later=(seconds:number,degree:'failure'|'success')=>advancePersistentAfflictions(bitten.conditions,victim.id,seconds,()=>degree,()=>1,'disease').conditions;
 assert.equal(later(86399,'failure').some(c=>c.name==='Enfeebled'),false);
 assert.equal(later(86400,'failure').find(c=>c.name==='Enfeebled')?.value,1);
 const second=advancePersistentAfflictions(later(86400,'failure'),victim.id,172800,()=>'failure',()=>1,'disease').conditions;
 assert.equal(second.find(c=>c.name==='Enfeebled')?.value,2);
 assert.equal(persistentRecoveryDC({...victim,conditions:[...second]},'bleed'),17);
 assert.equal(persistentRecoveryDC({...victim,conditions:[...second]},'fire'),15);
}
{ // A shriezyx scurries up and claws for one action, once a turn.
 const b=board(place('pathfinder-monster-core-2:RGxxXsAMHngLOsCk')),{did,actor}=turn(b,[b.foe('prey',14,10)]);
 assert.equal(did[0],'authored-charge');
 assert.equal(did.filter(d=>d==='authored-charge').length,1);
 assert.match(did[1],/flash-web/,'then it shoots its web');
 assert.equal(actor.actionsRemaining,0);
}
const save=(b:ReturnType<typeof board>,root:string,slug:string,people:Combatant[],targeting:object,roll=.3)=>{
 const route=routeNativeDamageRequest(initialCombatantSnapshot([b.me,...people]),reviewedSaveAbilityRequest(slug,b.me.id,PUBLISHED_MONSTER_SAVE_PREFIX+root+'/'+slug,targeting as never),b.strike() as never,{next:()=>roll})!.route;
 assert.ok(route.kind==='native'&&route.result.status==='completed',slug+' settles');
 return route.result.snapshot;
};
{ // Flash Web holds until an Escape, and so does the sickness.
 const root='pathfinder-monster-core-2:RGxxXsAMHngLOsCk',b=board(place(root)),stuck=save(b,root,'flash-web',[{...b.foe('prey',14,10),saves:{fortitude:0,reflex:-20,will:0}} as Combatant],{kind:'direct',targetId:'prey'}).state.find(c=>c.id==='prey')!;
 const web=stuck.conditions.find(c=>c.name==='Immobilized')!;
 assert.deepEqual([web.escapeBound,web.spellDC],[true,20]);
 const strong={...stuck,saves:{fortitude:90,reflex:0,will:0}} as Combatant;
 assert.equal(settleRetch(strong,20),null,'it cannot Retch in the web');
 assert.equal(settleRetch({...strong,conditions:strong.conditions.filter(c=>c!==web)},20)?.remaining,0);
}
{ // The commodore calls his own guild to action, and only his fight makes his duty count.
 const fight=fortEncounter('enc-s8-semaphore-climax'),kest=fight.enemies.find(e=>e.id==='s8-boss-harlan-kest')!;
 assert.equal(kest.guildBusiness,true);
 assert.equal(fight.enemies.filter(e=>e.guild===kest.guild).length,4,'both coarti devils, the vordine and he');
 const encounter={...fight,terrainTiles:[]} as CombatEncounterData,team=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy').map((c,i)=>({...c,x:10+3*i,y:10,zFt:0})),leader=team.find(c=>c.sourceEnemyId===kest.id)!;
 const g={encounter,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:leader.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true} as never;
 const call=chooseNativeEnemyActivity(initialCombatantSnapshot([{...leader,actionsRemaining:3},...team.filter(c=>c!==leader),{...board(kest).foe('pc',10,11)}]),leader.id,'call',g);
 assert.match(call?.actionId??'',/call-to-action/);
 assert.deepEqual([...call!.targetIds].sort(),team.map(c=>c.id).sort());
 const hammer=leader.weapons.find(w=>w.name==='Light Hammer')!,fist=leader.weapons.find(w=>w.name==='Fist')!;
 assert.deepEqual([guildDuty(leader,hammer,encounter)?.attack,guildDuty(leader,fist,encounter)],[2,undefined]);
 assert.equal(guildDuty(leader,hammer,{enemies:encounter.enemies.map(({guildBusiness:_,...e})=>e)} as never),undefined);
}
{ // The heap's spores draw a creature in until the heap attacks it.
 const b=board(place('pathfinder-monster-core:2A7jnl9tpmeTBkQy')),weak={...b.foe('dreamer',16,10),saves:{fortitude:0,reflex:0,will:-20}} as Combatant,g=b.strike({turnOwnerId:weak.id}) as never;
 const contact=auraContacts([b.me,weak],weak,'start',g)[0];
 assert.equal(contact.aura.aura.id.endsWith('pCbQWvnnKijSXzRs'),true);
 const drawn=settleAuraContact([b.me,weak],contact,g,'spores',()=>5).state.find(c=>c.id===weak.id)!;
 assert.deepEqual(drawn.conditions.map(c=>c.name).sort(),['Fascinated','Off-Guard']);
 assert.equal(auraContacts([b.me,drawn],drawn,'start',g).length,0,'it does not save again while drawn in');
}
function wingSnapId(){
 const b=board(place('pathfinder-monster-core:VbN33np2jBfaxhAz')),near=b.foe('near',11,10),chosen=choosePublishedStrikeSeries(b.me,[b.me,near],b.strike() as never)!;
 const run=dispatchCombatAction(initialCombatantSnapshot([b.me,near]),nativeEnemyDecisionRequest('snap',b.me,{type:'strike-series',strikeSeries:chosen} as never)!,0,{encounter:b.encounter,tileMap:b.tileMap,strike:b.strike()} as never,{next:()=>.5});
 return run.snapshot.state.find(c=>c.id===b.me.id)!.turnSourceUses![0].split('/item:')[1];
}
console.log('Fort guards and fiends: Shields Up!, Wing Snap once a turn, Despairing Shriek, a boss that attacks, Bogwid Fever, Clicking Scurry, Flash Web, Call to Action, Sworn Duty and Mirage Spores.');
