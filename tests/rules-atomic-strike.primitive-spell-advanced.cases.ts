import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {liveCompiledModifiers as readPrimitiveModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
// Explicit nonbasic saves settle immediate damage and persistent riders once.
for(const [name,rank,tradition,focus,expectedDamage,expectedPersistent] of [
 ['Puff of Poison',0,'arcane',false,4,'4d4'],
 ['Combustion',3,'focus',true,16,'4d6'],
] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,5,focus);
 const caster={...spellHero,level:5,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'primal' as const:'arcane' as const,spellDC:25,slotsMax:{},slotsUsed:{},spells:focus?[]:[spell]}]};
 const target={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:100,maxHp:100,tempHp:0,resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly,name);
 const request=compiledEffectSpellRequest('primitive-persistent-save:'+name,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,name);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.15});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[1].currentHp,100-expectedDamage);
 assert.ok(result.snapshot.state[1].conditions.some(c=>c.name==='Persistent Damage'),name);
 assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'),name);
 assert.equal(option.spell.saveOutcomes?.criticalFailure.persistent?.[0]?.formula,expectedPersistent,name);
 if(focus)assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
}

// Day's Weight: distinct source-owned duration and native recovery, living target only.
{
 const spell=resolvePrimitiveSpell("Day's Weight",3,'arcane',5);
 const caster={...spellHero,level:5,heroPoints:0,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,voidHealing:false,traits:[],conditions:[],currentHp:100,maxHp:100};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==="Day's Weight")!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2));
 const request=compiledEffectSpellRequest('native-days-weight',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},target.id);
 const availability=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(availability.allowed,JSON.stringify(availability));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const applied=result.snapshot.state[1].conditions;
 assert.equal(applied.find(c=>c.name==='Fatigued')?.durationRounds,undefined);
 assert.ok(applied.some(c=>c.name==='Fatigued'));
 const weak=applied.find(c=>c.name==='Enfeebled');
 assert.equal(weak?.value,2);assert.equal(weak?.durationRounds,10);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
 const invalid=initialCombatantSnapshot([caster,{...target,traits:['construct']}]);
 assert.equal(previewCompiledEffectSpell(invalid,request,spellGeometry).allowed,false);
}


 // Stop Heart: reviewed grouped damage and an intrinsic (not timed) condition.
 for(const rank of [8,10]){
  const spell=resolvePrimitiveSpell('Stop Heart',rank,'divine',2*rank-1);
  // Rank 10 heightened spells must use an explicit prepared slot under the
  // existing restricted spontaneous-slot policy. Do not forge a repertoire slot.
  const caster={...spellHero,level:2*rank-1,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell],...(rank===10?{castingType:'prepared' as const,preparedSlots:{[rank]:[{spellName:spell.name,expended:false}]}}:{})}]};
  const target={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:100,maxHp:100,tempHp:0,voidHealing:false,traits:[],conditions:[],resistances:[],weaknesses:[],immunities:[]};
  const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
  assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
  assert.equal(option.spell.saveOutcomes?.success.conditions[0]?.value,1);
  assert.equal(option.spell.saveOutcomes?.failure.conditions[0]?.value,2);
  assert.equal(option.spell.saveOutcomes?.criticalSuccess.damageMultiplier,0);
  const request=compiledEffectSpellRequest('native-stop-heart:'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
  if(rank===10){
   const restricted={...caster,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:30,slotsMax:{10:1},slotsUsed:{},spells:[spell]}]};
   const restrictedOption=buildCastOptions(restricted).find(o=>o.spell.name===spell.name)!;
   assert.ok(restrictedOption);
   const denied=compiledEffectSpellRequest('restricted-stop-heart',{actorId:restricted.id,optionKey:restrictedOption.key,rank,actionCost:2},target.id);
   assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([restricted,target]),denied,spellGeometry).allowed,false);
  }
  const preview=previewCompiledEffectSpell(initial,request,spellGeometry);
  assert.ok(preview.allowed,'Stop Heart rank '+rank+': '+JSON.stringify(preview));
  const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
  assert.equal(result.status,'completed',JSON.stringify(result));
  assert.equal(result.snapshot.state[1].currentHp,100-2*(rank+2));
  const sick=result.snapshot.state[1].conditions.find(c=>c.name==='Sickened');
  assert.equal(sick?.value,3);assert.equal(sick?.spellDC,30);assert.equal(sick?.durationRounds,undefined);
  assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
  const invalid=initialCombatantSnapshot([caster,{...target,traits:['undead'],voidHealing:true}]);
  assert.equal(previewCompiledEffectSpell(invalid,request,spellGeometry).allowed,false);
  const lethal=executeCompiledEffectSpell(initialCombatantSnapshot([caster,{...target,currentHp:1}]),request,0,spellGeometry,{next:()=>.01});
  assert.equal(lethal.status,'completed',JSON.stringify(lethal));
  assert.equal(lethal.snapshot.state[1].currentHp,0);
  assert.equal(lethal.snapshot.state[1].conditions.some(c=>c.name==='Sickened'),false);
 }


