import type { ImportedFeat } from '../../../types/pf2e';
/** Rules text alone is not evidence of execution. */
export function featAutomationStatus(feat:ImportedFeat):{automated:boolean;label:string}{
 const automated=feat.ruleStatus==='automated'&&feat.combatActionKey!=='custom_active';
 return {automated,label:automated?'Automated':feat.ruleStatus==='custom'?'Not automated · Needs review':'Not automated · Manual adjudication'};
}
