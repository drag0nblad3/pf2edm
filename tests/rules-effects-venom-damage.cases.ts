import assert from 'node:assert/strict';
import {S6_FOGFEN_AMBUSH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionSixEncounters';
import {RAW_WAREHOUSE_BREACH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionThreeEncounterPart02';
import type {Combatant,CombatEncounterData,ConditionInstance} from '../src/types/pf2e';
import {bindPublishedMonsterSave,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {publishedAffliction} from '../src/lib/rules/imports/publishedAfflictions';
import {settlePersistentAfflictionExposure,advancePersistentAfflictions,persistentAfflictionIssue,type AfflictionDamagePort} from '../src/lib/rules/integration/afflictionConditions';
import {wakeFromAffliction} from '../src/lib/rules/integration/afflictionSleep';
import {removeCondition} from '../src/lib/rules/combat/conditionState';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {exposureCheck,STRIKE_AFFLICTION,RESERVOIR_SPEND,reservoirWeapon,reservoirRefillRequest} from '../src/lib/rules/integration/strikeAffliction';
import {monsterGrabRequest,reviewedGrabWeapon} from '../src/lib/rules/integration/monsterGrab';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {planCampaignAfflictionAdvance} from '../src/lib/campaigns/campaignAfflictions';

const fixtures=[
 ['pathfinder-monster-core:1uVwkGlqYzyWaDMy',8,8,24],
 ['pathfinder-monster-core:NRBgcu0LkXXp8mtp',4,4,36],
 ['pathfinder-monster-core:uzH85ifDz5GU525p',6,8,24],
 ["pathfinder-monster-core-2:4SfnQzORMdmBsp49",0,6,24],
 ["pathfinder-monster-core-2:KIwZekBcdyBX8X9k",4,6,36],
 ["pathfinder-monster-core-2:rVzdgqUn7slx2WSS",6,6,24],
 ["pathfinder-monster-core:A4VgQIHsqJKssQOM",4,6,36],
 ["pathfinder-monster-core:nFhAJSpbJz1w71EU",4,4,36],
 ["pathfinder-monster-core-2:cneF8jYlvluvLkZM",6,6,36],
 ["pathfinder-monster-core:Rr1u6WvZEdPw1s6v",6,6,24],
 ["pathfinder-monster-core-2:V96EY8vLy7alnun9",6,6,36],
] as const;
for(const [root,first,second,max] of fixtures){
 const b=publishedAffliction(root)!;
 assert.ok(b);
 assert.equal(b.review.definition.maximumSeconds,max);
 const source=b.source.rootId+'/item:'+b.source.itemId;
 const exposure={kind:'expose' as const,instanceId:'venom-instance',ownerId:'origin',recipientId:'victim',nowSeconds:0};
 let hits:number[]=[];
 const port:AfflictionDamagePort=(d,conditions)=>{assert.deepEqual(d.traits,b.traits);hits.push(d.packets[0].amount);return {conditions,dead:false};};
 if(first)assert.throws(()=>settlePersistentAfflictionExposure([],source,exposure,'failure',s=>s),/damage authority/);
 const initial=settlePersistentAfflictionExposure([],source,exposure,'failure',s=>s,port);
 assert.deepEqual(hits,first?[first]:[]);
 assert.equal(persistentAfflictionIssue(initial.conditions,'victim'),undefined);
 assert.equal(initial.conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.stage,1);
 const restored=JSON.parse(JSON.stringify(initial.conditions)) as ConditionInstance[];
 const next=advancePersistentAfflictions(restored,'victim',6,input=>{assert.deepEqual(input.originTraits,b.originTraits);assert.deepEqual(input.traits,b.traits);return 'failure';},s=>s,'poison',port);
 assert.deepEqual(hits,first?[first,second]:[second]);
 if(root.includes('4Sfn'))assert.ok(initial.conditions.some(c=>c.name==='Stupefied'&&c.value===1));
 if(root.includes('Rr1u'))assert.ok(next.conditions.some(c=>c.name==='Enfeebled'&&c.value===2));
 if(root.includes('nFhA'))assert.ok(next.conditions.some(c=>c.name==='Stupefied'&&c.value===2));
 if(root.includes('A4Vg')||root.includes('cneF')){
  const third=advancePersistentAfflictions(next.conditions,'victim',12,()=> 'failure',s=>s,'poison',port);
  assert.ok(third.conditions.some(c=>c.name===(root.includes('A4Vg')?'Clumsy':'Stupefied')&&c.value===2));
  assert.ok(!third.conditions.some(c=>c.name===(root.includes('A4Vg')?'Clumsy':'Stupefied')&&c.value===1&&c.afflictionGrant));
 }
 if(root.includes('V96EY8')){
  assert.equal(b.dc,21);
  assert.ok(initial.conditions.some(c=>c.name==='Stupefied'&&c.value===1));
  assert.ok(!initial.conditions.some(c=>c.name==='Confused'));
  assert.ok(next.conditions.some(c=>c.name==='Confused'&&c.afflictionGrant));
  const third=advancePersistentAfflictions(next.conditions,'victim',12,()=> 'failure',s=>s,'poison',port);
  assert.deepEqual(hits,[6,6,12]);
  assert.ok(third.conditions.some(c=>c.name==='Confused'&&c.afflictionGrant));
  assert.ok(third.conditions.some(c=>c.name==='Stupefied'&&c.value===1));
  const recovered=advancePersistentAfflictions(next.conditions,'victim',12,()=> 'success',s=>s,'poison',port);
  assert.ok(!recovered.conditions.some(c=>c.name==='Confused'));
  assert.ok(recovered.conditions.some(c=>c.name==='Stupefied'&&c.value===1));
 }
 if(root.includes('NRBg')){
  assert.ok(next.conditions.some(c=>c.name==='Off-Guard'&&c.afflictionGrant));
  const third=advancePersistentAfflictions(next.conditions,'victim',12,()=> 'failure',s=>s,'poison',port);
  assert.ok(third.conditions.some(c=>c.name==='Clumsy'&&c.value===1));
  assert.ok(third.conditions.some(c=>c.name==='Fatigued'));
  assert.ok(!third.conditions.some(c=>c.name==='Off-Guard'));
 }
 if(root.includes('uzH'))assert.ok(next.conditions.some(c=>c.name==='Enfeebled'&&c.value===1));
 const repeated=settlePersistentAfflictionExposure(initial.conditions,source,{...exposure,instanceId:'second',nowSeconds:1},'failure',s=>s,port);
 assert.equal(repeated.conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.startedAt,0);
 assert.equal(repeated.conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.nextSaveAt,6);
 hits=[];
 const cured=advancePersistentAfflictions(initial.conditions,'victim',6,()=> 'criticalSuccess',s=>s,'poison',port);
 assert.deepEqual(cured.conditions,[]);
 assert.deepEqual(hits,[]);
 const timed=advancePersistentAfflictions(initial.conditions,'victim',max,()=> 'failure',s=>s,'poison',port);
 assert.deepEqual(timed.conditions,[]);
 assert.equal(hits.length,max/6-1);
 const dead=advancePersistentAfflictions(initial.conditions,'victim',max,()=> 'failure',s=>s,'poison',(_d,conditions)=>({conditions,dead:true}));
 assert.equal(dead.settled,1);
 assert.equal(dead.dead,true);
 // Real published encounter Strike, including reach-zero tiny creatures.
 const campaignMandragora=root.includes('V96EY8')?S6_FOGFEN_AMBUSH_ENCOUNTER.enemies.find(e=>e.id==='s6-marsh-mandragora-1'):undefined;
 if(root.includes('V96EY8'))assert.ok(campaignMandragora);
 const placed=campaignMandragora?{...campaignMandragora,spawnX:1,spawnY:1}:instantiateCreature({compendiumId:root,id:'venom-'+root.split(':')[1],spawnX:1,spawnY:1});
 const encounter={id:'venom-native',title:'Venom',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[],subtitle:'Test',description:'Venom fixture',severity:'Low',xpReward:10} satisfies CombatEncounterData;
 const attacker=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 assert.deepEqual(b.originTraits,placed.traits,'Persisted source traits come from the exact published creature');
 const weapon=attacker.weapons.find(w=>'strikeId' in b.source&&w.id===b.source.strikeId)!;
 assert.ok(weapon);
 const victim={id:'comb-pc-venom-victim',name:'Victim',side:'pc',level:1,size:'Medium',x:meleeReachFt(attacker,weapon)===0?1:2,y:1,zFt:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:12,saves:{fortitude:0,reflex:0,will:0},speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}};
 const run=(target:Combatant)=>{const snapshot=initialCombatantSnapshot([{...attacker,actionsRemaining:3,attacksThisTurn:0},target]);const dice=[0.6,0.8,0.25,0.8];const out=dispatchCombatAction(snapshot,strikeRequest('venom-hit',attacker.id,target.id,weapon.id),0,g,{next:()=>dice.shift()??0.8});assert.ok(out.route.route==='resolver'&&out.route.result.status==='completed',JSON.stringify(out.route));return out.snapshot;};
 if(root.includes('cneF8')){
  assert.equal(strikeWeaponTraitIssue(attacker,weapon,encounter),undefined);
  assert.equal(strikeWeaponTraitIssue({...attacker,monsterSaveRoot:undefined},weapon,encounter),'Unsupported weapon trait');
  assert.equal(strikeWeaponTraitIssue(attacker,{...weapon,damageBonus:weapon.damageBonus+1},encounter),'Unsupported weapon trait');
 }
 const bitten=run(victim),immune=run({...victim,immunities:['poison']});
 assert.ok(bitten.receipts[0].changes.some(c=>c.type===STRIKE_AFFLICTION));
 assert.ok(bitten.state.find(c=>c.id===victim.id)!.conditions.some(c=>c.affliction));
 if(first)assert.ok(bitten.state.find(c=>c.id===victim.id)!.currentHp<immune.state.find(c=>c.id===victim.id)!.currentHp);
 assert.ok(!immune.receipts[0].changes.some(c=>c.type===STRIKE_AFFLICTION));
 const bittenTarget=bitten.state.find(c=>c.id===victim.id)!;
 if(root.includes('Rr1u')){
  assert.ok(reviewedGrabWeapon(attacker,weapon));
  const blocked=dispatchCombatAction(initialCombatantSnapshot([attacker,victim]),strikeRequest('no-clock',attacker.id,victim.id,weapon.id),0,{...g,strike:{...g.strike,nowSeconds:undefined}},{next:()=>0.9});
  assert.ok(blocked.route.route!=='resolver'||blocked.route.result.status!=='completed');
  const follow=dispatchCombatAction(bitten,monsterGrabRequest('reefclaw-grab',attacker.id,victim.id),bitten.revision,g,{next:()=>0.99});
  assert.ok(follow.route.route==='resolver'&&follow.route.result.status==='completed',JSON.stringify(follow.route));
  const held=follow.snapshot.state.find(c=>c.id===victim.id)!;
  assert.ok(held.conditions.some(c=>['Grabbed','Restrained'].includes(c.name)&&c.sourceId===attacker.id));
  assert.ok(held.conditions.some(c=>c.affliction));
  assert.equal(follow.snapshot.state.find(c=>c.id===attacker.id)!.actionsRemaining,1);
 }
 const turn=endTurnRequest('venom-boundary',victim.id);
 const turnState=initialCombatantSnapshot([attacker,bittenTarget]);
 const advanced=executeEndTurn(turnState,turn,{turnOwnerId:victim.id,round:1,encounterStartSeconds:600,encounterId:encounter.id},0,{next:()=>0.1});
 assert.equal(advanced.status,'completed',JSON.stringify(advanced));
 assert.ok(advanced.snapshot.state.find(c=>c.id===victim.id)!.currentHp<bittenTarget.currentHp);
 assert.ok(advanced.snapshot.receipts.at(-1)?.events.some(e=>e.type==='damage.after'&&e.data.damageType==='poison'));
 // Same owned condition-scoped feat, actual exposure and subsequent native
 // turn save. The damage-only viper must not acquire this bonus.
 if(root.includes('uzH')||root.includes('1uVwk')){
  const feat={id:'feats:FqrfyUtoBWJNnSi6',publishedFeatSourceId:'feats:FqrfyUtoBWJNnSi6',name:'Pain Tolerance',category:'Class' as const,level:6} as NonNullable<Combatant['feats']>[number];
  const plain={...victim,className:'Fighter',level:6,feats:[]};
  const defended={...plain,feats:[feat]};
  const expected=root.includes('uzH')?1:0;
  assert.equal(exposureCheck(defended,attacker,b,11,600).rollTotal-exposureCheck(plain,attacker,b,11,600).rollTotal,expected);
  const stageTotal=(owner:Combatant)=>{
   const snapshot=initialCombatantSnapshot([attacker,{...bittenTarget,className:owner.className,level:owner.level,feats:owner.feats}]);
   const advanced=executeEndTurn(snapshot,turn,{turnOwnerId:victim.id,round:1,encounterStartSeconds:600,encounterId:encounter.id},0,{next:()=>0.1});
   assert.equal(advanced.status,'completed');
   const event=advanced.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.degree'&&e.data.label==='Poison save');
   assert.equal(typeof event?.data.total,'number');return Number(event?.data.total);
  };
  assert.equal(stageTotal(defended)-stageTotal(plain),expected);
 }
}
// Drained and frightened keep their own recovery: granted on entering a stage,
// then left alone when the stage changes or the poison ends.
{
 const bite=(root:string,over:object={},faces=[0.6,0,0,0.8])=>{
  const encounter={id:'lasting',title:'Venom',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:root,id:'biter',spawnX:1,spawnY:1})],terrainTiles:[],pcSpawns:[],subtitle:'Test',description:'Venom fixture',severity:'Low',xpReward:10} satisfies CombatEncounterData;
  const attacker=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,b=publishedAffliction(root)!,weapon=attacker.weapons.find(w=>'strikeId' in b.source&&w.id===b.source.strikeId)!;
  const victim={id:'comb-pc-lasting',name:'Victim',side:'pc',level:5,size:'Medium',x:4,y:1,zFt:0,currentHp:500,maxHp:500,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:12,saves:{fortitude:-10,reflex:0,will:0},speedFt:25,vision:'normal',initiative:1,...over} as unknown as Combatant;
  const at=[1,2,3,4].map(d=>({...victim,x:attacker.x+d})),tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}};
  for(const target of at){
   const dice=[...faces],out=dispatchCombatAction(initialCombatantSnapshot([{...attacker,actionsRemaining:3,attacksThisTurn:0},target]),strikeRequest('bite',attacker.id,target.id,weapon.id),0,g,{next:()=>dice.shift()??0.3});
   if(out.route.route==='resolver'&&out.route.result.status==='completed')return {attacker,encounter,state:out.snapshot.state.find(c=>c.id===victim.id)!};
  }
  throw Error('No legal bite from '+root);
 };
 const has=(c:Combatant,name:string)=>c.conditions.filter(x=>x.name===name).map(x=>x.value);
 const after=(s:ReturnType<typeof bite>,next:number)=>{
  const run=executeEndTurn(initialCombatantSnapshot([s.attacker,s.state]),endTurnRequest('lasting-turn',s.state.id),{turnOwnerId:s.state.id,round:1,encounterStartSeconds:600,encounterId:s.encounter.id},0,{next:()=>next});
  assert.equal(run.status,'completed',JSON.stringify(run));
  return {victim:run.snapshot.state.find(c=>c.id===s.state.id)!,events:run.snapshot.receipts.at(-1)!.events};
 };
 const cobra=bite('pathfinder-monster-core-2:pzCgOvNPish9QlTC');
 const stage=cobra.state.conditions.find(c=>c.affliction)!.affliction!.occurrence.lifecycle.stage;
 assert.equal(stage,2);
 assert.deepEqual(has(cobra.state,'Drained'),[1]);
 assert.ok(cobra.state.conditions.every(c=>c.name!=='Drained'||!c.afflictionGrant),'the stage does not own it');
 const worse=after(cobra,0.1).victim;
 assert.deepEqual(has(worse,'Drained'),[2],'the higher value replaces the lower');
 const better=after({...cobra,state:{...cobra.state,saves:{fortitude:60,reflex:0,will:0}}},0.6).victim;
 assert.ok(!better.conditions.some(c=>c.affliction),'cured');
 assert.deepEqual(has(better,'Drained'),[1],'and still drained');
 // A linnorm's venom deals fire damage, on the hit and on the clock.
 const linnorm=bite('pathfinder-monster-core:JRBUBgJymEeEE4hm',{currentHp:900,maxHp:900});
 assert.ok(after(linnorm,0.1).events.some(e=>e.type==='damage.after'&&e.data.damageType==='fire'));
 // Fear: nothing at all for a creature immune to it.
 assert.deepEqual(has(bite('pathfinder-monster-core-2:NeKtvaz1jB7D6oti').state,'Frightened'),[2]);
 assert.equal(bite('pathfinder-monster-core-2:NeKtvaz1jB7D6oti',{immunities:['fear']}).state.conditions.some(c=>c.affliction),false);
}
// Poison survives encounter settlement, and the elapsed campaign owner settles
// every due packet separately rather than summing damage before mitigation.
const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2)),id='comb-pc-'+pc.id;
const viper=publishedAffliction(fixtures[0][0])!;
const source=viper.source.rootId+'/item:'+viper.source.itemId;
const carried=settlePersistentAfflictionExposure([],source,{kind:'expose',instanceId:'campaign-venom',ownerId:'absent-viper',recipientId:id,nowSeconds:0},'failure',s=>s,(_d,conditions)=>({conditions,dead:false}));
const campaign={completedSessions:[],activeSessionId:'venom-session'},clock={sessionId:'venom-session',clock:{totalMinutes:1}};
const result=planCampaignAfflictionAdvance(campaign,clock,0,[pc],{[pc.id]:pc.maxHp},{[pc.id]:carried.conditions},s=>s===20?1:s)!;
assert.equal(result.settled,4);
assert.ok(result.hp[pc.id]<pc.maxHp);
assert.ok(!result.conditions[pc.id].some(c=>c.affliction));
assert.equal(planCampaignAfflictionAdvance(campaign,clock,60,[pc],result.hp,result.conditions,()=>{throw Error('Repeated clock');})!.settled,0);
// A poisoned sleep of hours carries into the campaign clock. Damage wakes the
// sleeper without curing the poison, and healing does not end the sleep early.
{
 const lethargy='equipment:zo0ophqfKunJFxZN',nothing:AfflictionDamagePort=(_d,conditions)=>({conditions,dead:false});
 let conditions=settlePersistentAfflictionExposure([],lethargy,{kind:'expose',instanceId:'sleepy',ownerId:'ambusher',recipientId:id,nowSeconds:0},'criticalFailure',s=>s,nothing).conditions;
 assert.deepEqual(conditions.filter(c=>c.afflictionGrant).map(c=>[c.name,c.value]),[['Slowed',1]]);
 conditions=advancePersistentAfflictions(conditions,id,60,()=>'criticalFailure',s=>s,'poison',nothing).conditions;
 assert.ok(conditions.some(c=>c.name==='Unconscious'));
 const awake=wakeFromAffliction(conditions);
 assert.ok(!awake.some(c=>c.name==='Unconscious'));
 assert.equal(persistentAfflictionIssue(awake,id),undefined);
 assert.deepEqual(wakeFromAffliction(awake),awake);
 assert.ok(removeCondition(conditions,'Unconscious').some(c=>c.name==='Unconscious'));
 const hour=(minutes:number,from:number,rows:ConditionInstance[])=>planCampaignAfflictionAdvance(campaign,{sessionId:'venom-session',clock:{totalMinutes:minutes}},from,[pc],{[pc.id]:pc.maxHp},{[pc.id]:rows},s=>s===20?1:s)!;
 const asleep=hour(239,60,conditions);
 assert.ok(asleep.conditions[pc.id].some(c=>c.name==='Unconscious'));
 assert.ok(!hour(240,239*60,asleep.conditions[pc.id]).conditions[pc.id].some(c=>c.affliction||c.afflictionGrant));
}
console.log('Low-level venom: exact profiles, hit exposure, stage damage, expiry, immunity, repeat, campaign clock.');

