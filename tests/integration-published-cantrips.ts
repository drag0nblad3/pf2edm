// Legal cantrip acquisition and native shared settlement. This fixture
// supplies a known legal target list to the composition port; it does not
// certify the legacy board selection UI or an atomic multi-target action.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {lookupCompendiumSpell,reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {rollFormula} from '../src/lib/pf2eRules';
import {rollSpellDamagePackets} from '../src/lib/spellEffects';
import {planSpellCastDebit} from '../src/lib/rules/integration/spellCastDebit';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {resolveSpellSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
import {composeSaveBatch} from '../src/lib/rules/integration/saveOutcomeBatch';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {validateSpellPoint} from '../src/lib/rules/integration/spellTargeting';
import {resolveSpellTargetSelection} from '../src/lib/rules/integration/spellTargetSelection';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import type {CombatEncounterData,Combatant,DegreeOfSuccess,SpellEntry} from '../src/types/pf2e';
import type {ScopedCheck,BlockedScope} from './integration-builder-evidence';

const specs=[
 {name:'Daze',id:'spells:4gBIw4IDrSfFHik4',file:'spells/spells/cantrip/daze.json',save:'will',type:'mental',targets:1,base:'1d6',step:'1d6',interval:2,sides:6},
 {name:'Electric Arc',id:'spells:kBhaPuzLUSwS6vVf',file:'spells/spells/cantrip/electric-arc.json',save:'reflex',type:'electricity',targets:2,base:'2d4',step:'1d4',interval:1,sides:4}
] as const;
const rawRoot=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const manifest=JSON.parse(readFileSync(rawRoot+'manifest.json','utf8'));
assert.equal(manifest.revision,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
const raw=readSourcePacks(rawRoot,manifest,['spells']);
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');
assert.ok(wolf);
export const cantripChecks:ScopedCheck[]=[];
export const cantripBlockers:BlockedScope[]=[];
const degrees:DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
function expectedDegree(natural:number,modifier:number,dc:number){
 const margin=natural+modifier-dc,base=margin>=10?3:margin>=0?2:margin<=-10?0:1;
 return degrees[Math.max(0,Math.min(3,base+(natural===1?-1:natural===20?1:0)))];
}
function expectedDamage(amount:number,degree:DegreeOfSuccess){
 return degree==='criticalFailure'?amount*2:degree==='failure'?amount:degree==='success'?Math.floor(amount/2):0;
}
let contexts=0;
for(const spec of specs){
 const r=raw.find(x=>x.id===spec.id);
 assert.ok(r);
 assert.equal(r.file,spec.file);
 assert.equal(r.publication.title,'Pathfinder Player Core');
 assert.equal(r.system.level.value,1);
 assert.ok(r.system.traits.value.includes('cantrip'));
 assert.deepEqual(r.system.defense.save,{basic:true,statistic:spec.save});
 assert.equal(r.system.time.value,'2');
 assert.equal(r.system.target.value,spec.targets===1?'1 creature':'1 or 2 creatures');
 const key=Object.keys(r.system.damage)[0];
 assert.equal(r.system.damage[key].formula,spec.base);
 assert.equal(r.system.damage[key].type,spec.type);
 assert.equal(r.system.heightening.interval,spec.interval);
 assert.equal(r.system.heightening.damage[key],spec.step);
 assert.deepEqual(r.system.rules,[]);
 assert.equal(lookupCompendiumSpell(spec.name)?.sourceId,spec.id);
 const blockedRanks=new Set<number>(),passedRanks=new Set<number>(),multiRanks=new Set<number>();
 for(const level of [1,2,3,4]){
  const d=createRecommendedDraft('Wizard',level);
  const sheet=buildCharacterSheetFromDraft({...d,name:spec.name+' '+level,attachCompanion:false,selectedCantrips:[spec.name,...d.selectedCantrips.filter(x=>x!==spec.name)]});
  const encounter:CombatEncounterData={id:'g-cantrip-'+spec.name+'-'+level,title:'Published cantrip verification',subtitle:'Verification',description:'Real builder and shared save settlement',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
   instantiateCreature({compendiumId:wolf.id,id:'cantrip-wolf-a',spawnX:3,spawnY:1}),
   instantiateCreature({compendiumId:wolf.id,id:'cantrip-wolf-b',spawnX:3,spawnY:3})
  ]};
  const actors=initializeCombatants([JSON.parse(JSON.stringify(sheet))],encounter,[]);
  const caster=actors.find(c=>c.side==='pc')!,targets=actors.filter(c=>c.side==='enemy');
  assert.equal(targets.length,2);
  assert.ok(caster);
  const option=buildCastOptions(caster).find(o=>o.kind==='cantrip'&&o.spell.name===spec.name);
  assert.ok(option?.usable,spec.name+' prepared at level '+level);
  assert.equal(option.remaining,Infinity);
  const rank=Math.ceil(level/2),selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
  const before=JSON.stringify(actors);
  const plan=planSpellCastDebit(actors,selection);
  assert.ok(plan.ok,JSON.stringify(plan));
  const spell=plan.spell;
  assert.equal(plan.castKind,'cantrip');
  assert.equal(spell.isCantrip,true);
  assert.equal(spell.saveType,spec.save);
  assert.equal(spell.targetType,spec.targets===1?'singleEnemy':'multiEnemy');
  assert.deepEqual(spell.targetCount,spec.targets===1?undefined:{min:1,max:spec.targets});
  const after=plan.state.find(c=>c.id===caster.id)!;
  assert.equal(after.actionsRemaining,1);
  assert.equal(after.attacksThisTurn,caster.attacksThisTurn);
  assert.deepEqual(after.spellcasters,caster.spellcasters,'Cantrip cannot spend a prepared rank slot');
  assert.equal(after.focusPointsCurrent,caster.focusPointsCurrent);
  assert.equal(buildCastOptions(after).find(o=>o.key===option.key)?.remaining,Infinity);
  assert.equal(JSON.stringify(actors),before);
  assert.ok(!planSpellCastDebit(plan.state,selection).ok,'Insufficient actions rejects a second cast');
  assert.ok(!planSpellCastDebit(actors,{...selection,rank:selection.rank===0?1:0}).ok,'Incorrect cantrip selection rank rejects');
  const tileMap=new Map();
  for(const target of targets){
   assert.equal(target.saves[spec.save],wolf.saves[spec.save]);
   assert.ok(validateSpellPoint(caster,target,spell.rangeFt,encounter,tileMap).ok);
  }
  if(spec.targets===2){
   const select=(ids:readonly string[],pool=actors)=>resolveSpellTargetSelection(caster,spell,ids,pool,spell.rangeFt,encounter,tileMap);
   for(const ids of [[targets[0].id],targets.map(t=>t.id)]){
    const selected=select(ids);assert.ok(selected.ok);assert.deepEqual(selected.targets.map(t=>t.id),ids);
   }
   for(const ids of [[],[targets[0].id,targets[0].id],[caster.id],[targets[0].id,'missing']])assert.equal(select(ids).ok,false);
   assert.equal(select(targets.map(t=>t.id),actors.map(a=>a.id===targets[1].id?{...a,x:100,y:100}:a)).ok,false);
  }
  const dc=caster.spellcasters![option.casterIndex].spellDC;
  const diceCount=(spec.targets===1?1:2)+Math.floor((rank-1)/spec.interval);
  // Odd damage rolls independently expose the required floor on half damage.
  const damageDice=Array.from({length:diceCount},(_,i)=>i===0?3:2);
  const amount=damageDice.reduce((a,b)=>a+b,0);
  const cases=degrees.map((degree,i)=>spec.targets===1?[degree]:[degree,degrees[3-i]]);
  for(const [index,desired] of cases.entries()){
   const recipients=targets.slice(0,spec.targets).map(t=>({id:t.id,coverBonus:0}));
   const dice=desired.map((degree,i)=>{
    const die=Array.from({length:20},(_,j)=>j+1).find(n=>expectedDegree(n,targets[i].saves[spec.save],dc)===degree);
    assert.ok(die,'Published Wolf cannot exercise '+degree+' for '+spec.name);
    return die;
   });
   const tape=[dice[0],...damageDice,...dice.slice(1)];
   const roll=(sides:number)=>{const n=tape.shift();assert.ok(n&&n<=sides,'Unexpected damage or save die');return n;};
   const result:ReturnType<typeof composeSaveBatch<ReturnType<typeof resolveSpellSave>,never,ReturnType<typeof settleSaveOutcome>>>=composeSaveBatch<ReturnType<typeof resolveSpellSave>,never,ReturnType<typeof settleSaveOutcome>>(plan.state,caster.id,recipients,{
    check:(_snapshot,origin,target,_recipient,die)=>({kind:'resolved',check:resolveSpellSave(origin,target,spell,spec.save,die(20),dc)}),
    rollDamage:die=>rollSpellDamagePackets(spell,f=>rollFormula(f,die).total),
    settle:(state,target,check,packets,die)=>settleSaveOutcome(state,resolveSpellSaveOutcome(spell,check.degree,packets,{casterId:caster.id,casterLevel:level,targetId:target.id,spellDC:dc}),{
     originId:caster.id,applicationId:'g-cantrip-'+index,targetId:target.id,turnOwnerId:caster.id,fallbackDamageType:spec.type,criticalDamage:check.degree==='criticalFailure',magical:true,spell:true,tileMap
    },die)
   },roll);
   assert.equal(tape.length,0,'One shared damage roll, one save per selected target');
   assert.deepEqual(result.basePackets?.map(p=>[p.type,p.amount]),[[spec.type,amount]]);
   for(const [i,t] of targets.entries()){
    const target=result.state.find(a=>a.id===t.id)!;
    const degree=desired[i];
    assert.equal(target.currentHp,t.currentHp-(degree?expectedDamage(amount,degree):0));
    assert.equal(target.conditions.find(c=>c.name==='Stunned')?.value,spec.name==='Daze'&&degree==='criticalFailure'?1:undefined);
    if(degree){const entry=result.entries[i];assert.ok(entry?.kind==='resolved');assert.equal(entry.check.degree,degree);}
   }
   assert.equal(result.state.find(c=>c.id===caster.id)!.actionsRemaining,1);
   assert.equal(JSON.stringify(actors),before);
   contexts++;
  }
  const duplicate=[{id:targets[0].id,coverBonus:0},{id:targets[0].id,coverBonus:0}];
  assert.throws(()=>composeSaveBatch(plan.state,caster.id,duplicate,{check:()=>{throw Error('must preflight');},rollDamage:()=>[],settle:()=>{throw Error('must preflight');}},()=>{throw Error('must preflight');}),/Invalid save batch recipients/);
  // Distinguish this real preparation/composition evidence from the guarded
  // atomic action route. The legacy board can still support blocked routes.
  const snapshot=initialCombatantSnapshot(actors),request=directSaveSpellRequest('g-cantrip-atomic-'+level,selection,targets[0].id);
  const geometry={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
  const preview=previewDirectSaveSpell(snapshot,request,geometry);
  {
   assert.equal(reviewedAtomicDirectSaveSource(spell,level),spec.id);
   assert.equal(reviewedAtomicDirectSaveSource({...spell,damageFormula:'99d6'},level),undefined);
   assert.equal(reviewedAtomicDirectSaveSource({...spell,saveOutcomes:{...spell.saveOutcomes!,criticalFailure:{damageMultiplier:1,conditions:[]}}},level),undefined);
   assert.equal(reviewedAtomicDirectSaveSource(spell),undefined,'Cantrip needs authoritative caster level');
   assert.equal(reviewedAtomicDirectSaveSource(spell,5),undefined,'Unreviewed effective ranks remain excluded');
   assert.ok(preview.allowed,JSON.stringify(preview));
  }
  if(spec.targets===2){
   const both=directSaveSpellRequest('g-cantrip-both-'+level,selection,targets.map(t=>t.id));
   assert.ok(previewDirectSaveSpell(snapshot,both,geometry).allowed);
   for(const ids of [[],[targets[0].id,targets[0].id],[targets[0].id,'missing'],[targets[0].id,caster.id],[targets[0].id,targets[1].id,'third']]){
    const invalid=directSaveSpellRequest('g-invalid-'+level,selection,ids);
    const rejected=executeDirectSaveSpell(snapshot,invalid,0,geometry,{next:()=>{throw Error('Invalid batch must not roll');}});
    assert.equal(rejected.status,'rejected');assert.deepEqual(rejected.snapshot,snapshot);
   }
   const findDie=(i:number,degree:DegreeOfSuccess)=>Array.from({length:20},(_,n)=>n+1).find(n=>expectedDegree(n,targets[i].saves[spec.save],dc)===degree)!;
   for(const [first,second] of cases){
    const tape:number[]=[(findDie(0,first)-.5)/20,...damageDice.map((n:number):number=>(n-.5)/spec.sides),(findDie(1,second)-.5)/20];
    const result=executeDirectSaveSpell(snapshot,both,0,geometry,{next:()=>{const v=tape.shift();assert.ok(v!==undefined,'Unexpected extra roll');return v;}});
    assert.equal(result.status,'completed',JSON.stringify(result));
    assert.equal(tape.length,0,'Shared damage dice rolled once');
    assert.equal(result.snapshot.state.find(a=>a.id===caster.id)!.actionsRemaining,1);
    assert.deepEqual(result.snapshot.state.find(a=>a.id===caster.id)!.spellcasters,caster.spellcasters);
    for(const [i,degree] of [first,second].entries()){
     const target:Combatant=result.snapshot.state.find(a=>a.id===targets[i].id)!;
     assert.equal(target.currentHp,targets[i].currentHp-expectedDamage(amount,degree));
    }
    const replay=executeDirectSaveSpell(result.snapshot,both,0,geometry,{next:()=>{throw Error('Replay must not roll');}});
    assert.equal(replay.status,'replayed');assert.deepEqual(replay.snapshot,result.snapshot);
    const receipt=result.snapshot.receipts.at(-1)!;
    assert.equal(receipt.changes.filter(c=>c.type==='spell.debit').length,1);
    assert.deepEqual(receipt.events.filter(e=>e.actionId===both.actionId&&e.type==='check.degree').map(e=>e.targetIds),targets.map(t=>[t.id]));
   }
   multiRanks.add(rank);
  }
  if(!preview.allowed){
   const rejected=executeDirectSaveSpell(snapshot,request,0,geometry,{next:()=>{throw Error('Rejected route must not roll');}});
   assert.equal(rejected.status,'rejected');
   assert.deepEqual(rejected.snapshot,snapshot);
   blockedRanks.add(rank);
  }else{
   // A newly admitted single-target action must complete, debit once and
   // keep the unselected target unchanged; do not infer two-target support.
   const die=Array.from({length:20},(_,i)=>i+1).find(n=>expectedDegree(n,targets[0].saves[spec.save],dc)==='failure');
   assert.ok(die);
   let rolls=0;
   const done=executeDirectSaveSpell(snapshot,request,0,geometry,{next:()=>rolls++===0?(die-.5)/20:(damageDice[rolls-2]-.5)/spec.sides});
   assert.equal(done.status,'completed',JSON.stringify(done));
   assert.equal(done.snapshot.state.find(a=>a.id===caster.id)!.actionsRemaining,1);
   assert.equal(done.snapshot.state.find(a=>a.id===targets[0].id)!.currentHp,targets[0].currentHp-amount);
   assert.equal(done.snapshot.state.find(a=>a.id===targets[1].id)!.currentHp,targets[1].currentHp);
   assert.equal(rolls,diceCount+1);
   if(spec.targets===1){
    for(const degree of degrees){
     const saveDie=Array.from({length:20},(_,i)=>i+1).find(n=>expectedDegree(n,targets[0].saves[spec.save],dc)===degree);
     assert.ok(saveDie);
     let used=0;
     const result=executeDirectSaveSpell(snapshot,request,0,geometry,{next:()=>used++===0?(saveDie-.5)/20:(damageDice[used-2]-.5)/spec.sides});
     assert.equal(result.status,'completed',JSON.stringify(result));
     const recipient=result.snapshot.state.find(a=>a.id===targets[0].id)!;
     assert.equal(recipient.currentHp,targets[0].currentHp-expectedDamage(amount,degree));
     assert.equal(recipient.conditions.find(c=>c.name==='Stunned')?.value,degree==='criticalFailure'?1:undefined);
     assert.equal(result.snapshot.state.find(a=>a.id===caster.id)!.actionsRemaining,1);
     assert.deepEqual(result.snapshot.state.find(a=>a.id===caster.id)!.spellcasters,caster.spellcasters);
    }
   }
   passedRanks.add(rank);
  }
 }
 const common={id:spec.id,sourceFile:spec.file,test:'tests/integration-published-cantrips.ts'};
 cantripChecks.push({...common,scope:'native-builder-cantrip-and-shared-save-composition',variants:[1,2]});
 if(multiRanks.size)cantripChecks.push({...common,scope:'native-two-target-atomic-cantrip',variants:[...multiRanks]});
 if(passedRanks.size)cantripChecks.push({...common,scope:'native-single-target-atomic-cantrip',variants:[...passedRanks]});
 if(blockedRanks.size)cantripBlockers.push({...common,scope:'native-single-target-atomic-cantrip',variants:[...blockedRanks],reason:'published-cantrip-not-admitted-by-direct-save-transaction'});
}
assert.equal(contexts,32);
console.log('Independent cantrip acquisition and native shared save/damage composition: '+contexts+' planned level/degree batches; board selection UI not independently certified.');
