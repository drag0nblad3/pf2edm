import assert from 'node:assert/strict';
import {rollStrikeCheck} from '../src/lib/rules/integration/strikeCheck';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import { stackModifiers, proficiencyBonus, resolveDC, type NumericModifier, type NumericModifierAdjustment } from '../src/lib/rules/resolution/modifiers';
import { resolveD20, resolveCheck, resolveFlatCheck, multipleAttackPenalty, checkDistribution, applyDegreeAdjustments, dieRollerFromRandom } from '../src/lib/rules/resolution/checks';
import { rollWeaponDamage, basicSaveMultiplier, scaleDamage, mitigateDamage, absorbTemporaryHP, combineDamageEffects, scaleStrikeComponents, scaleDamageRoll, resolveShieldBlock, maximumResistanceAssignment, groupSharedPoolDamage, splitDamageTransfer } from '../src/lib/rules/resolution/damage';
const stack = stackModifiers([
  { source: 'shield', type: 'circumstance', value: 2 },
  { source: 'cover', type: 'circumstance', value: 4 },
  { source: 'off-guard', type: 'circumstance', value: -2 },
  { source: 'frightened', type: 'status', value: -1 },
  { source: 'sickened', type: 'status', value: -2 },
  { source: 'courage', type: 'status', value: 1 },
  { source: 'inapplicable', type: 'item', value: 8, applicable: false },
  { source: 'MAP', type: 'untyped', value: -5 },
  { source: 'range', type: 'untyped', value: -2 },
]);
assert.equal(stack.total, -6);
assert.equal(stack.trace[0].suppressedBy, 'cover');
assert.equal(stack.trace[3].suppressedBy, 'sickened');
assert.equal(stack.trace[6].reason, 'inapplicable');
// Scoped changes precede typed stacking and never mutate the source candidates.
const baseCandidates: NumericModifier[]=[
 {source:'first',type:'status',value:1},
 {source:'second',type:'status',value:3},
 {source:'penalty',type:'status',value:-2},
 {source:'circ',type:'circumstance',value:-1},
 {source:'inactive',type:'status',value:8,applicable:false},
];
const changes: NumericModifierAdjustment[]=[
 {id:'add',priority:20,target:{source:'first'},mode:'add',value:3},
 {id:'suppress',priority:50,target:{type:'circumstance',sign:'penalty'},mode:'suppress'},
 {id:'inactive',priority:20,target:{source:'inactive'},mode:'override',value:99},
 {id:'multiply',priority:10,target:{source:'first'},mode:'multiply',value:2},
 {id:'later',priority:60,target:{source:'circ'},mode:'override',value:10},
];
const adjustedStack=stackModifiers(baseCandidates,changes);
assert.equal(adjustedStack.total,3); // first +5 wins over second +3, penalty -2
assert.equal(adjustedStack.trace[1].suppressedBy,'first');
assert.equal(adjustedStack.trace[3].reason,'inapplicable');
assert.deepEqual(adjustedStack.adjustmentTrace?.map(t=>t.id),['multiply','add','suppress']);
assert.deepEqual(stackModifiers(baseCandidates,[...changes].reverse()),adjustedStack);
assert.equal(baseCandidates[0].value,1);
assert.equal(baseCandidates[3].applicable,undefined);
assert.equal(stackModifiers(baseCandidates).total,0); // fresh action
assert.equal(resolveCheck({baseModifier:0,dc:10,modifiers:baseCandidates,modifierAdjustments:changes},()=>7).degree,'success');
assert.throws(()=>stackModifiers(baseCandidates,[changes[0],changes[0]]));
assert.throws(()=>stackModifiers(baseCandidates,[{id:'overflow',priority:1,target:{all:true},mode:'multiply',value:Number.MAX_VALUE}]));
assert.throws(()=>stackModifiers(baseCandidates,[{id:'malformed',priority:1,target:{} as never,mode:'suppress'}]));
assert.equal(proficiencyBonus(7, 0), 0);
assert.equal(proficiencyBonus(7, 4), 11);
assert.equal(resolveDC(10, [{ source: 'clumsy', type: 'status', value: -2 }]).dc, 18);

