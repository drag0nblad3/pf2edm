import type {CharacterSheet} from '../../../types/pf2e';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {L4_CLASS_FEAT_ACTION_SPECS} from '../integration/l4ClassFeatActionSpecs';
import {HOOD,activeWornItems,hoodedItem} from '../imports/wornItemModifiers';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {HULKING_SIZE,shrinkSizes} from '../integration/eidolonSizes';

/** Effects a hero keeps running while exploring, because they last 10 minutes or more and cost nothing but actions.
 * The sheet records what the player keeps up; every fight then starts with it freshly renewed (encounterStart.ts). */
export const KINETIC_AURA='kinetic-aura';
const KINETICIST_DEDICATION='feats:CbfszeYw3cf99kdv';
type Mode={readonly key:string;readonly label:string};
export interface StandingEffect {id:string;name:string;modes:readonly Mode[];needsAura?:true}
export type ExplorerSheet=Pick<CharacterSheet,'id'|'name'|'className'|'level'|'feats'>&Partial<Pick<CharacterSheet,'source'|'companions'|'keptUp'|'equipment'|'wornItemRules'|'passiveItemBase'|'inventory'>>;
type Party=readonly Pick<CharacterSheet,'id'|'name'>[];
export const ON='on';
const OFF='off';
const ownsKineticAura=(pc:ExplorerSheet)=>pc.className.trim().toLowerCase()==='kineticist'||!!pc.feats?.some(f=>f.publishedFeatSourceId===KINETICIST_DEDICATION&&f.level<=pc.level);
export const keepable=L4_CLASS_FEAT_ACTION_SPECS.filter(s=>s.keepUp);

/** What this hero could keep up, with the choices each one asks for. */
export function standingEffectsFor(pc:ExplorerSheet,party:Party=[]):StandingEffect[]{
 const base=pc.companions?.find(c=>c.kind==='eidolon');
 const eidolon=base&&pc.source==='builder'&&base.eidolonArmorBase?.version==='native-eidolon-ac-v1'&&pc.companions?.filter(c=>c.kind==='eidolon').length===1&&ownsReviewedClassFeat({...pc,side:'pc'},HULKING_SIZE,true)?{...base,size:'Large' as const}:base;
 const hooded=pc.equipment&&hoodedItem(activeWornItems({...pc,equipment:pc.equipment}).active);
 return [
  ...(ownsKineticAura(pc)?[{id:KINETIC_AURA,name:'Kinetic aura',modes:[{key:ON,label:'On'}]}]:[]),
  ...(hooded?[{id:HOOD,name:hooded.name+' hood',modes:[{key:ON,label:'Up'}]}]:[]),
  ...keepable.filter(s=>acquiredClassFeat({...pc,side:'pc'},s.traits.includes('kineticist')?'kineticist':'summoner',s.name.toLowerCase(),pc.level)).flatMap(({id,name,keepUp})=>{
   const modes=keepUp!.party?party.map(p=>({key:p.id,label:p.id===pc.id?'You':p.name})):keepUp!.eidolon?eidolon?shrinkSizes(eidolon,{...pc,side:'pc'}):[]:keepUp!.modes??[{key:ON,label:'On'}];
   return modes.length?[{id,name,modes,...(keepUp!.aura?{needsAura:true as const}:{})}]:[];
  }),
 ];
}
/** What the hero keeps up now. The kinetic aura is on unless the player turned it off; the rest is off until chosen. */
export function keptUpBy(pc:ExplorerSheet,party:Party=[]):Record<string,string>{
 const chosen=Object.fromEntries(standingEffectsFor(pc,party).flatMap(e=>{
  const mode=pc.keptUp?.[e.id]??(e.id===KINETIC_AURA?ON:OFF);
  return e.modes.some(m=>m.key===mode)?[[e.id,mode] as const]:[];
 }));
 return chosen[KINETIC_AURA]?chosen:Object.fromEntries(Object.entries(chosen).filter(([id])=>!keepable.find(s=>s.id===id)?.keepUp!.aura));
}
export const auraKeptUp=(pc:ExplorerSheet)=>pc.keptUp?.[KINETIC_AURA]===ON;
/** The party with those choices written out. Only a hero who has been exploring carries them into a fight. */
export const exploringParty=<T extends ExplorerSheet>(party:readonly T[]):T[]=>party.map(pc=>{
 const keptUp=keptUpBy(pc,party);
 return Object.keys(keptUp).length||pc.keptUp?{...pc,keptUp}:pc;
});

/** The sheet with one effect turned to a mode, or off. */
export function keepUp(pc:CharacterSheet,id:string,mode:string|undefined):CharacterSheet{
 return {...pc,keptUp:{...pc.keptUp,[id]:mode??OFF}};
}
