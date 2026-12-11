import type {CharacterSheet} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../characterBuilderDraft';
import {championCauseFromLabel} from './champion';
import {ALL_SKILLS} from '../../pf2eRules';
/** Pinned remaster Iomedae (deities:eErEiVmBqltYXFJ6, Divine Mysteries).
 * The deity requires holy sanctification and grants Intimidation.
 * The ordinary acquisition contract is shared by every champion draft. */
export const CHAMPION_DEITIES=[{id:'deities:eErEiVmBqltYXFJ6',name:'Iomedae',skill:'intimidation',sanctification:['Holy']}] as const;
export function selectedChampionDeity(className:string,subclass:string,choice:CharacterBuilderDraft['championDeity']){
 if(className!=='Champion'||!choice)return;
 const deity=CHAMPION_DEITIES.find(d=>d.id===choice.deityId&&d.sanctification.some(s=>s===choice.sanctification));
 const cause=championCauseFromLabel(subclass);
 if(!deity||!cause||['obedience','desecration','iniquity'].includes(cause))return;
 return deity;
}
export function applyNativeChampionDeity(sheet:CharacterSheet,choice:CharacterBuilderDraft['championDeity']):CharacterSheet{
 const deity=selectedChampionDeity(sheet.className,sheet.subclass??'',choice);
 if(sheet.source!=='builder'||!deity||!choice)return sheet;
 const skill=deity.skill,ability=ALL_SKILLS.find(s=>s.key===skill)!.ability;
 return {...sheet,sanctification:choice.sanctification,skills:{...sheet.skills,[skill]:sheet.skills[skill].profRank>=2?sheet.skills[skill]:{profRank:2,modifier:sheet.attributes[ability]+sheet.level+2}},specials:[...sheet.specials,'Deity: '+deity.name]};
}
