// Scoped rune floors for the reviewed Runic Weapon effect. The target is the
// actual selected weapon instance, not a guessed base weapon or name.
import {compileValue} from './dynamic-value.mjs';
const path='{item|flags.system.rulesSelections.weapon}';
const props=new Set(['runes-potency','runes-striking']);
export function projectRunicWeaponRules(rules,scope){
 if(!Array.isArray(rules)||rules.length!==3||!scope||typeof scope.ownerId!=='string'||!scope.ownerId||typeof scope.weaponId!=='string'||!scope.weaponId||scope.selectedWeaponId!==scope.weaponId||
 !Number.isSafeInteger(scope.rank)||scope.rank<1||scope.rank>10||!Number.isSafeInteger(scope.potency)||scope.potency<0||scope.potency>3||!Number.isSafeInteger(scope.damageDice)||scope.damageDice<1||scope.damageDice>64)throw Error('Unverified rune projection base or selection');
 const [choice,...alterations]=rules;
 if(choice?.key!=='ChoiceSet'||choice.flag!=='weapon'||choice.choices?.ownedItems!==true||JSON.stringify(choice.choices.types)!=='["weapon"]'||Object.keys(choice.choices).some(k=>!['ownedItems','types'].includes(k)))throw Error('Unverified weapon ChoiceSet');
 const seen=new Set(),values=new Map();
 for(const rule of alterations){
  if(rule?.key!=='ItemAlteration'||rule.itemId!==path||rule.fromEquipment!==false||rule.mode!=='upgrade'||!props.has(rule.property)||seen.has(rule.property)||Object.keys(rule).some(k=>!['key','itemId','fromEquipment','mode','property','value'].includes(k)))throw Error('Unverified rune upgrade');
  seen.add(rule.property);
  const compiled=compileValue(rule.value);
  if(compiled.references.some(r=>r!=='@item.level'))throw Error('Unbound rune upgrade fact');
  const value=compiled.evaluate(new Map([['@item.level',scope.rank]]));
  if(!Number.isSafeInteger(value)||value<1||value>3)throw Error('Invalid rune tier');
  values.set(rule.property,value);
 }
 if(seen.size!==2)throw Error('Incomplete rune upgrades');
 return {potency:Math.max(scope.potency,values.get('runes-potency')),damageDice:Math.max(scope.damageDice,1+values.get('runes-striking')),selectedWeaponId:scope.weaponId};
}