// Missed Cue: real acquired cast, four degrees, rank scaling and effective-condition lifetime.
for(const rank of [6,10]){
 const spell=resolvePrimitiveSpell('Missed Cue',rank,'arcane',rank*2-1);
 // Heightening to rank 10 uses a prepared slot, not a restricted spontaneous repertoire slot.
 const caster={...spellHero,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,spellDC:20,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell],...(rank===10?{castingType:'prepared' as const,preparedSlots:{[rank]:[{spellName:spell.name,expended:false}]}}:{})}]};
 const target={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:200,maxHp:200,tempHp:0,traits:[],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 assert.equal(option.spell.saveOutcomes?.failure.conditions[1]?.expiresWhileCondition,'Frightened');
 for(const [bonus,roll,mult,fear] of [[0,.01,2,3],[5,.5,1,2],[10,.5,.5,1],[20,.99,0,0]] as const){
  const initial=initialCombatantSnapshot([caster,{...target,saves:{...target.saves,will:bonus}}]);
  const request=compiledEffectSpellRequest('missed-cue:'+rank+':'+fear,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
  const preview=previewCompiledEffectSpell(initial,request,spellGeometry);
  assert.ok(preview.allowed,'Missed Cue rank '+rank+': '+JSON.stringify(preview));
  let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>++draws===1?roll:.01});
  assert.equal(result.status,'completed',JSON.stringify(result));
  const after=result.snapshot.state[1];
  assert.equal(after.currentHp,200-(12+2*(rank-6))*mult);
  assert.equal(after.conditions.find(c=>c.name==='Frightened')?.value??0,fear);
  const slowed=after.conditions.find(c=>c.name==='Slowed');
  assert.equal(slowed?.value,fear>=2?1:undefined);
  if(slowed){
   assert.equal(slowed.expiresWhileCondition,'Frightened');assert.equal(slowed.durationRounds,undefined);
   const other={name:'Frightened' as const,value:1,sourceId:'other-source',applicationId:'other-fear'};
   const withoutOwnFear=after.conditions.filter(c=>c.name!=='Frightened');
   const retained=tickConditionDurations([{...after,conditions:[...withoutOwnFear,other]}],[after.id],'end').combatants[0];
   assert.ok(retained.conditions.some(c=>c.name==='Slowed'));
   const expired=tickConditionDurations([{...retained,conditions:retained.conditions.filter(c=>c.name!=='Frightened')}],[after.id],'end').combatants[0];
   assert.ok(!expired.conditions.some(c=>c.name==='Slowed'));
  }
  assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
 }
}

// Source-pinned speed spell profiles: scope, degree, scaling and duration.
import speedSpellCatalog from '../src/data/compendium/primitive-spell-actions.json';
{
 const catalog=speedSpellCatalog.records as unknown as {sourceId:string;legacy?:boolean;profiles:Record<string,any[]>}[];
 const get=(id:string,rank:number)=>{const row=catalog.find(r=>r.sourceId===id);assert.equal(row?.legacy,true);assert.ok(row?.profiles[String(rank)]);return row!.profiles[String(rank)];};
 for(const [id,rank,formula,hitPenalty] of [['spells:W6QlRwQLPoBSw6PZ',3,'6d4',-5],['spells:gYjPm7YwGtEa1oxh',3,'4d4',0]] as const){
  const b=get(id,rank)[1].input.branches;
  assert.deepEqual(b.failure,[]);assert.deepEqual(b.criticalFailure,[]);
  assert.equal(b.success[0].input.packets[0].formula,formula);
  assert.equal(b.criticalSuccess[0].input.multiplier,2);
  assert.equal(b.success[1]?.input.value??0,hitPenalty);
  assert.deepEqual(b.criticalSuccess[1].input,{recipient:'recipient',selector:'all Speeds',value:-10,type:'status',duration:{value:1,unit:'round'}});
 }
 const fetters=get('spells:2ZPqcM9wNoVnpwkK',3);
 assert.equal(fetters[0].input.statistic,'reflex');
 assert.equal(fetters[1].input.then[0].input.value,3);
 assert.equal(fetters[1].input.then[1].input.selector,'Speed');
 assert.equal(fetters[1].input.then[2].input.name,'Slowed');
 assert.equal(fetters[3].input.then[0].input.value,1);
 assert.deepEqual(fetters[3].input.then[1].input.duration,{value:1,unit:'round'});
 assert.deepEqual(get('spells:2ZPqcM9wNoVnpwkK',10),fetters);
}

