import type { WizardThesis } from '../../../types/pf2e';
import { lookupCompendiumFeat, normalizeRulesName } from '../../pf2eRulesCompendium';
export const WIZARD_THESES:readonly WizardThesis[]=['Experimental Spellshaping','Improved Familiar Attunement','Spell Blending','Spell Substitution','Staff Nexus'];
export const EXPERIMENTAL_SPELLSHAPE_FEATS=['Reach Spell','Widen Spell'] as const;
export function wizardThesisChoice(className:string,thesis:unknown):WizardThesis|undefined{
  return className==='Wizard'&&WIZARD_THESES.includes(thesis as WizardThesis)?thesis as WizardThesis:undefined;
}
export function wizardThesisFeatGrant(className:string,thesis:unknown,experimentalFeat?:string):string|undefined{
  const choice=wizardThesisChoice(className,thesis);
  if(choice==='Improved Familiar Attunement')return 'Familiar';
  if(choice!=='Experimental Spellshaping'||!experimentalFeat)return;
  const feat=lookupCompendiumFeat(experimentalFeat);
  return feat?.l===1&&feat.rm===1&&feat.t.includes('wizard')&&feat.t.includes('spellshape')&&
    normalizeRulesName(feat.n)===normalizeRulesName(experimentalFeat)&&EXPERIMENTAL_SPELLSHAPE_FEATS.some(n=>n===feat.n)?feat.n:undefined;
}
