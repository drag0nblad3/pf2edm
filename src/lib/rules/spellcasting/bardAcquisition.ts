import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type { ImportedFeat, SpellEntry, SpellcasterProfile } from '../../../types/pf2e';
import { normalizeRulesName } from '../../pf2eRulesCompendium';

// Player Core Bard: native builder grants, not inferred imported ownership.
const museSpells: Readonly<Record<string,string>>={
  'maestro muse':'Soothe','enigma muse':'Sure Strike',
  'polymath muse':'Phantasmal Minion','warrior muse':'Fear','trickster muse':'Biting Words',
};
export function bardMuseSpell(muse:string):string|undefined {
  return museSpells[muse.trim().toLowerCase()];
}
export function bardRankChoiceLimit(level:number,rank:number):number {
  return level<2*rank-1?0:Math.min(3,level-2*rank+3);
}
export function bardRepertoireChoices(names:readonly string[],level:number,rank:number,grant?:string):string[] {
  const seen=new Set(grant?[normalizeRulesName(grant)]:[]);
  const chosen:string[]=[];
  for(const name of names){
    const key=normalizeRulesName(name);
    if(!key||seen.has(key))continue;
    seen.add(key);chosen.push(name);
  }
  return chosen.slice(0,bardRankChoiceLimit(level,rank));
}
export function resolveAdditionalMuse(primary:string,choice:string|undefined,level:number,feats:readonly ImportedFeat[]):string|undefined{
 if(level<2||!choice||normalizeRulesName(choice)===normalizeRulesName(primary)||!bardMuseSpell(choice))return;
 return feats.some(f=>f.category==='Class'&&f.level<=level&&!!f.slot&&normalizeRulesName(f.name)==='multifarious muse')?choice:undefined;
}
export function bardFocusGrants(muse:string,level:number,feats:readonly ImportedFeat[],additionalMuse?:string):{name:string;cantrip:boolean}[] {
  const out=[{name:'Courageous Anthem',cantrip:true},{name:'Counter Performance',cantrip:false}];
  const has=(name:string)=>feats.some(f=>f.category==='Class'&&!!f.slot&&f.level<=level&&normalizeRulesName(f.name)===normalizeRulesName(name));
  const hasMuse=(name:string)=>[muse,additionalMuse??''].some(s=>normalizeRulesName(s)===name);
  if(hasMuse('maestro muse'))out.push({name:'Lingering Composition',cantrip:false});
  if(has('Hymn of Healing'))out.push({name:'Hymn of Healing',cantrip:false});
  if(level>=2&&hasMuse('enigma muse')&&has("Loremaster's Etude"))out.push({name:"Loremaster's Etude",cantrip:false});
  if(level>=2&&hasMuse('warrior muse')&&has('Song of Strength'))out.push({name:'Song of Strength',cantrip:true});
  if(level>=2&&hasMuse('maestro muse')&&has('Uplifting Overture'))out.push({name:'Uplifting Overture',cantrip:true});
  return out;
}
export function bardSignatureSpells(spells:readonly SpellEntry[],level:number,choices?:Record<number,string>):string[]{
  if(level<3)return [];
  const names:string[]=[];
  for(let rank=1;rank<=Math.ceil(level/2);rank++){
    const chosen=choices?.[rank];if(!chosen)continue;
    const match=spells.find(s=>s.rank===rank&&!s.isCantrip&&!s.isFocus&&normalizeRulesName(s.name)===normalizeRulesName(chosen));
    if(match&&!names.some(n=>normalizeRulesName(n)===normalizeRulesName(match.name)))names.push(match.name);
  }
  return names;
}

const VERSATILE_SIGNATURE={source:'feats:toFhkS9QbObxg6cp',name:'Versatile Signature',className:'bard',level:4};
export interface SignatureSwap {from:string;to:string;rank:number}
/** Versatile Signature: during daily preparations, one signature spell can
 * become another repertoire spell of the same rank. Choices are always read
 * from the signatures held before today's preparations, so only one changes. */
export function versatileSignatureSwaps(owner:Omit<Parameters<typeof ownsReviewedClassFeat>[0],'side'>,before:SpellcasterProfile):SignatureSwap[]{
  if(before.castingType!=='spontaneous'||before.castingSource==='archetype'||!ownsReviewedClassFeat({...owner,side:'pc'},VERSATILE_SIGNATURE,true))return [];
  const held=before.signatureSpells??[],holds=(name:string)=>held.some(n=>normalizeRulesName(n)===normalizeRulesName(name));
  const ranked=before.spells.filter(s=>s.rank>0&&!s.isCantrip&&!s.isFocus&&!s.isInnate);
  return held.flatMap(from=>{
    const rank=ranked.find(s=>normalizeRulesName(s.name)===normalizeRulesName(from))?.rank;
    return ranked.filter(s=>s.rank===rank&&!holds(s.name)).map(s=>({from,to:s.name,rank:s.rank}));
  });
}
export const swapSignature=(before:SpellcasterProfile,swap:SignatureSwap|undefined):string[]=>
  (before.signatureSpells??[]).map(n=>n===swap?.from?swap.to:n);
