import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {creatureDistanceFt,isNear} from '../combat/gridGeometry';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';

/** The Bellflower Tiller's crop: the party's other characters, up to six, and whoever Quick Harvest adds. They count
 * while they are within 60 feet. */
const TILLER='feats:dwL0Y0P2x4pn2cft';
export const QUICK_HARVEST='feats:dPOH2iZ6ZT1jwpz9',SILO_CROP='feats:BoDfpvHIRHXheOyM',GARDEN_PATH='feats:bXoGskH0SYfdcEtJ',
 CROP_PROTECTION='feats:yHiH50dPLyvemeL5',SCARECROW='feats:RivbJYEBUyfLwPh7',PRACTICED_GUIDANCE='feats:0Bu48kn3Deq9gHQE';
type Owner=Parameters<typeof ownsPublishedFeat>[0];
export const ownsTillerFeat=(c:Owner,id:string)=>ownsPublishedFeat(c,TILLER,['Archetype'])&&ownsPublishedFeat(c,id,['Archetype']);
const adopted=(tiller:Combatant,c:Combatant)=>c.conditions.some(k=>k.name==='Crop'&&k.sourceId===tiller.id);
/** Party characters are crop from the start; a companion or a stranger has to be added. */
const isCharacter=(c:Combatant)=>c.side==='pc'&&!!c.sourceCharacterId&&!c.companionKind&&!c.masterCombatantId;
export const inCrop=(tiller:Combatant,c:Combatant):boolean=>c.id!==tiller.id&&c.side===tiller.side&&!c.defeated&&!c.mergedFamiliar&&(isCharacter(c)||adopted(tiller,c))&&creatureDistanceFt(tiller,c)<=60;
/** Scarecrow: the weapon's dice as bonus damage against a creature beside two or more of the crop. */
export const scarecrowDamage=(state:readonly Combatant[],tiller:Combatant,foe:Combatant,dice:number):number=>
 foe.side!==tiller.side&&ownsTillerFeat(tiller,SCARECROW)&&state.filter(c=>inCrop(tiller,c)&&isNear(c,foe,5)).length>=2?dice:0;
/** Practiced Guidance: a success to Aid the crop is a critical success. */
export const guidedAidDegree=(tiller:Combatant,helped:Combatant,degree:DegreeOfSuccess):DegreeOfSuccess=>
 degree==='success'&&ownsTillerFeat(tiller,PRACTICED_GUIDANCE)&&inCrop(tiller,helped)?'criticalSuccess':degree;
