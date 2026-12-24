import type {DailyResources,SpellcasterProfile} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';

type Owner=Omit<Parameters<typeof ownsReviewedClassFeat>[0],'side'>&{daily?:DailyResources};
interface ExtraSlot {source:string;name:string;className:string;tradition:SpellcasterProfile['tradition'];spells:readonly string[]}
/** Feats that add one spell slot of the caster's highest rank which can cast
 * only the listed spells, whether or not they are in the repertoire. The slot
 * is kept apart from slotsMax so no ordinary cast can ever spend it. */
const EXTRA_SLOTS:readonly ExtraSlot[]=[
 {source:'feats:WHOCaVobY7N3UTtA',name:'Divine Evolution',className:'sorcerer',tradition:'divine',spells:['Heal','Harm']},
 {source:'feats:K3TasgeZLJQ84qtZ',name:'Primal Evolution',className:'sorcerer',tradition:'primal',spells:['Summon Animal','Summon Plant or Fungus']},
];
/** The unspent extra slot of this spellcasting entry, if the owner has one. */
export function extraSlotOf(owner:Owner,sc:SpellcasterProfile):(ExtraSlot&{rank:number})|undefined{
 if(sc.castingType!=='spontaneous'||sc.castingSource&&sc.castingSource!=='class'||sc.archetypeDedicationSourceId)return;
 const row=EXTRA_SLOTS.find(r=>r.tradition===sc.tradition&&ownsReviewedClassFeat({...owner,side:'pc'},{source:r.source,name:r.name,className:r.className,level:4},true));
 const rank=Math.max(0,...Object.entries(sc.slotsMax).filter(([,n])=>n>0).map(([r])=>Number(r)));
 return row&&rank?{...row,rank}:undefined;
}
export const extraSlotSpent=(owner:Owner,source:string)=>!!owner.daily?.classFeatureDailyUses?.includes(source);
export const spendExtraSlot=(owner:Owner,source:string):DailyResources|undefined=>extraSlotSpent(owner,source)?undefined:
 {...owner.daily,classFeatureDailyUses:[...owner.daily?.classFeatureDailyUses??[],source]};