assert.equal(resolveCheck({ baseModifier: 0, dc: 35 }, () => 20).degree, 'failure');
assert.equal(resolveCheck({ baseModifier: 30, dc: 20 }, () => 1).degree, 'success');
assert.equal(resolveCheck({ baseModifier: 10, dc: 20 }, () => 10).degree, 'success');
assert.equal(resolveCheck({ baseModifier: 10, dc: 20 }, () => 20).degree, 'criticalSuccess');
assert.equal(resolveCheck({ baseModifier: 0, dc: 20 }, () => 10).degree, 'criticalFailure');
assert.equal(resolveCheck({ baseModifier: 0, dc: 20, degreeAdjustments: [{ source: 'incapacitation', shift: 1 }] }, () => 10).degree, 'failure');
// Selected degree operations preserve explicit GM order, including fixed outcomes.
for(const [from,better,worse] of [
 ['criticalFailure','success','criticalFailure'],['failure','criticalSuccess','criticalFailure'],
 ['success','criticalSuccess','criticalFailure'],['criticalSuccess','criticalSuccess','failure'],
] as const){
 assert.equal(applyDegreeAdjustments(from,[{source:'better',shift:2}]).degree,better);
 assert.equal(applyDegreeAdjustments(from,[{source:'worse',shift:-2}]).degree,worse);
 assert.equal(applyDegreeAdjustments(from,[{source:'fixed',to:'failure'}]).degree,'failure');
}
const fixedOutcome=resolveCheck({baseModifier:0,dc:20,degreeAdjustments:[
 {source:'only-success',from:'success',to:'failure'},
 {source:'only-crit',from:'criticalSuccess',to:'success'},
]},()=>20);
assert.equal(fixedOutcome.initialDegree,'criticalSuccess');
assert.equal(fixedOutcome.degree,'success');
assert.equal(fixedOutcome.adjustmentTrace[0].applicable,false);
assert.equal(fixedOutcome.adjustmentTrace[1].applicable,true);
let invalidDegreeDraws=0;
assert.throws(()=>resolveCheck({baseModifier:0,dc:20,degreeAdjustments:[{source:'bad',shift:0 as never}]},()=>{invalidDegreeDraws++;return 10}));
assert.equal(invalidDegreeDraws,0);
let rolls = [2, 18];
assert.equal(resolveCheck({ baseModifier: 4, dc: 20, fortune: 'roll-twice' }, () => rolls.shift()!).natural, 18);
rolls = [2, 18];
assert.equal(resolveCheck({ baseModifier: 4, dc: 20, misfortune: 'roll-twice' }, () => rolls.shift()!).natural, 2);
let calls = 0;
assert.equal(resolveCheck({ baseModifier: 4, dc: 20, fortune: 'f', misfortune: 'm' }, () => { calls++; return 8; }).fortuneCancelled, true);
assert.equal(calls, 1);
// Preselected substitutions participate in fortune cancellation, not hidden RNG.
// Selection is per check; the caller owns consuming an effect after resolution.
const fixedFortune = {source:'occurrence:fixed',value:20,effectType:'fortune'} as const;
const fixedMisfortune = {source:'occurrence:bad',value:1,effectType:'misfortune'} as const;
const noRoll = () => { throw Error('Unexpected die'); };
const fixed = resolveCheck({baseModifier:0,dc:20,substitution:fixedFortune,fortune:'other'},noRoll);
assert.equal(fixed.degree,'criticalSuccess');
assert.deepEqual(fixed.dice,[]);
assert.equal(fixed.selectedSubstitution?.source,'occurrence:fixed');
assert.equal(resolveCheck({baseModifier:0,dc:1,substitution:fixedMisfortune},noRoll).degree,'failure');
assert.deepEqual(checkDistribution({baseModifier:0,dc:20,substitution:fixedFortune}),
  {counts:{criticalFailure:0,failure:0,success:0,criticalSuccess:1},denominator:1,mode:'substitute'});
