import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,WeaponAttack} from '../src/types/pf2e';
import {refreshScopedEffect,hasScopedEffect,removeScopedSource,advanceScopedEffects,exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {inheritedStrikeDamage} from '../src/lib/rules/imports/strikeFeatModifiers';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {tickConditionDurations} from '../src/lib/combatEngine';

const a={ownerId:'a',sourceId:'feat:one',targetId:'x',option:'target:mark:one'};
const b={...a,ownerId:'b'};
const c={...a,sourceId:'feat:two'};
const d={...a,targetId:'y'};
const clock={kind:'turns',actorId:'a',boundary:'start',remaining:10} as const;
let effects=refreshScopedEffect([],a,clock);
for(const s of [b,c,d])effects=refreshScopedEffect(effects,s,clock);
assert.equal(effects.length,4);
assert.ok([a,b,c,d].every(s=>hasScopedEffect(effects,s)));
effects=advanceScopedEffects(effects,{kind:'turn',actorId:'b',boundary:'start'}).active;
assert.deepEqual(effects[0].duration,clock);
effects=advanceScopedEffects(effects,{kind:'turn',actorId:'a',boundary:'end'}).active;
assert.deepEqual(effects[0].duration,clock);
effects=advanceScopedEffects(effects,{kind:'turn',actorId:'a',boundary:'start'}).active;
assert.deepEqual(effects[0].duration,{...clock,remaining:9});
effects=refreshScopedEffect(effects,a,clock);
assert.equal(effects.length,4);
assert.deepEqual(effects.find(e=>e.ownerId==='a'&&e.sourceId==='feat:one'&&e.targetId==='x')?.duration,clock);
assert.equal(removeScopedSource(effects,'a','feat:one').length,2);
assert.throws(()=>refreshScopedEffect([],a,{...clock,remaining:0}));
const single=replaceExclusiveScopedEffect([],a.ownerId,a.sourceId,{targetId:a.targetId,option:a.option,duration:clock});
const retargeted=replaceExclusiveScopedEffect(single,a.ownerId,a.sourceId,{targetId:d.targetId,option:a.option,duration:clock});
assert.equal(exclusiveScopedEffect(retargeted,a.ownerId,a.sourceId)?.targetId,d.targetId);
const selectedMode=replaceExclusiveScopedEffect(retargeted,a.ownerId,a.sourceId,{targetId:a.ownerId,option:'equipment:weapon-mode:weapon',duration:{kind:'until-removed'}});
assert.equal(selectedMode.length,1);
assert.equal(exclusiveScopedEffect(selectedMode,a.ownerId,a.sourceId)?.option,'equipment:weapon-mode:weapon');
assert.throws(()=>replaceExclusiveScopedEffect([...single,...retargeted],a.ownerId,a.sourceId));
assert.throws(()=>exclusiveScopedEffect(single,b.ownerId,a.sourceId));
assert.deepEqual(replaceExclusiveScopedEffect(selectedMode,a.ownerId,a.sourceId),[]);
const elapsed=refreshScopedEffect([],a,{kind:'elapsed',expiresAtSeconds:60});
assert.equal(advanceScopedEffects(elapsed,{kind:'time',nowSeconds:59}).active.length,1);
assert.equal(advanceScopedEffects(elapsed,{kind:'time',nowSeconds:60}).expired.length,1);
const encounter=refreshScopedEffect([],a,{kind:'encounter',encounterId:'fight'});
assert.equal(advanceScopedEffects(encounter,{kind:'encounter-end',encounterId:'other'}).active.length,1);
assert.equal(advanceScopedEffects(encounter,{kind:'encounter-end',encounterId:'fight'}).expired.length,1);

const feat:ImportedFeat={id:'mountain',publishedFeatSourceId:'feats:UFn85K7uDsZj5Hep',name:'Mountain Strategy',level:1,category:'Ancestry',summary:'',ruleStatus:'resolved',actions:'passive'};
const hero={id:'hero',name:'Hero',side:'pc',currentHp:30,maxHp:30,tempHp:3,actionsRemaining:3,reactionAvailable:true,conditions:[],initiative:15,defeated:false,feats:[feat]} as unknown as Combatant;
const foe={...hero,id:'foe',name:'Foe',side:'enemy' as const,feats:[],traits:['animal']};
const other={...foe,id:'other'};
const weapon={id:'weapon',damageDice:2,traits:[],isRanged:false} as unknown as WeaponAttack;
const bonus=(owner:Combatant,target:Combatant)=>stackModifiers(inheritedStrikeDamage(owner,target,weapon).candidates).total;
const input={targetId:hero.id,rawDamage:2,damageType:'slashing',isCrit:true,extra:{attackerId:foe.id,criticalAttack:true}};
const noRoll=()=>{throw Error('unexpected roll')};
const hit=(h:Combatant=hero,crit=true,attack=true)=>applyCombatDamage([h,foe,other],{...input,isCrit:crit,extra:{...input.extra,criticalAttack:attack}},foe.id,noRoll).state[0];
assert.equal(bonus(hero,foe),0);
const marked=hit();
assert.equal(marked.currentHp,hero.currentHp); // absorbed by temp HP, still damage
assert.equal(marked.sourceScopedEffects?.length,1);
assert.equal(bonus(marked,foe),2);
assert.equal(bonus(marked,other),0);
assert.equal(bonus({...marked,id:'different'},foe),0);
assert.equal(bonus({...marked,feats:[]},foe),0);
assert.equal(bonus({...marked,feats:[{...feat,sourceBook:'Homebrew',publishedFeatSourceId:undefined}]},foe),0);
assert.equal(bonus(marked,{...foe,traits:['giant']}),2); // mark and trait never double
assert.equal(bonus(hit(hero,false,true),foe),0);
assert.equal(bonus(hit(hero,true,false),foe),0); // critical save failure is not an attack
assert.equal(bonus(hit({...hero,immunities:['slashing']}),foe),0);
assert.equal(bonus(hit({...hero,resistances:[{type:'slashing',value:5}]}),foe),0);
const fullBlock=applyCombatDamage([hero,foe],{...input,extra:{...input.extra,blockHardness:5}},foe.id,noRoll);
assert.equal(bonus(fullBlock.state[0],foe),0);
let state=[marked,foe,other];
state=tickConditionDurations(state,[foe.id],'start').combatants;
state=tickConditionDurations(state,[hero.id],'end').combatants;
assert.equal(bonus(state[0],foe),2);
for(let i=0;i<9;i++)state=tickConditionDurations(state,[hero.id],'start').combatants;
assert.equal(bonus(state[0],foe),2);
const refreshed=hit(state[0]);
assert.equal(refreshed.sourceScopedEffects?.length,1);
const saved=JSON.parse(JSON.stringify(refreshed)) as Combatant;
assert.equal(bonus(saved,foe),2);
state=tickConditionDurations(state,[hero.id],'start').combatants;
assert.equal(bonus(state[0],foe),0);
assert.equal(bonus(state[0],{...foe,traits:['giant']}),2);
console.log('Source-scoped effects: ownership, refresh, duration, serialization and critical attack provenance passed.');

import {projectScopedOptions,reconcileScopedSources,isValidScopedEffect,isValidScopedDuration,type SourceScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
const bindings=[{sourceId:a.sourceId,option:a.option,sourceActive:true},{sourceId:c.sourceId,option:c.option,sourceActive:false}];
const projected=projectScopedOptions(effects,a.ownerId,a.targetId,bindings);
assert.deepEqual(projected.activeOptions,[a.option]);
assert.deepEqual([...projected.options.keys()].sort(),[a.option]); // both sources bind the same option
assert.equal(projectScopedOptions(effects,a.ownerId,undefined,bindings).options.size,0);
assert.deepEqual(projectScopedOptions(effects,'unknown',a.targetId,bindings).activeOptions,[]);
assert.deepEqual(projectScopedOptions(effects,a.ownerId,'unknown',bindings).activeOptions,[]);
assert.deepEqual(projectScopedOptions(effects,a.ownerId,a.targetId,[{...bindings[0],sourceActive:false}]).activeOptions,[]);
assert.deepEqual(projectScopedOptions(effects,a.ownerId,a.targetId,[{...bindings[0],sourceId:'unowned'}]).activeOptions,[]);
assert.deepEqual(projectScopedOptions(effects,a.ownerId,a.targetId,[bindings[0],bindings[0]]).activeOptions,[a.option]);
const reconciled=reconcileScopedSources(effects,a.ownerId,new Set([a.sourceId,c.sourceId]),new Set([c.sourceId]));
assert.equal(reconciled.removed.length,2);
assert.ok(reconciled.active.some(e=>e.ownerId===b.ownerId));
assert.ok(reconciled.active.some(e=>e.sourceId===c.sourceId));
assert.equal(reconcileScopedSources(effects,a.ownerId,new Set(),new Set()).active.length,effects.length);
const valid=refreshScopedEffect([],a,clock)[0];
const malformed={...valid,duration:{kind:'unknown'}} as unknown as SourceScopedEffect;
const forged={...valid,id:'forged'};
assert.equal(isValidScopedEffect(valid),true);
assert.equal(isValidScopedEffect(malformed),false);
assert.equal(isValidScopedEffect(forged),false);
assert.equal(hasScopedEffect([malformed,forged],a),false);
assert.equal(isValidScopedDuration({kind:'turns',actorId:'a',boundary:'middle',remaining:1}),false);
assert.equal(isValidScopedDuration({kind:'daily-preparations',actorId:''}),false);
assert.equal(isValidScopedDuration({kind:'encounter',encounterId:''}),false);
assert.throws(()=>refreshScopedEffect([],a,{kind:'daily-preparations',actorId:''}));
const advanced=advanceScopedEffects([valid,malformed,forged],{kind:'turn',actorId:'a',boundary:'start'});
assert.equal(advanced.active.length,1);
assert.equal(advanced.invalid.length,2);
assert.equal(advanced.expired.length,0);
assert.equal(projectScopedOptions([malformed,forged],a.ownerId,a.targetId,bindings).activeOptions.length,0);
console.log('Scoped option binding, current ownership, invalid snapshot quarantine and source reconciliation passed.');

 
import {scopedEffectActivity} from '../src/lib/rules/effects/sourceScopedEffects';
const knownBinding=[{sourceId:a.sourceId,option:a.option,sourceActive:true}];
assert.equal(scopedEffectActivity(elapsed,a),undefined);
assert.equal(scopedEffectActivity(elapsed,a,{nowSeconds:59}),true);
assert.equal(scopedEffectActivity(elapsed,a,{nowSeconds:60}),false);
assert.equal(scopedEffectActivity(elapsed,a,{nowSeconds:NaN}),undefined);
assert.equal(projectScopedOptions(elapsed,a.ownerId,a.targetId,knownBinding).options.has(a.option),false);
assert.equal(projectScopedOptions(elapsed,a.ownerId,a.targetId,knownBinding,{nowSeconds:60}).options.has(a.option),true);
assert.deepEqual(projectScopedOptions(elapsed,a.ownerId,a.targetId,knownBinding,{nowSeconds:59}).activeOptions,[a.option]);
assert.equal(projectScopedOptions(encounter,a.ownerId,a.targetId,knownBinding).options.has(a.option),false);
assert.deepEqual(projectScopedOptions(encounter,a.ownerId,a.targetId,knownBinding,{encounterId:'other'}).activeOptions,[]);
assert.deepEqual(projectScopedOptions(encounter,a.ownerId,a.targetId,knownBinding,{encounterId:'fight'}).activeOptions,[a.option]);
assert.equal(scopedEffectActivity([valid,valid],a),undefined);
assert.equal(projectScopedOptions([valid,valid],a.ownerId,a.targetId,knownBinding).options.has(a.option),false);
const combined=[...elapsed,...refreshScopedEffect([],c,clock)];
assert.deepEqual(projectScopedOptions(combined,a.ownerId,a.targetId,[...knownBinding,{sourceId:c.sourceId,option:c.option,sourceActive:true}]).activeOptions,[a.option]);
assert.equal(projectScopedOptions(combined,a.ownerId,a.targetId,bindings).options.has(a.option),false);

// Unknown acquisition cannot establish a negative target predicate. A
// separately proven active producer still establishes the shared option.
const unknownBinding={...knownBinding[0],sourceActive:'unknown' as const};
assert.equal(projectScopedOptions([valid],a.ownerId,a.targetId,[unknownBinding]).options.has(a.option),false);
assert.equal(projectScopedOptions([],a.ownerId,a.targetId,[unknownBinding]).options.has(a.option),false);
assert.deepEqual(projectScopedOptions(combined,a.ownerId,a.targetId,[unknownBinding,{sourceId:c.sourceId,option:c.option,sourceActive:true}]).activeOptions,[a.option]);
assert.equal(projectScopedOptions([valid],a.ownerId,a.targetId,[{...unknownBinding,sourceActive:false}]).options.has(a.option),true);

// Live recipient-owned immunity uses the existing lifetime kernel for two
// independent sources and casters, with no refresh on repeated exposure.
import {sourceImmunityChange,applySourceImmunity,sourceImmunityBlocks,GOBLIN_SONG_IMMUNITY,CRINGE_IMMUNITY} from '../src/lib/rules/integration/combatSourceImmunity';
import {scopedInventoryIssue} from '../src/lib/rules/effects/sourceScopedEffects';
const ancestryOrigin=(id:string,ancestry:string,heritage:string,name:string,sourceId:string)=>({...hero,
 id,sourceCharacterId:id,playerAncestry:ancestry,playerHeritage:heritage,level:1,
 feats:[{id:sourceId,publishedFeatSourceId:sourceId,name,category:'Ancestry',level:1,slot:'Ancestry Feat 1',summary:'',ruleStatus:'resolved'}]}) as Combatant;
const singer=ancestryOrigin('singer','Goblin','Charhide Goblin','Goblin Song',GOBLIN_SONG_IMMUNITY);
const kobold=ancestryOrigin('kobold','Kobold','Cavern Kobold','Cringe',CRINGE_IMMUNITY);
const immunityCases=[{origin:singer,id:GOBLIN_SONG_IMMUNITY,name:'Goblin Song',seconds:3600},
 {origin:kobold,id:CRINGE_IMMUNITY,name:'Cringe',seconds:86400}];
for(const row of immunityCases){
 const clock={encounterId:'fight',nowSeconds:100};
 const delta=sourceImmunityChange('immune:'+row.id,{id:row.id,kind:'feat',name:row.name},row.origin.id,foe.id,clock);
 const next=applySourceImmunity([row.origin,foe],delta),protectedActor=next[1];
 assert.equal(next[0].sourceScopedEffects,undefined);
 assert.deepEqual(protectedActor.sourceScopedEffects?.[0].duration,{kind:'elapsed',expiresAtSeconds:100+row.seconds});
 assert.equal(sourceImmunityBlocks(protectedActor,row.id,row.origin.id,{...clock,nowSeconds:99+row.seconds}),true);
 assert.equal(sourceImmunityBlocks(protectedActor,row.id,row.origin.id,{...clock,nowSeconds:100+row.seconds}),false);
 assert.equal(sourceImmunityBlocks(protectedActor,row.id,'other',clock),false);
 assert.equal(sourceImmunityBlocks(protectedActor,'feats:other',row.origin.id,clock),false);
 assert.deepEqual(applySourceImmunity(next,{...delta,data:{...delta.data,nowSeconds:200}}),next);
 assert.equal(scopedInventoryIssue(protectedActor.sourceScopedEffects,foe.id),undefined);
 assert.ok(scopedInventoryIssue(protectedActor.sourceScopedEffects,row.origin.id));
 assert.ok(scopedInventoryIssue([...protectedActor.sourceScopedEffects!,...protectedActor.sourceScopedEffects!],foe.id));
 assert.throws(()=>applySourceImmunity([row.origin,foe],{...delta,source:{...delta.source,id:'foreign'}}));
 const renamed={...row.origin,feats:row.origin.feats!.map(f=>({...f,name:'Renamed'}))};
 assert.equal(applySourceImmunity([renamed,foe],delta)[1].sourceScopedEffects?.length,1);
 const nameOnly={...row.origin,feats:row.origin.feats!.map(f=>({...f,id:'unlinked',publishedFeatSourceId:undefined}))};
 assert.throws(()=>applySourceImmunity([nameOnly,foe],delta));
}