// Independent condition riders and native-only condition/typed-modifier displays.
{
 const u=resolvePrimitiveSpell('Unraveling Blast',1,'focus',1,true);
 assert.equal(u.manualOnly,false);assert.equal(u.saveOutcomes?.failure.conditions[0]?.expiresOn,'target');
 assert.equal(u.saveOutcomes?.criticalFailure.conditions[0]?.name,'Stunned');
 assert.equal(u.saveOutcomes?.criticalFailure.conditions[1]?.expiresOn,'caster');
 const p=resolvePrimitiveSpell('Painful Vibrations',4,'divine',7);
 assert.equal(p.manualOnly,false);assert.equal(p.saveOutcomes?.failure.conditions[0]?.value,1);
 assert.equal(p.saveOutcomes?.criticalFailure.conditions[1]?.durationRounds,10);
 const d=resolvePrimitiveSpell('Distracting Decoy',1,'focus',1,true);
 assert.equal(d.manualOnly,false);assert.equal(d.saveOutcomes?.failure.conditions[0]?.name,'Off-Guard');
 const f=resolvePrimitiveSpell('Magical Fetters',3,'arcane',5);
 assert.equal(f.manualOnly,false);assert.equal(f.saveOutcomes?.criticalFailure.conditions[0]?.value,3);
 assert.equal(f.saveOutcomes?.criticalFailure.conditions[1]?.name,'Slowed');
}

// Flat and dice-based persistent riders scale independently of the initial damage.
{
 const catalog=speedSpellCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>}[];
 const branches=(id:string,rank:number)=>catalog.find(r=>r.sourceId===id)!.profiles[String(rank)][1].input.branches;
 const cut=branches('spells:1hLxZznnA2kvXlIt',4);
 assert.equal(cut.criticalFailure[0].input.packets[0].formula,'8d6');
 assert.deepEqual(cut.criticalFailure[0].input.persistent,[{formula:'4',type:'bleed'}]);
 assert.deepEqual(cut.failure[0].input.persistent,[{formula:'2',type:'bleed'}]);
 assert.equal(cut.success[0].input.persistent,undefined);
 assert.equal(cut.success[1].input.value,1);
 assert.deepEqual(cut.criticalSuccess,[]);
 const bloom=branches('spells:vGMbpV7GWIFPNUaZ',6);
 assert.equal(bloom.criticalFailure[0].input.packets[0].formula,'9d6');
 assert.deepEqual(bloom.criticalFailure[0].input.persistent,[{formula:'2d6',type:'bleed'}]);
 assert.deepEqual(bloom.criticalFailure[1].input.duration,{value:10,unit:'round'});
 assert.deepEqual(bloom.failure[1].input.duration,{value:4,unit:'round'});
 assert.equal(bloom.success[0].input.persistent,undefined);
}