for(const [root,damage,dc] of [['pathfinder-monster-core:NcYbJS5PWBGdNDqh','1d4',14],['pathfinder-monster-core:6wPW2dvpt86Ou6bL','1d6',17]] as const){
 const b=publishedAffliction(root)!;assert.ok(b&&'abilityItemId' in b.source);
 const imported=instantiateCreature({compendiumId:root,id:'swarm-test',spawnX:1,spawnY:1});
 // Exercise the actual Session 3 ability projection, not just a freshly imported actor.
 const campaign=RAW_WAREHOUSE_BREACH_ENCOUNTER.enemies.find(e=>e.id==='s3-warehouse-rat-swarm');
 assert.ok(campaign);
 const placed=root===campaign.compendiumId?{...campaign,spawnX:1,spawnY:1}:imported;
 const encounter={id:'swarm-native',title:'Swarm',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[],subtitle:'Test',description:'Swarm fixture',severity:'Low',xpReward:10} satisfies CombatEncounterData;
 const a={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3};
 const t={id:'comb-pc-swarm-victim',name:'Victim',side:'pc',level:1,size:'Medium',x:1,y:1,zFt:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:12,saves:{fortitude:-20,reflex:-20,will:0},speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const far={...t,id:'far',x:3,y:1},immune={...t,id:'immune',x:2,y:1,immunities:[b.review.definition.kind]},friend={...t,id:'friend',side:'enemy' as const,x:1,y:2},success={...t,id:'success',x:2,y:2,saves:{...t.saves,reflex:100}};
 const tileMap=buildTileMap([]),g={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,nowSeconds:600};
 const actionId='monster-save:'+root+'/swarming-bites',d=bindPublishedMonsterSave(a,actionId,g)!;
 assert.ok(d);assert.equal(d.dc,dc);assert.equal(d.damage[0].formula,damage);
 const before=initialCombatantSnapshot([a,t,far,immune,friend,success]),req={id:'swarm-bites',actorId:a.id,actionId,targetIds:[]};
 const result=routePublishedMonsterSave(before,req,g,{next:()=>0.1});
 assert.equal(result.kind,'native',JSON.stringify(result));if(result.kind!=='native')throw Error('Swarm unsupported');
 assert.equal(result.result.status,'completed',JSON.stringify(result.result));
 const snapshot=result.result.snapshot,get=(id:string)=>snapshot.state.find(c=>c.id===id)!;
 assert.ok(get(t.id).conditions.some(c=>c.affliction));assert.ok(get(t.id).currentHp<100);
 assert.ok(!get(immune.id).conditions.some(c=>c.affliction));assert.ok(get(immune.id).currentHp<100);
 for(const other of [far,friend,success]){assert.equal(get(other.id).currentHp,100);assert.ok(!get(other.id).conditions.some(c=>c.affliction));}
 assert.equal(get(a.id).actionsRemaining,2);assert.equal(get(a.id).attacksThisTurn,0);
 assert.equal(routePublishedMonsterSave(before,req,{...g,nowSeconds:undefined},{next:()=>{throw Error('No clock rolled')}}).kind,'unsupported');
}

for(const root of ['pathfinder-monster-core:9wNjq9BirBoxyJVH','pathfinder-monster-core:qDTbixJDMopR0ixh']){
 const placed=instantiateCreature({compendiumId:root,id:'reservoir-test',spawnX:1,spawnY:1});
 const encounter={id:'reservoir-native',title:'Reservoir',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[],subtitle:'Test',description:'Reservoir fixture',severity:'Low',xpReward:10} satisfies CombatEncounterData;
 const a={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3};
 const w=reservoirWeapon(a)!;assert.ok(w);assert.equal(w.loaded,true);
 const victim={id:'comb-pc-reservoir-victim',name:'Victim',side:'pc',level:1,size:'Medium',x:1,y:1,zFt:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:8,saves:{fortitude:-20,reflex:0,will:0},speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,nowSeconds:600}};
 const start=initialCombatantSnapshot([a,victim]);
 const hit=(snapshot:typeof start,id:string)=>dispatchCombatAction(snapshot,strikeRequest(id,a.id,victim.id,w.id),snapshot.revision,g,{next:()=>0.7});
 const first=hit(start,'reservoir-first');assert.ok(first.route.route==='resolver'&&first.route.result.status==='completed',JSON.stringify(first.route));
 const actor=(snapshot:typeof start)=>snapshot.state.find(c=>c.id===a.id)!;
 assert.equal(reservoirWeapon(actor(first.snapshot))?.loaded,false);
 assert.ok(first.snapshot.receipts.at(-1)?.changes.some(c=>c.type===STRIKE_AFFLICTION));
 assert.ok(first.snapshot.receipts.at(-1)?.changes.some(c=>c.type===RESERVOIR_SPEND));
 const empty=hit(first.snapshot,'reservoir-empty');assert.ok(empty.route.route==='resolver'&&empty.route.result.status==='completed',JSON.stringify(empty.route));
 assert.ok(!empty.snapshot.receipts.at(-1)?.changes.some(c=>c.type===STRIKE_AFFLICTION||c.type===RESERVOIR_SPEND));
 const req=reservoirRefillRequest('reservoir-refill',actor(empty.snapshot),w)!;assert.ok(req);
 const refill=dispatchCombatAction(empty.snapshot,req,empty.snapshot.revision,g,{next:()=>{throw Error('Refill consumed RNG')}});
 assert.ok(refill.route.route==='resolver'&&refill.route.result.status==='completed',JSON.stringify(refill.route));
 assert.equal(reservoirWeapon(actor(refill.snapshot))?.loaded,true);
 assert.equal(actor(refill.snapshot).actionsRemaining,0);assert.equal(actor(refill.snapshot).attacksThisTurn,2);
 const fresh=initialCombatantSnapshot([a,{...victim,immunities:['poison']}]);
 const immune=hit(fresh,'reservoir-immune');assert.ok(immune.route.route==='resolver'&&immune.route.result.status==='completed',JSON.stringify(immune.route));
 assert.equal(reservoirWeapon(actor(immune.snapshot))?.loaded,false);
 assert.ok(!immune.snapshot.receipts.at(-1)?.changes.some(c=>c.type===STRIKE_AFFLICTION));
 assert.equal(reservoirWeapon({...a,monsterSaveRoot:undefined}),undefined);
}