let cancellationDraws=0;
const cancelled=resolveD20({substitution:fixedFortune,misfortune:'opposing'},()=>{cancellationDraws++;return 8});
assert.equal(cancelled.fortuneCancelled,true);
assert.equal(cancelled.selectedSubstitution,undefined);
assert.deepEqual(cancelled.dice,[8]);
assert.equal(cancellationDraws,1);
assert.equal(resolveD20({substitution:fixedMisfortune,fortune:'opposing'},()=>12).natural,12);
assert.throws(()=>resolveD20({substitution:{...fixedFortune,value:21}},noRoll));
assert.throws(()=>resolveD20({substitution:{...fixedFortune,value:0}},noRoll));
assert.equal(resolveD20({},()=>9).natural,9);
// Native Strike uses the same zero-draw substitution and natural adjustment.
{
 const finesse:WeaponAttack={id:'sword',name:'Sword',group:'sword',attackBonus:9,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['finesse'],propertyRunes:[]};
 const devised={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:1,actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions:[],weapons:[finesse],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,devisedTargetId:'enemy',devisedRoll:15} as unknown as Combatant;
 const fortune: Combatant={...devised,conditions:[{name:'Sure Strike'}]};
 assert.equal(rollStrikeCheck(fortune,'enemy',finesse,9,20,noRoll).nat,15);
 assert.equal(rollStrikeCheck({...devised,devisedRoll:20},'enemy',finesse,9,29,noRoll).degree,'criticalSuccess');
}
assert.equal(resolveFlatCheck(21, () => { throw Error('No roll'); }).success, false);
assert.equal(resolveFlatCheck(1, () => { throw Error('No roll'); }).success, true);
assert.equal(resolveFlatCheck(5, () => 5).success, true);
assert.throws(() => resolveCheck({ baseModifier: 0, dc: 15 }, () => 21));
for (const [agile, expected] of [[false, [0, -5, -10, -10]], [true, [0, -4, -8, -8]]] as const) {
  expected.forEach((penalty, previousAttacks) => assert.equal(multipleAttackPenalty({ previousAttacks, onOwnTurn: true, agile }), penalty));
}
assert.equal(multipleAttackPenalty({ previousAttacks: 2, onOwnTurn: false, agile: false }), 0);
assert.equal(multipleAttackPenalty({ previousAttacks: 2, onOwnTurn: true, agile: true, flurry: 'edge' }), -4);
assert.equal(multipleAttackPenalty({ previousAttacks: 2, onOwnTurn: true, agile: true, flurry: 'masterful' }), -2);

const weapon = { weaponDice: 3, dieSize: 6, flat: 2, critical: true, strikingDice: 3 as const };
assert.equal(rollWeaponDamage({ ...weapon, deadlyDie: 8 }, () => 3).total, 28);
assert.equal(rollWeaponDamage({ ...weapon, fatalDie: 10 }, sides => sides).total, 74);
assert.equal(rollWeaponDamage({ ...weapon, criticalImmune: true, deadlyDie: 8 }, () => 3).total, 17);
assert.equal(rollWeaponDamage({ ...weapon, critical: false, fatalDie: 10 }, sides => sides).total, 20);
assert.equal(basicSaveMultiplier('success'), 0.5);
assert.equal(scaleDamage(7, 0.5), 3);

