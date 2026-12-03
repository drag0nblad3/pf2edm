// Apply only the reviewed new PC initialization projection in a disposable
// current-main checkout. Never overwrite concurrent combatEngine changes.
import fs from 'node:fs';
const file=process.argv[2];
if(!file)throw Error('Expected disposable combat engine file');
let text=fs.readFileSync(file,'utf8');
const edits=[
 ["    const held=initialHeldEquipment(playerWeapons,!!pc.shield);\n    combatants.push({","    const held=initialHeldEquipment(playerWeapons,!!pc.shield);\n    const heritageResistance=resolveHeritageResistance(pc);\n    const foundryHeritageId=identifyRecoveryHeritage(pc);\n    combatants.push({"],
 ["      sourceCharacterId: pc.id,\n      name: pc.name,","      sourceCharacterId: pc.id,\n      ...(foundryHeritageId?{foundryHeritageId}:{}),\n      ...(heritageResistance.resistances.length?{resistances:heritageResistance.resistances}:{}),\n      name: pc.name,"]
];
for(const [before,after] of edits){
 if(text.split(before).length!==2)throw Error('Main PC initialization changed: '+before);
 text=text.replace(before,after);
}
const firstImport="import {resolveHeritageResistance} from './rules/imports/foundryDamageDefenses';";
if(text.includes(firstImport))throw Error('Main already contains pilot heritage import');
fs.writeFileSync(file,"import {identifyRecoveryHeritage} from './rules/imports/foundryHeritageRecovery';\n"+firstImport+'\n'+text);
console.log('Applied only reviewed PC initialization edits');
