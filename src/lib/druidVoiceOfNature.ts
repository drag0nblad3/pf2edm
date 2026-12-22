import {isDniFeat} from './compendium/contentDni';
import {normalizeRulesName} from './pf2eRulesCompendium';

/** Voice of Nature (class-features:d5BFFHXFJYKs5LXr) grants the player's choice
 * of these druid feats. A feat already taken in a slot is not offered again. */
export const VOICE_OF_NATURE_FEATS=['Animal Empathy','Plant Empathy'] as const;
export function druidVoiceOfNatureOptions(selectedFeats:readonly string[]=[]):string[]{
 const taken=new Set(selectedFeats.map(normalizeRulesName));
 return VOICE_OF_NATURE_FEATS.filter(n=>!isDniFeat(n)&&!taken.has(normalizeRulesName(n)));
}
/** The saved choice when it is still offered, else the first offered feat. */
export function resolveDruidVoiceOfNature(choice:string|undefined,selectedFeats:readonly string[]=[]):string|undefined{
 const options=druidVoiceOfNatureOptions(selectedFeats);
 return options.find(n=>normalizeRulesName(n)===normalizeRulesName(choice??''))??options[0];
}