const components = [
  { source: 'weapon', type: 'slashing', amount: 8, tags: ['cold-iron'] },
  { source: 'sneak', type: 'slashing', amount: 3, category: 'precision' as const, tags: ['cold-iron'] },
  { source: 'rune', type: 'fire', amount: 4 },
  { source: 'spell', type: 'fire', amount: 6 },
];
const effect = { components };
const current = mitigateDamage(effect, {
  immunities: [{ id: 'no-precision', require: ['precision'] }],
  weaknesses: [
    { id: 'cold-iron', require: ['cold-iron'], value: 5 },
    { id: 'slash', require: ['slashing'], value: 3 },
    { id: 'fire', require: ['fire'], value: 4 },
  ],
  resistances: [{ id: 'all', require: ['all-damage'], value: 5 }],
});
assert.equal(current.total, 25);
assert.equal(current.weaknesses.length, 3);
assert.equal(current.resistances.length, 1);
assert.deepEqual(current.immunityTrace[1].immune, ['no-precision']);
const overlap = mitigateDamage(effect, { resistances: [
  { id: 'all', require: ['all-damage'], value: 5 },
  { id: 'fire', require: ['fire'], value: 8 },
  { id: 'fire2', require: ['fire'], value: 4 },
] });
assert.equal(overlap.total, 8);
assert.equal(overlap.resistances.length, 2);
assert.equal(mitigateDamage(effect, { resistances: [{ id: 'physical', require: ['physical'], except: ['cold-iron'], value: 5 }] }).total, 21);
assert.equal(mitigateDamage(effect, { immunities: [{ id: 'fire', require: ['fire'] }], weaknesses: [{ id: 'fire-weak', require: ['fire'], value: 10 }] }).total, 11);
assert.equal(mitigateDamage({ components: [{ source: 'bleeding', type: 'bleed', amount: 5 }] }, { resistances: [{ id: 'physical', require: ['physical'], value: 3 }] }).total, 2);
assert.equal(mitigateDamage({ components: [{ source: 'weapon', type: 'slashing', amount: 10, tags: ['non-magical'] }] }, { resistances: [{ id: 'r', require: ['physical'], doubleIf: ['non-magical'], value: 3 }] }).total, 4);
assert.equal(mitigateDamage({ components: [{ source: 'weapon', type: 'slashing', amount: 3 }] }, { resistances: [{ id: 'r', require: ['physical'], value: 10 }] }).total, 0);
assert.deepEqual(absorbTemporaryHP(8, 10, 3), { absorbed: 3, hpDamage: 5, hpLost: 5, hp: 5, temporaryHP: 0 });
// Explicit resistance selection can differ from the automatic defender-optimal choice.
const mixedDefenses = { resistances: [
  { id: 'all', require: ['all-damage'], value: 5 },
  { id: 'fire', require: ['fire'], value: 8 },
] };
assert.equal(mitigateDamage(effect, mixedDefenses, {}, { all: 'fire' }).total, 16);
assert.equal(mitigateDamage(effect, mixedDefenses, {}, { all: 'slashing' }).total, 8);
assert.throws(() => mitigateDamage(effect, mixedDefenses, {}, { all: 'cold' }));
assert.throws(() => mitigateDamage(effect, mixedDefenses, {}, { all: 'fire', fire: 'fire' }));
assert.equal(mitigateDamage(effect, mixedDefenses).resistanceChoices.length, 3);

const contact = { components: [], tags: ['water'], contactWeaknesses: [
  { defenseId: 'water', damageType: 'untyped' },
] };
const contactDefenses = { weaknesses: [
  { id: 'water', require: ['water'], value: 5 },
  { id: 'untyped', require: ['untyped'], value: 8 },
], resistances: [{ id: 'all', require: ['all-damage'], value: 2 }] };
assert.equal(mitigateDamage(contact, contactDefenses).total, 3);
assert.equal(mitigateDamage({ components: [], tags: ['water'] }, contactDefenses).total, 0);
assert.equal(mitigateDamage(contact, { ...contactDefenses, immunities: [{ id: 'no-water', require: ['water'] }] }).total, 0);
assert.equal(mitigateDamage({ ...contact, components: [{ source: 'water-blast', type: 'cold', amount: 3 }] }, contactDefenses).total, 6);
assert.throws(() => mitigateDamage({ ...contact, tags: [] }, contactDefenses));

