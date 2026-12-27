import type {ImportedFeat,SpellcasterProfile} from '../../../types/pf2e';
import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';
import {publishedDeityValueChoices} from '../imports/ownedValueChoices';
export type FontAcquisition=NonNullable<SpellcasterProfile['fontAcquisition']>;
export const publishedFontChoices=(deityId:string):readonly ('heal'|'harm')[]=>
 (publishedDeityValueChoices(catalog.features.divineFont,{flag:'divineFont'},deityId)??[]).filter((c):c is 'heal'|'harm'=>c==='heal'||c==='harm');
/** Any pinned deity's published font, never an arbitrary name or
 * sanctification. The external port independently attests actual acquisition. */
export function fontChoiceEligible(acquisition:FontAcquisition):boolean{
 return typeof acquisition.ownerId==='string'&&acquisition.ownerId.length>0&&
  acquisition.revision===catalog.revision&&
  publishedFontChoices(acquisition.deityId).includes(acquisition.choice);
}
export function fontChoiceShapeValid(sc:SpellcasterProfile):boolean{
 const a=sc.fontAcquisition;
 return !a||(fontChoiceEligible(a)&&sc.tradition==='divine'&&sc.castingType==='prepared'&&
  sc.fontSpell===a.choice&&Number.isSafeInteger(sc.fontSlots)&&sc.fontSlots!>0);
}
/** Existing legacy count remains native. The acquisition port may confirm the
 * choice only on a standard materialized pool; never refill expended slots. */
export function bindReviewedFontChoice(sc:SpellcasterProfile,level:number,ownerId:string,
 acquisition:FontAcquisition,authorize:(choice:FontAcquisition)=>boolean):SpellcasterProfile|undefined{
 if(sc.fontAcquisition||!fontChoiceEligible(acquisition)||ownerId!==acquisition.ownerId||
  !authorize(acquisition)||!Number.isInteger(level)||level<1||level>5||
  sc.tradition!=='divine'||sc.castingType!=='prepared'||sc.curriculum||
  sc.fontSlots!==(level===5?5:4))return;
 const rank=Math.ceil(level/2),slots=sc.preparedSlots?.[rank];
 if(!slots||slots.filter(s=>s.font).length!==sc.fontSlots||
  slots.some(s=>s.font&&s.expended)||Object.entries(sc.preparedSlots??{}).some(([r,list])=>Number(r)!==rank&&list.some(s=>s.font)))return;
 const spellName=acquisition.choice==='heal'?'Heal':'Harm';
 return {...sc,fontSpell:acquisition.choice,fontAcquisition:{...acquisition},
  preparedSlots:{...sc.preparedSlots,[rank]:slots.map(s=>s.font?{...s,spellName}:s)}};
}
/** Legacy manual correction remains separate. Once approved, only a future
 * independently reviewed divine-intervention route can change the choice. */
export function editLegacyFontChoice(sc:SpellcasterProfile,choice:'heal'|'harm'):SpellcasterProfile{
 if(sc.fontAcquisition||!sc.fontSlots||Object.values(sc.preparedSlots??{}).some(l=>l.some(s=>s.font&&s.expended)))return sc;
 const name=choice==='heal'?'Heal':'Harm';
 return {...sc,fontSpell:choice,preparedSlots:sc.preparedSlots&&Object.fromEntries(Object.entries(sc.preparedSlots).map(([r,list])=>[r,list.map(s=>s.font?{...s,spellName:name}:s)]))};
}

/** Versatile Font (cleric L2, feats:yZ7EcM9CLddZz8Hl): each Divine Font slot
 * may hold Heal or Harm, chosen at daily preparation. */
export function ownsVersatileFont(owner:{level:number;className?:string;feats?:readonly ImportedFeat[]}):boolean{
 return (owner.className===undefined||owner.className.trim().toLowerCase()==='cleric')&&owner.level>=2&&!!owner.feats?.some(f=>f.category==='Class'&&f.level<=owner.level&&f.name.trim().toLowerCase()==='versatile font');
}
/** The spell a font slot may hold for this owner. */
export function fontSlotSpellAllowed(sc:SpellcasterProfile,name:string|null,owner?:{level:number;className?:string;feats?:readonly ImportedFeat[]}):boolean{
 const font=sc.fontSpell==='harm'?'Harm':'Heal';
 return name===font||!!owner&&ownsVersatileFont(owner)&&(name==='Heal'||name==='Harm');
}