// Source-owned area conditions and radial forced movement on saves and attacks.
{
 const catalog=speedSpellCatalog.records as unknown as {sourceId:string;areaRecipients?:string;profiles:Record<string,any[]>}[];
 const beauty=catalog.find(r=>r.sourceId==='spells:Q56HLIHVKY6bC5W3')!;
 assert.equal(beauty.areaRecipients,'enemies');
 assert.equal(beauty.profiles['3'][1].input.then[0].input.name,'Blinded');
 assert.deepEqual(beauty.profiles['3'][2].input.then[0].input.duration,{boundary:'start',owner:'recipient',turn:'next'});
 assert.equal(beauty.profiles['3'][3].input.then[0].input.name,'Dazzled');
 const torrent=catalog.find(r=>r.sourceId==='spells:Y3G6Y6EDgCY0s3fq')!.profiles['5'];
 assert.equal(torrent[0].input.formula,'10d6');
 assert.equal(torrent[2].input.branches.failure[1].input.feet,5);
 assert.equal(torrent[2].input.branches.criticalFailure[1].input.feet,10);
 assert.equal(torrent[2].input.branches.success.length,1);
 const push=catalog.find(r=>r.sourceId==='spells:jfVCuOpzC6mUrf6f')!.profiles['3'][1].input.branches;
 assert.equal(push.success[0].input.packets[0].formula,'7d6');
 assert.equal(push.success[1].input.feet,5);
 assert.equal(push.criticalSuccess[1].input.feet,10);
 assert.deepEqual(push.failure,[]);
}
// Ordinary two-action Hydraulic Push uses the same native displacement authority.
{
 const spell=resolvePrimitiveSpell('Hydraulic Push',1,'arcane',1);
 const caster={...spellHero,level:1,heroPoints:0,spellcasters:[{...directCaster,tradition:'arcane' as const,attackBonus:25,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('hydraulic-push-native',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},foe.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>draws++===0?.975:.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[1].x,3);assert.equal(result.snapshot.state[1].currentHp,94);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
}

// Low-rank focus spell composition, including attacks that deal no damage.
{
 const catalog=speedSpellCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>}[];
 const get=(id:string,rank:number)=>catalog.find(r=>r.sourceId===id)!.profiles[String(rank)];
 const call=get('spells:BH3sUerzMb2bWnv1',1)[1].input.branches;
 assert.deepEqual(call.failure,[]);assert.equal(call.success[0].input.value,1);
 assert.equal(call.criticalSuccess[0].input.value,2);
 assert.equal(call.criticalSuccess[1].input.lifetimeBinding.kind,'effective-condition');
 const buffer=get('spells:FPnkOYyWIaOzkmqn',5)[0].input;
 assert.equal(buffer.formula,'25');assert.deepEqual(buffer.duration,{value:3,unit:'round'});
 const sting=get('spells:xn0V2HDrmDWNzPEt',3)[1].input.branches;
 assert.equal(sting.failure[0].input.packets[0].formula,'3d4');
 assert.deepEqual(sting.criticalFailure[0].input.persistent,[{formula:'6d4',type:'mental'}]);
 assert.equal(sting.success[0].input.persistent,undefined);
}
{
 const spell=resolvePrimitiveSpell('Call of the Grave',1,'focus',1,true);
 const caster={...spellHero,level:1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'arcane' as const,attackBonus:25,spellDC:25,spells:[]}]};
 const target={...saveEnemy,x:1,y:0,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:['human'],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('focus-call-grave',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.975});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[1].currentHp,100);
 assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Sickened')?.value,2);
 assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Slowed')?.expiresWhileCondition,'Sickened');
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
}

import {lowerReviewedRecipientPredicate,reviewedRecipientFactsComplete} from '../src/lib/rules/integration/reviewedConditionalEffects';
// The undead-only cone is independent of whether a living creature has void healing.
{
 const catalog=speedSpellCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>;areaUndeadOnly?:boolean}[];
 const row=catalog.find(r=>r.sourceId==='spells:J5MNC4xq3CHH31qT')!;
 assert.equal(row.areaUndeadOnly,true);
 const steps=row.profiles['6'];
 assert.equal(steps[0].input.formula,'6d12');
 assert.deepEqual(steps[1].input.when,{recipient:{trait:'undead-trait'}});
 assert.equal(steps[1].input.then[0].input.statistic,'fortitude');
 const predicate=lowerReviewedRecipientPredicate(steps[1].input.when)!;
 assert.deepEqual(predicate,{fact:'composition:recipient-undead-trait',equals:true});
 const scope={context:{actorId:'caster',targetIds:['recipient'],actionId:'test',source:{id:row.sourceId,kind:'spell' as const,name:'Eradicate Undeath'},traits:{},options:[],facts:{'composition:recipient-id':'recipient','composition:recipient-undead':true}},selectors:[],knownOptions:[],completeTraits:[]};
 assert.equal(reviewedRecipientFactsComplete(predicate,scope),false);
 assert.equal(reviewedRecipientFactsComplete(predicate,{...scope,context:{...scope.context,facts:{...scope.context.facts,'composition:recipient-undead-trait':false}}}),true);
}
