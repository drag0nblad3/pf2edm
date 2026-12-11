import type {CharacterSheet,Combatant,ImportedFeat,SpellEntry} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {validApparitions,primaryVessel,replacePrimaryVessel} from '../../animistApparitions';

export const CIRCLE_OF_SPIRITS='feats:M8jbV0il124Ve5oV';
type Owner={id:string;className?:string;level:number;feats?:readonly ImportedFeat[];side?:string};
export function ownsCircleOfSpirits(a:Owner){
 return a.className==='Animist'&&ownsClassChoice(a,{className:'Animist',level:1,parentId:'class-features:P3rO6yeGY7YbccRG',choiceId:'class-features:Zz7FPvmAaOpebHbu',action:{id:CIRCLE_OF_SPIRITS,cost:1}});
}
export type ApparitionAuthority={ids:readonly string[];focusSpells:readonly SpellEntry[];level:number};
export function apparitionAuthority(pc:CharacterSheet):ApparitionAuthority|undefined{
 if(pc.source!=='builder'||!ownsCircleOfSpirits(pc)||!validApparitions(pc.level,pc.animistApparitions))return;
 const vessel=primaryVessel(pc.animistApparitions!,pc.level);
 if(!vessel||pc.focusSpells.filter(s=>s.publishedSpellSourceId===vessel.publishedSpellSourceId).length!==1)return;
 return {ids:[...pc.animistApparitions!],focusSpells:[...pc.focusSpells],level:pc.level};
}
export function apparitionStateIssue(a:Combatant,trusted:ApparitionAuthority|undefined):string|undefined{
 if(!trusted)return a.animistApparitions===undefined?undefined:'Unowned apparition state';
 if(a.side!=='pc'||a.masterCombatantId||!ownsCircleOfSpirits(a)||a.level!==trusted.level||!validApparitions(a.level,a.animistApparitions))return 'Invalid apparition ownership';
 const ids=a.animistApparitions!;
 if(ids.length!==trusted.ids.length||ids.some(id=>!trusted.ids.includes(id)))return 'Attuned apparitions differ from encounter start';
 const expected=replacePrimaryVessel(trusted.ids,trusted.focusSpells,a.level,ids[0]);
 if(!expected||JSON.stringify(expected.focusSpells)!==JSON.stringify(a.focusSpells))return 'Primary apparition vessel differs from authorized focus spells';
}