import {spellEffectImmunity} from '../src/lib/rules/integration/spellDisruption';
import {explicitEffectTraitImmunities} from '../src/lib/rules/integration/creatureImmunity';
const ratPlacement=RAW_WAREHOUSE_BREACH_ENCOUNTER.enemies.find(e=>e.id==='s3-warehouse-rat-swarm')!;
const campaignRat=initializeCombatants([],RAW_WAREHOUSE_BREACH_ENCOUNTER,[]).find(a=>a.sourceEnemyId===ratPlacement.id)!;
assert.ok(campaignRat.immunities?.includes('swarm-mind'));
assert.deepEqual(spellEffectImmunity(campaignRat,{id:'mental-direct',traits:['mental'],targetType:'singleEnemy'}),['swarm-mind']);
assert.deepEqual(spellEffectImmunity(campaignRat,{id:'mental-multi',traits:['mental'],targetType:'multiEnemy'}),['swarm-mind']);
assert.deepEqual(spellEffectImmunity(campaignRat,{id:'mental-area',traits:['mental'],targetType:'aoeBurst'}),[]);
assert.deepEqual(spellEffectImmunity(campaignRat,{id:'physical-direct',traits:[],targetType:'singleEnemy'}),[]);
assert.deepEqual(explicitEffectTraitImmunities(campaignRat,['mental']),[],'Unknown geometry is not a limited-target effect');