const combined = combineDamageEffects([
  { tags: ['silver'], components: [{ source: 'first', type: 'slashing', amount: 4 }] },
  { components: [{ source: 'second', type: 'slashing', amount: 5 }] },
]);
const silverResist = { resistances: [{ id: 'physical', require: ['physical'], except: ['silver'], value: 10 }] };
assert.equal(mitigateDamage(combined, silverResist).total, 4);
const slashWeak = { weaknesses: [{ id: 'slash', require: ['slashing'], value: 3 }] };
assert.equal(mitigateDamage(combined, slashWeak).total, 12);
assert.equal(mitigateDamage({ components: [combined.components[0]] }, slashWeak).total
  + mitigateDamage({ components: [combined.components[1]] }, slashWeak).total, 15);
const multipleTypeWeak = mitigateDamage(effect, { weaknesses: [{ id: 'broad', require: ['all-damage'], value: 3 }] }, { broad: 'fire' });
assert.deepEqual(multipleTypeWeak.weaknessChoices, [{ id: 'broad', types: ['slashing', 'fire'], chosen: 'fire', explicit: true }]);

const criticalParts = [
  { source: 'weapon', type: 'piercing', amount: 5 },
  { source: 'precision', type: 'piercing', amount: 3, category: 'precision' as const },
  { source: 'splash', type: 'fire', amount: 2, category: 'splash' as const },
];
assert.deepEqual(scaleStrikeComponents(criticalParts, true).map(p => p.amount), [10, 6, 2]);
assert.deepEqual(scaleStrikeComponents(criticalParts, true, true).map(p => p.amount), [5, 3, 2]);
assert.equal(mitigateDamage({ components: scaleStrikeComponents(criticalParts, true) }, {
  immunities: [{ id: 'precision', require: ['precision'] }],
}).total, 12);
assert.equal(scaleDamage(1, 0.5), 1);
assert.equal(scaleDamage(0, 0.5), 0);
assert.equal(scaleDamage(1, 0), 0);
assert.throws(() => scaleDamage(-1, 1));
assert.throws(() => absorbTemporaryHP(-1, 10, 3));
assert.equal(mitigateDamage(combineDamageEffects([contact, contact]), contactDefenses).total, 3);
const damageWithModifiers = rollWeaponDamage({ ...weapon, modifiers: [
  { source: 'rage', type: 'status', value: 2 },
  { source: 'courage', type: 'status', value: 1 },
  { source: 'enfeebled', type: 'status', value: -1 },
] }, () => 3);
assert.equal(damageWithModifiers.total, 24);
assert.equal(damageWithModifiers.modifiers.trace[1].suppressedBy, 'rage');
assert.equal(rollWeaponDamage({ ...weapon, weaponDice: 1, flat: -10, critical: false }, () => 1).total, 1);
assert.equal(scaleStrikeComponents([{ source: 'bleed', type: 'bleed', amount: 3,
  category: 'persistent', doubleOnCritical: true }], true)[0].amount, 6);
assert.equal(scaleStrikeComponents([{ source: 'crit-only', type: 'fire', amount: 3,
  doubleOnCritical: false }], true)[0].amount, 3);
