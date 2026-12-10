import {resolveCheck,type DieRoller} from '../resolution/checks';

// Player Core, Learning a Spell table; common spells of ranks 0–4.
const rows=[{priceCopper:200,dc:15},{priceCopper:200,dc:15},{priceCopper:600,dc:18},{priceCopper:1600,dc:20},{priceCopper:3600,dc:23}];
export function learnSpellMaterials(rank:number){
 return Number.isInteger(rank)&&rank>=0&&rank<rows.length?rows[rank]:undefined;
}
export function resolveLearnSpell(rank:number,modifier:number,roll:DieRoller){
 const row=learnSpellMaterials(rank);
 if(!row||!Number.isSafeInteger(modifier))throw Error('Invalid Learn a Spell check');
 const check=resolveCheck({baseModifier:modifier,dc:row.dc},roll);
 const learned=check.degree==='criticalSuccess'||check.degree==='success';
 const costCopper=check.degree==='success'?row.priceCopper:check.degree==='criticalSuccess'||check.degree==='criticalFailure'?row.priceCopper/2:0;
 return {...check,learned,costCopper,hours:Math.max(1,rank)};
}