import {ordinaryDemoralizeEligible} from '../src/lib/rules/integration/combatDemoralize';
import {ordinaryFeintAvailable,demoralizeRequest,feintRequest} from '../src/lib/rules/integration/ordinaryTacticalActions';
{
 const rat={...campaignRat,x:2,y:1,zFt:0,defeated:false,currentHp:100};
 const hero={...rat,id:'swarm-mind-hero',side:'pc' as const,x:1,y:1,actionsRemaining:3,skills:{intimidation:12,deception:12},immunities:[],conditions:[],monsterSaveRoot:undefined};
 const encounter={...RAW_WAREHOUSE_BREACH_ENCOUNTER,terrainTiles:[],ambientLight:'bright' as const};
 const tileMap=buildTileMap([]),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:hero.id};
 const g={encounter,tileMap,strike};
 const control={...rat,immunities:rat.immunities?.filter(i=>i!=='swarm-mind')};
 assert.equal(ordinaryDemoralizeEligible(hero,rat),false);
 assert.equal(ordinaryDemoralizeEligible(hero,control),true);
 assert.equal(ordinaryFeintAvailable([hero,rat],hero.id,rat.id,strike),false);
 assert.equal(ordinaryFeintAvailable([hero,control],hero.id,control.id,strike),true);
 const start=initialCombatantSnapshot([hero,rat]);
 for(const request of [demoralizeRequest('swarm-demoralize',hero.id,rat.id),feintRequest('swarm-feint',hero.id,rat.id)]){
  const rejected=dispatchCombatAction(start,request,0,g,{next:()=>{throw Error('Immune recipient must not require a roll');}});
  assert.equal(rejected.snapshot.revision,0);
 }
}
import {creatureTemplateAdjustment,templateDC} from '../src/lib/rules/core/creatureTemplate';
for(const template of ['weak','elite'] as const){
 const root=fixtures[0][0],base=publishedAffliction(root)!;
 const placed=instantiateCreature({compendiumId:root,id:'template-venom',spawnX:1,spawnY:1});
 const encounter={id:'template-venom',title:'Venom',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[],subtitle:'Test',description:'Venom fixture',severity:'Low',xpReward:10} satisfies CombatEncounterData;
 const attacker=initializeCombatants([],encounter,[],template).find(c=>c.side==='enemy')!;
 const weapon=attacker.weapons.find(w=>'strikeId' in base.source&&w.id===base.source.strikeId)!;
 const target={id:'comb-pc-template-venom',name:'Victim',side:'pc',level:1,size:'Medium',x:meleeReachFt(attacker,weapon)===0?1:2,y:1,zFt:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:5,saves:{fortitude:-20,reflex:0,will:0},speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const tileMap=buildTileMap([]),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}};
 assert.equal(strikeWeaponTraitIssue(attacker,weapon,encounter),undefined);
 const result=dispatchCombatAction(initialCombatantSnapshot([attacker,target]),strikeRequest('template-bite',attacker.id,target.id,weapon.id),0,g,{next:()=>0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const event=result.snapshot.receipts[0].events.find(e=>e.type==='check.degree'&&e.actionId===base.source.rootId+'/item:'+base.source.itemId);
 assert.equal(event?.data.dc,templateDC(template,base.dc));
 const bitten=result.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(bitten.conditions.find(c=>c.affliction)?.affliction?.sourceTemplate,template);
 const restored=JSON.parse(JSON.stringify(bitten.conditions)) as ConditionInstance[];
 const hits:number[]=[];
 const advanced=advancePersistentAfflictions(restored,target.id,606,input=>{
  assert.equal(input.dc,templateDC(template,base.dc));assert.equal(input.sourceLevel,creatureTemplateAdjustment(template,base.sourceLevel).level);return 'failure';
 },s=>s,'poison',(d,conditions)=>{hits.push(d.packets[0].amount);return {conditions,dead:false};});
 assert.deepEqual(hits,[template==='elite'?10:6]);
 assert.equal(advanced.conditions.find(c=>c.affliction)?.affliction?.sourceTemplate,template);
 assert.ok(persistentAfflictionIssue(restored.map(c=>c.affliction?{...c,affliction:{...c.affliction,sourceTemplate:'invalid' as never}}:c),target.id));
 const repeat=settlePersistentAfflictionExposure(restored,base.source.rootId+'/item:'+base.source.itemId,{kind:'expose',instanceId:'repeat-template',ownerId:'different-source',recipientId:target.id,nowSeconds:601},'failure',s=>s,(_d,conditions)=>({conditions,dead:false}),template==='elite'?'weak':'elite');
 assert.equal(repeat.conditions.find(c=>c.affliction)?.affliction?.sourceTemplate,template);
 for(const swarmRoot of ['pathfinder-monster-core:NcYbJS5PWBGdNDqh','pathfinder-monster-core:6wPW2dvpt86Ou6bL']){
  const swarm={...encounter,enemies:[instantiateCreature({compendiumId:swarmRoot,id:'template-swarm',spawnX:1,spawnY:1})]};
  const a=initializeCombatants([],swarm,[],template).find(c=>c.side==='enemy')!;
  const d=bindPublishedMonsterSave(a,'monster-save:'+swarmRoot+'/swarming-bites',{...g.strike,encounter:swarm,turnOwnerId:a.id});
  assert.ok(d,swarmRoot+' '+template);
  assert.equal(d.dc,templateDC(template,swarmRoot.includes('NcY')?14:17));
 }
}
console.log('Weak/Elite native poison Strike, persistent source DC/level/stage damage, repeat dose, malformed template and swarm binding.');

import {authoredDefenseGreenlight} from '../src/lib/rules/integration/enemyDefenseGreenlight';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
{
 const rat={...campaignRat,currentHp:100,maxHp:100,tempHp:0,conditions:[]};
 const source={...rat,id:'area-source',side:'pc' as const,monsterSaveRoot:undefined};
 const effect=(area:boolean)=>settleSaveOutcome([source,rat],{packets:[{type:'fire',amount:10}],persistent:[],conditions:[]},{originId:source.id,targetId:rat.id,area,dealsDamage:true,turnOwnerId:source.id,criticalDamage:false,magical:false,fallbackDamageType:'fire'},()=>1);
 assert.equal(effect(false).damage,10);
 assert.equal(effect(true).damage,13);
 assert.equal(effect(true).state.find(a=>a.id===rat.id)?.currentHp,87);
 const hits=authoredDefenseGreenlight(ratPlacement,rat);
 assert.ok(hits.some(h=>h.occurrence==='archive:resistances:0'&&h.value===6),JSON.stringify(hits));
 assert.ok(hits.some(h=>h.type==='precision'),JSON.stringify(hits));
 assert.ok(hits.some(h=>h.type==='area-damage'&&h.value===3),JSON.stringify(hits));
 assert.ok(hits.some(h=>h.type==='splash-damage'&&h.value===3),JSON.stringify(hits));
}
