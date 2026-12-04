// Independent native damage baseline. Does not activate Diehard or certify
// recovery, Doomed application, browser checkpoint restoration, or all RAW.
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeEncounterWithExploration,getConditionValue} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),ancestryName:'Human',heritageName:'Skilled Human',selectedFeats:[],freeArchetypeFeats:[]});
const encounter={id:'d-dying',title:'Dying boundary',subtitle:'Fixture',description:'Native baseline',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
const hero=initializeEncounterWithExploration([sheet],encounter,[]).combatants.find(a=>a.side==='pc');
assert.ok(hero);
const base={...hero,conditions:[],resistances:[],weaknesses:[],immunities:[],currentHp:10,maxHp:10,tempHp:0,actionsRemaining:3,defeated:false};
const roll=()=>{throw Error('unexpected RNG in deterministic dying damage')};
const damage=(state,targetId,rawDamage,isCrit=false)=>applyCombatDamage(state,{targetId,rawDamage,damageType:'slashing',isCrit},undefined,roll);
const cond=(name,value)=>value? [{name,value}]:[];
let knockouts=0,repeated=0,nonlethal=0,shared=0;
for(const doomed of [0,1,2,3])for(const wounded of [0,1,2,3])for(const crit of [false,true]){
 const threshold=4-doomed;
 const pc={...base,conditions:[...cond('Doomed',doomed),...cond('Wounded',wounded)]};
 const before=JSON.stringify(pc);
 const result=damage([pc],pc.id,10,crit).state[0];
 const expected=1+Number(crit)+wounded;
 assert.equal(result.currentHp,0);
 assert.equal(result.defeated,expected>=threshold);
 assert.equal(getConditionValue(result,'Dying'),Math.min(expected,threshold));
 assert.equal(getConditionValue(result,'Wounded'),wounded);
 assert.equal(getConditionValue(result,'Doomed'),doomed);
 assert.equal(result.actionsRemaining,0);
 assert.ok(result.conditions.some(c=>c.name==='Unconscious'));
 assert.equal(JSON.stringify(pc),before);knockouts++;
 // A non-knockout or fully absorbed hit must not manufacture dying.
 for(const [hp,temp,amount] of [[10,0,9],[10,10,10]]){
  const live=damage([{...pc,currentHp:hp,tempHp:temp}],pc.id,amount,crit).state[0];
  assert.ok(live.currentHp>0);assert.equal(getConditionValue(live,'Dying'),0);assert.equal(live.defeated,false);nonlethal++;
 }
 for(let dying=1;dying<threshold;dying++){
  const down={...pc,currentHp:0,conditions:[...pc.conditions,{name:'Dying',value:dying},{name:'Unconscious'},{name:'Prone'}]};
  // Wounded contributes only on initial knockout, not repeated damage.
  const next=damage([down],pc.id,1,crit).state[0],want=dying+1+Number(crit);
  assert.equal(next.defeated,want>=threshold);
  assert.equal(getConditionValue(next,'Dying'),Math.min(want,threshold));
  assert.deepEqual(damage([down],pc.id,0,crit).state[0].conditions,down.conditions);repeated++;
 }
}
// Linked HP: the summoner owns dying/death, the eidolon unmanifests.
// Synthetic companion uses actual native transition, not a legal-build claim.
for(const doomed of [0,1,2,3])for(const crit of [false,true])for(const hitEidolon of [false,true]){
 const summoner={...base,conditions:cond('Doomed',doomed)};
 const eidolon={...base,id:'d-eidolon',name:'Eidolon',companionKind:'eidolon',masterCombatantId:summoner.id};
 const res=damage([summoner,eidolon],hitEidolon?eidolon.id:summoner.id,10,crit).state;
 const a=res.find(c=>c.id===summoner.id),b=res.find(c=>c.id===eidolon.id);
 assert.equal(a.currentHp,0);assert.equal(b.currentHp,0);assert.equal(b.defeated,true);
 assert.equal(getConditionValue(b,'Dying'),0);
 assert.equal(getConditionValue(a,'Dying'),Math.min(4-doomed,1+Number(crit)));
 assert.equal(a.defeated,1+Number(crit)>=4-doomed);shared++;
}
console.log(JSON.stringify({scope:'native damage transition baseline; no Diehard activation, recovery or full RAW certification',knockouts,repeated,nonlethal,shared}));
