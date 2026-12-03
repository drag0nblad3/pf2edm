// This is a guarded compatibility check in disposable CI checkout only.
// Main may change adjacent board imports while retaining the exact recovery
// call sites. Fail on changed semantics, never replace the entire main file.
import fs from 'node:fs';
const file=process.argv[2];
if(!file)throw Error('Expected disposable board file');
let text=fs.readFileSync(file,'utf8');
const edits=[
 ["import { resolveContextualFeatCheck }","import {resolveDyingProfile} from '../lib/rules/imports/foundryDyingProfile';\nimport { resolveContextualFeatCheck }"],
 [",playerRecoveryDC,stylishBonus",",stylishBonus"],
 ["    const dc = playerRecoveryDC(dyingVal,activeCombatant.feats?.some(f=>f.name.toLowerCase()==='toughness')??false);","    const dyingProfile=resolveDyingProfile(activeCombatant,dyingVal,getConditionValue(activeCombatant,'Doomed'));\n    const dc = dyingProfile.recoveryDC;"],
 ["Math.max(1, 4 - getConditionValue(activeCombatant, 'Doomed'))","dyingProfile.deathAt"],
 ["consumeGuidance,effectiveRunicWeapon,runicWeaponEligible","consumeGuidance,projectRunicWeapons,runicWeaponEligible"],
 ["const weapons=runic.length?c.weapons.map(w=>{const effects=runic.filter(k=>k.weaponId===w.id);return effects.length?effectiveRunicWeapon(w,Math.max(...effects.map(k=>k.value??1))):w;}):c.weapons;","const weapons=projectRunicWeapons(c);"],
 ["import { validateStrike, rollStrikeCheck } from '../lib/rules/integration/strikeCheck';","import { validateStrike, rollStrikeCheck } from '../lib/rules/integration/strikeCheck';\nimport {rollObservedAttackNatural} from '../lib/rules/imports/foundryAttackFortune';"],
 ["const nat = sure?Math.max(rollD20(),rollD20()):rollD20();","const nat = rollObservedAttackNatural(activeCombatant.id,sure,()=>rollD20()).natural;"]
, ["import {rollObservedAttackNatural} from '../lib/rules/imports/foundryAttackFortune';","import {rollObservedAttackNatural} from '../lib/rules/imports/foundryAttackFortune';\nimport {foundryRiderMode} from '../lib/rules/imports/foundryPilotMode';"]
, ["if(!turnOwner||storedCombatants.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return base;","const runicWeapons=foundryRiderMode()==='translated';\n    if(!turnOwner||storedCombatants.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura'].includes(k.name)||(!runicWeapons&&k.name==='Runic Weapon'))))return base;"]
, ["defensiveWindows:true,outcomeWindows:true}};\n  };\n  const dispatchBoardTransaction","defensiveWindows:true,outcomeWindows:true,...(runicWeapons?{runicWeapons:true as const}:{})}};\n  };\n  const dispatchBoardTransaction"]
, ["planPersistentDamageTicks(unit.conditions,rollDie)","planPersistentDamageTicks(unit.conditions,rollDie,unit)"]
, ["Recovery flat check ${flat} vs DC 15 → ${recovered ? 'Stopped!' : 'Continues.'}","Recovery flat check ${flat} vs DC ${tick.recovery.dc} → ${recovered ? 'Stopped!' : 'Continues.'}"]
];
for(const [before,after] of edits){
 const expected=before.startsWith('Recovery flat check')?3:2;
 if(text.split(before).length!==expected)throw Error('Main reviewed call site changed: '+before);
 text=text.replaceAll(before,after);
}
fs.writeFileSync(file,text);
console.log('Applied only the reviewed board call-site edits');
