// Where Foundry encodes a source's mechanics. Besides an item's own rule
// elements, Foundry uses linked effect items (selfEffect or @UUID links into
// the effect packs, each with its own rule elements) and inline roll macros
// (@Check, @Damage, @Template) in the description.
import {readSourcePacks} from './audit-content-fidelity.mjs';

export const EFFECT_PACKS=['feat-effects','spell-effects','equipment-effects','other-effects','bestiary-effects','campaign-effects'];
export function effectIndex(root,manifest){
  const index=new Map();
  for(const e of readSourcePacks(root,manifest,EFFECT_PACKS)){index.set(e.pack+'|'+String(e.name).toLowerCase(),e);index.set(e.pack+'|'+e.sourceId,e);}
  return index;
}
const resolve=(index,uuid)=>{const m=/^Compendium\.pf2e\.([a-z-]+)\.Item\.(.+)$/.exec(String(uuid).trim());return m?index.get(m[1]+'|'+m[2].toLowerCase())??index.get(m[1]+'|'+m[2]):undefined;};
export function foundryShape(record,index){
  const html=String(record.system?.description?.value??'');
  const links=new Set();
  if(record.system?.selfEffect?.uuid)links.add(record.system.selfEffect.uuid);
  for(const m of html.matchAll(/@UUID\[(Compendium\.pf2e\.(?:feat|spell|equipment|other|bestiary|campaign)-effects\.Item\.[^\]]+)\]/g))links.add(m[1]);
  const linkedEffects=[...links].flatMap(u=>{const e=resolve(index,u);return e?[{id:e.id,name:e.name,ruleKeys:[...new Set((e.system?.rules??[]).map(x=>String(x.key)))]}]:[];});
  const inline=['Check','Damage','Template'].filter(k=>html.includes('@'+k+'['));
  return {ownRules:(record.system?.rules??[]).filter(x=>x.ignored!==true).length,linkedEffects,inline};
}