// Exact probabilities share the actual check resolution path.
const normalDist = checkDistribution({ baseModifier: 0, dc: 10 });
assert.deepEqual(normalDist.counts, { criticalFailure: 1, failure: 8, success: 10, criticalSuccess: 1 });
const fortuneDist = checkDistribution({ baseModifier: 0, dc: 10, fortune: 'true-strike' });
assert.equal(fortuneDist.counts.criticalSuccess, 39);
assert.equal(fortuneDist.counts.criticalFailure, 1);
const misfortuneDist = checkDistribution({ baseModifier: 0, dc: 10, misfortune: 'curse' });
assert.equal(misfortuneDist.counts.criticalFailure, 39);
assert.equal(misfortuneDist.counts.criticalSuccess, 1);
assert.equal(checkDistribution({ baseModifier: 0, dc: 10, fortune: 'f', misfortune: 'm' }).denominator, 20);
// Exhaustive execution parity including conditional adjustments and roll-twice.
for (const mode of ['normal', 'fortune', 'misfortune'] as const) {
  const input = { baseModifier: 4, dc: 18,
    fortune: mode === 'fortune' ? 'f' : undefined, misfortune: mode === 'misfortune' ? 'm' : undefined,
    degreeAdjustments: [{ source: 'improved save', from: 'success' as const, shift: 1 as const }] };
  const distribution = checkDistribution(input);
  const actual = { criticalFailure: 0, failure: 0, success: 0, criticalSuccess: 0 };
  for (let a = 1; a <= 20; a++) for (let b = 1; b <= (mode === 'normal' ? 1 : 20); b++) {
    const dice = [a,b];
    actual[resolveCheck(input, () => dice.shift()!).degree]++;
  }
  assert.deepEqual(distribution.counts, actual);
}
assert.equal(applyDegreeAdjustments('criticalSuccess', [{ source: 'up', shift: 1 }, { source: 'down', shift: -1 }]).degree, 'success');
assert.equal(applyDegreeAdjustments('criticalSuccess', [{ source: 'down', shift: -1 }, { source: 'up', shift: 1 }]).degree, 'criticalSuccess');
assert.equal(dieRollerFromRandom({ next: () => 0.999 })(20), 20);
assert.equal(dieRollerFromRandom({ next: () => 0 })(20), 1);
assert.throws(() => dieRollerFromRandom({ next: () => 1 })(20));
assert.throws(() => resolveFlatCheck(NaN, () => 10));

const mixedRoll = [{ source: 'fire', type: 'fire', amount: 3 },
  { source: 'cold', type: 'cold', amount: 3 },
  { source: 'precision', type: 'fire', amount: 1, category: 'precision' as const }];
assert.deepEqual(scaleDamageRoll(mixedRoll, 0.5, 'whole-roll').components.map(p => p.amount), [2, 1, 0]);
assert.deepEqual(scaleDamageRoll(mixedRoll, 0.5, 'whole-roll', [2]).components.map(p => p.amount), [1, 1, 1]);
assert.equal(scaleDamageRoll(mixedRoll, 0.5, 'per-type').total, 3);
assert.equal(scaleDamageRoll([{ source: 'x', type: 'fire', amount: 1 }, { source: 'y', type: 'cold', amount: 1 }], 0.5, 'whole-roll').total, 1);
assert.equal(scaleDamageRoll([{ source: 'x', type: 'fire', amount: 1 }, { source: 'y', type: 'cold', amount: 1 }], 0.5, 'per-type').total, 2);
assert.equal(scaleDamageRoll(mixedRoll, 0, 'whole-roll').total, 0);
assert.equal(scaleDamageRoll(mixedRoll, 2, 'whole-roll').total, 14);
assert.equal(scaleDamageRoll([{ source: 'zero', type: 'fire', amount: 0 }], 0.5, 'whole-roll').total, 0);

const steel = { hp: 20, brokenThreshold: 10 };
assert.deepEqual(resolveShieldBlock({ blockableDamage: 12, hardness: 5, shield: steel }),
  { prevented: 5, creatureDamage: 7, shieldDamage: 7, shieldHP: 13, shieldHPLost: 7, broken: false, destroyed: false });
