import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,ConditionInstance} from '../src/types/pf2e';
import {publishedAffliction} from '../src/lib/rules/imports/publishedAfflictions';
import {settlePersistentAfflictionExposure,advancePersistentAfflictions,persistentAfflictionIssue,type AfflictionDamagePort} from '../src/lib/rules/integration/afflictionConditions';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {STRIKE_AFFLICTION} from '../src/lib/rules/integration/strikeAffliction';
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
] as const;
for(const [root,first,second,max] of fixtures){
 const b=publishedAffliction(root)!;
 assert.ok(b);
 assert.equal(b.review.definition.maximumSeconds,max);
 const source=b.source.rootId+'/item:'+b.source.itemId;
 const exposure={kind:'expose' as const,instanceId:'venom-instance',ownerId:'origin',recipientId:'victim',nowSeconds:0};
 let hits:number[]=[];
 const port:AfflictionDamagePort=(d,conditions)=>{hits.push(d.packets[0].amount);return {conditions,dead:false};};
 if(first)assert.throws(()=>settlePersistentAfflictionExposure([],source,exposure,'failure',s=>s),/damage authority/);
 const initial=settlePersistentAfflictionExposure([],source,exposure,'failure',s=>s,port);
 assert.deepEqual(hits,first?[first]:[]);
 assert.equal(persistentAfflictionIssue(initial.conditions,'victim'),undefined);
 assert.equal(initial.conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.stage,1);
 const restored=JSON.parse(JSON.stringify(initial.conditions)) as ConditionInstance[];
 const next=advancePersistentAfflictions(restored,'victim',6,()=> 'failure',s=>s,'poison',port);
 assert.deepEqual(hits,first?[first,second]:[second]);
 if(root.includes('4Sfn'))assert.ok(initial.conditions.some(c=>c.name==='Stupefied'&&c.value===1));
 if(root.includes('Rr1u'))assert.ok(next.conditions.some(c=>c.name==='Enfeebled'&&c.value===2));
 if(root.includes('nFhA'))assert.ok(next.conditions.some(c=>c.name==='Stupefied'&&c.value===2));
 if(root.includes('A4Vg')||root.includes('cneF')){
  const third=advancePersistentAfflictions(next.conditions,'victim',12,()=> 'failure',s=>s,'poison',port);
  assert.ok(third.conditions.some(c=>c.name===(root.includes('A4Vg')?'Clumsy':'Stupefied')&&c.value===2));
  assert.ok(!third.conditions.some(c=>c.name===(root.includes('A4Vg')?'Clumsy':'Stupefied')&&c.value===1&&c.afflictionGrant));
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
 const placed=instantiateCreature({compendiumId:root,id:'venom-'+root.split(':')[1],spawnX:1,spawnY:1});
 const encounter={id:'venom-native',title:'Venom',gridWidth:8,gridHeight:8,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[],subtitle:'Test',description:'Venom fixture',severity:'Low',xpReward:10} satisfies CombatEncounterData;
 const attacker=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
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
console.log('Low-level venom: exact profiles, hit exposure, stage damage, expiry, immunity, repeat, campaign clock.');
