import type {Combatant} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import type {FixedConditionDurationReduction} from './rules/effects/fixedConditionDuration';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const rows=[
 {feat:'Unwavering Mien',sourceId:'feats:uW0VSyy75YrsvtWz',trait:'elf',rounds:1,effectTraits:['mental'],
  conditions:['Clumsy','Confused','Controlled','Dazzled','Blinded','Enfeebled','Fleeing','Frightened','Immobilized','Off-Guard','Paralyzed','Sickened','Slowed','Stunned','Stupefied','Unconscious']},
 {feat:'Cel Rau',sourceId:'feats:keMP6xVg4fMloczj',trait:'dhampir',rounds:1,conditions:['Dazzled','Blinded']},
] as const satisfies readonly (FixedConditionDurationReduction&{feat:string;trait:string})[];
/** Only owned, slotted, eligible PCs provide these optional reductions.
 * The native hostile outcome policy selects the shorter harmful duration. */
export function ancestryConditionDurationReductions(actor:Combatant):FixedConditionDurationReduction[]{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage)return [];
 return rows.filter(row=>matchesAncestryFeat([row.trait],actor.playerAncestry!,actor.playerHeritage!)&&
  !!ownedFixedAncestrySource(actor.feats??[],actor.level,row,revision));
}