assert.equal(resolveShieldBlock({ blockableDamage: 15, hardness: 5, shield: steel }).broken, true);
assert.equal(resolveShieldBlock({ blockableDamage: 40, hardness: 5, shield: steel }).destroyed, true);
assert.equal(resolveShieldBlock({ blockableDamage: 4, hardness: 5, otherDamage: 3, shield: steel }).creatureDamage, 3);
assert.equal(resolveShieldBlock({ blockableDamage: 4, hardness: 5, shield: steel }).shieldDamage, 0);
assert.equal(resolveShieldBlock({ blockableDamage: 12, hardness: 5 }).shieldHP, null);
assert.equal(resolveShieldBlock({ blockableDamage: 12, hardness: 5, extraPrevention: 5, shield: steel }).creatureDamage, 2);
assert.throws(() => resolveShieldBlock({ blockableDamage: 0, hardness: 5, shield: steel }));
assert.throws(() => resolveShieldBlock({ blockableDamage: 8, hardness: 5, shield: { hp: 10, brokenThreshold: 10 } }));
// Compare polynomial assignment against a brute-force independent oracle.
function brute(weights: number[][], row = 0, used = new Set<number>()): number {
  if (row === weights.length) return 0;
  let best = brute(weights, row + 1, used);
  weights[row].forEach((w,col) => {
    if (!used.has(col) && w > 0) {
      const next = new Set(used); next.add(col);
      best = Math.max(best, w + brute(weights, row + 1, next));
    }
  });
  return best;
}
let seed = 731;
function nextInt(n: number) { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed % n; }
for (let n = 1; n <= 5; n++) for (let m = 0; m <= 5; m++) for (let k = 0; k < 15; k++) {
  const weights = Array.from({length:n}, () => Array.from({length:m}, () => nextInt(12)));
  const selected = maximumResistanceAssignment(weights);
  assert.equal(selected.reduce((a,b) => a+b.amount,0), brute(weights));
  assert.equal(new Set(selected.map(x => x.row)).size,selected.length);
  assert.equal(new Set(selected.map(x => x.col)).size,selected.length);
}
assert.equal(maximumResistanceAssignment([[8,7],[7,0]]).reduce((n,x) => n+x.amount,0),14);
const large = Array.from({length:32},(_,i) => Array.from({length:80},(_,j) => i === j ? 100 : 1));
assert.equal(maximumResistanceAssignment(large).reduce((n,x) => n+x.amount,0),3200);
assert.deepEqual(maximumResistanceAssignment([]),[]);
assert.deepEqual(maximumResistanceAssignment([[]]),[]);
assert.throws(() => maximumResistanceAssignment([[1],[]]));
assert.deepEqual(current.accounting,{ incoming:21, immunityPrevented:3, weaknessAdded:12, resistancePrevented:5,total:25 });
const mixedResistance = mitigateDamage({ components:[
  {source:'mundane',type:'slashing',amount:3,tags:['non-magical']},
  {source:'magical',type:'slashing',amount:9,tags:['magical']},
]}, { resistances:[{id:'double',require:['physical'],value:5,doubleIf:['non-magical']}] });
assert.equal(mixedResistance.total,4);
assert.equal(mixedResistance.resistanceTrace[0].applied?.amount,8);
const shared = [
  {id:'a',effectId:'cast1',targetId:'summoner',poolId:'link',amount:8},
  {id:'b',effectId:'cast1',targetId:'eidolon',poolId:'link',amount:14},
  {id:'c',effectId:'cast2',targetId:'summoner',poolId:'link',amount:5},
  {id:'d',effectId:'cast1',targetId:'ally',poolId:'ally',amount:12},
];
const grouped = groupSharedPoolDamage(shared);
assert.deepEqual(grouped.map(g => [g.poolId,g.effectId,g.amount,g.chosenId]),
  [['link','cast1',14,'b'],['link','cast2',5,'c'],['ally','cast1',12,'d']]);
assert.equal(grouped[0].trace[0].applied,false);
assert.equal(absorbTemporaryHP(grouped[0].amount,30,4).hp,20);
assert.throws(() => groupSharedPoolDamage([shared[0],shared[0]]));
assert.throws(() => groupSharedPoolDamage([shared[0],{...shared[0],id:'new'}]));
assert.deepEqual(splitDamageTransfer(10,4),{ original:10,retained:6,transferred:4 });
assert.throws(() => splitDamageTransfer(3,4));
console.log('Rules Agent C numerical regression tests passed.');

import {rollSecretCheck} from '../src/lib/pf2eRules';
const secretDice=[2,18];
assert.deepEqual(rollSecretCheck(4,20,true,()=>secretDice.shift()!),{natural:18,modifier:4,total:22,dc:20,degree:'success'});
assert.throws(()=>rollSecretCheck(4,20,false,()=>21));
