import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {ActionRequest,Json} from '../core/contracts';
import {CEREMONY_OF_PROTECTION,CRYSTAL_LUMINESCENCE,DANCE_OF_THE_MOUSEDEER,DECOMPOSE,ELEMENTAL_ASSAULT,EMIT_DEFENSIVE_ODOR,HOWLING_ASPECT,HYDRAULIC_DEFLECTION,INVIGORATING_MELODY,
 RADIANT_CIRCUITRY,SUDDEN_TERROR,TERRIFYING_CROAK,WARPED_REFLECTION,WATCHFUL_GAZE,goblinSongMaxTargets} from './ancestryActions';
import {FRIENDLY_NUDGE,INVENTIVE_OFFENSIVE,INVENTIVE_OFFENSIVE_TRAITS,SAOC_ASTROLOGY} from './ancestryActionsBatch';
import {checkPrograms} from '../imports/checkPrograms';
import {weaponReady} from '../../playerEquipmentRules';
import {initialCombatantSnapshot,previewBasicAction} from './basicCombatActions';
import type {GroundGeometry} from './groundMovement';

/** How the board offers a registered feat action that has no control of its
 * own: whom it takes and what its owner decides first. The action itself says
 * whether it is legal, so a row never repeats a rule. Add a feat as a row, and
 * only after its action was read against the printed text. */
interface FeatActionOffer {
 /** The registered action, which is also the published feat. */
 readonly id:string;
 readonly target:'self'|'creature'|'creatures';
 /** The most creatures one use takes. */
 most?(actor:Combatant):number;
 /** Every way its owner could use it now, when that depends on the owner. */
 uses?(actor:Combatant):readonly {readonly label:string;readonly choices:Readonly<Record<string,Json>>}[];
 readonly choice?:{readonly key:string;readonly title:string;readonly options:readonly {readonly label:string;readonly value:Json}[]};
}
export const FEAT_ACTION_OFFERS:readonly FeatActionOffer[]=[
 {id:HYDRAULIC_DEFLECTION,target:'self'},
 {id:CEREMONY_OF_PROTECTION,target:'self'},
 {id:WATCHFUL_GAZE,target:'self'},
 {id:INVIGORATING_MELODY,target:'self'},
 {id:HOWLING_ASPECT,target:'self'},
 {id:RADIANT_CIRCUITRY,target:'self'},
 {id:CRYSTAL_LUMINESCENCE,target:'self'},
 {id:DECOMPOSE,target:'self'},
 {id:ELEMENTAL_ASSAULT,target:'self',choice:{key:'element',title:'Which element?',options:[{label:'Air (electricity)',value:'air'},{label:'Earth (bludgeoning)',value:'earth'},{label:'Fire (fire)',value:'fire'},{label:'Water (cold)',value:'water'}]}},
 {id:WARPED_REFLECTION,target:'creature'},
 {id:EMIT_DEFENSIVE_ODOR,target:'creature'},
 {id:SUDDEN_TERROR,target:'creature'},
 {id:TERRIFYING_CROAK,target:'creature'},
 {id:FRIENDLY_NUDGE,target:'creature'},
 {id:DANCE_OF_THE_MOUSEDEER,target:'creatures',most:goblinSongMaxTargets},
 {id:SAOC_ASTROLOGY,target:'self'},
 // At legendary Crafting it may add two traits; the board adds one.
 {id:INVENTIVE_OFFENSIVE,target:'self',uses:a=>a.weapons.filter(w=>!w.isRanged&&weaponReady(a,w)).flatMap(w=>INVENTIVE_OFFENSIVE_TRAITS.filter(t=>!w.traits.some(x=>x.trim().toLowerCase()===t))
  .map(t=>({label:w.name+': '+t,choices:{weaponId:w.id,traits:[t]}})))},
 // Skill actions made another way, from their programs. Feint and Demoralize have their own control.
 ...checkPrograms.filter(p=>p.action!=='feint'&&p.action!=='demoralize').map((p):FeatActionOffer=>({id:p.id,target:'creature'})),
];
export const featActionOffer=(feat:Pick<ImportedFeat,'publishedFeatSourceId'>)=>FEAT_ACTION_OFFERS.find(o=>o.id===feat.publishedFeatSourceId);
export function featActionRequest(id:string,actorId:string,offer:FeatActionOffer,targetIds:readonly string[]=[],choices?:Readonly<Record<string,Json>>):ActionRequest{
 return {id,actorId,actionId:offer.id,targetIds:[...targetIds],...(choices?{choices:{...choices}}:{})};
}
/** Why the action cannot be used this way now, in its own words. */
export function featActionIssue(state:readonly Combatant[],request:ActionRequest,geometry:GroundGeometry):string|undefined{
 const preview=previewBasicAction(initialCombatantSnapshot([...state]),request,geometry);
 if(preview.route!=='resolver')return 'reason' in preview?preview.reason:'Not possible here.';
 return preview.result.allowed?undefined:preview.result.issues[0]?.message??'Not possible now.';
}
