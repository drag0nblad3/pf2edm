import type {ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import featLinks from '../../../data/compendium/feats-source-links.json';
import spellLinks from '../../../data/compendium/spells-source-links.json';
import minds from '../../../data/compendium/psychic-mind-schedules.json';
import {CLERIC_DEDICATION_DEITIES,CLERIC_DEDICATION_RANK_ONE} from '../../../data/archetypes/clericDeities';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {resolveTraditionGrant} from './animistAttunement';

type Owner={level:number;feats?:readonly ImportedFeat[]};
function acquired(owner:Owner,name:string,id:string,min:number){
 const feat=lookupCompendiumFeat(name);
 if(!feat||feat.sourceId!==id||feat.l!==min||isDniCompendiumFeat(feat))return;
 const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===id);
 const row=rows[0];
 if(rows.length!==1||row.name!==name||row.category!=='Archetype'||!row.slot||
 !Number.isSafeInteger(row.level)||row.level<min||row.level>owner.level||
 row.sourceLink&&(row.sourceLink.documentId!==id||row.sourceLink.revision!==featLinks.revision))return;
 return row;
}
/** Explicit grant access, not an extra slot or automatic repertoire entry. */
export function archetypeRankOneGrants(owner:Owner,sc:SpellcasterProfile):SpellEntry[]{
 if(sc.castingSource!=='archetype'||owner.level<4||!(sc.slotsMax[1]>0))return [];
 const root=sc.archetypeDedicationSourceId;
 const cleric=root==='feats:smCDaPlpRDA47xjK'&&sc.castingType==='prepared'&&sc.tradition==='divine'&&sc.ability==='wis';
 const psychic=root==='feats:OW3W2vMARiojda7e'&&sc.castingType==='spontaneous'&&sc.tradition==='occult'&&['int','cha'].includes(sc.ability);
 if(!cleric&&!psychic)return [];
 const row=cleric?acquired(owner,'Cleric Dedication','feats:smCDaPlpRDA47xjK',2):acquired(owner,'Psychic Dedication','feats:OW3W2vMARiojda7e',2);
 const basic=cleric?acquired(owner,'Basic Cleric Spellcasting','feats:gc24C5CyWgqn1Lbl',4):acquired(owner,'Basic Psychic Spellcasting','feats:ePKe13FzKWaQqLo6',4);
 if(!row||!basic||row.slot===basic.slot||row.level>=basic.level)return [];
 const part=(key:string)=>row.extra?.split(' · ').find(s=>s.startsWith(key+': '))?.slice(key.length+2);
 let grant:{name:string;sourceId:string;rank:1}|undefined;
 if(cleric){
  const deity=CLERIC_DEDICATION_DEITIES.find(d=>d.name===part('Deity')&&d.sanctification.some(s=>s===part('Sanctification')));
  grant=deity&&CLERIC_DEDICATION_RANK_ONE[deity.id];
 }else{
  const mind=part('Conscious mind');
  if(part('Ability')!==sc.ability||!mind||!Object.hasOwn(minds,mind))return [];
  const name=(minds as Record<string,{gifts:Record<string,string>}>)[mind].gifts['1'];
  const sourceId=(spellLinks.matches as Record<string,string>)[name?.toLowerCase()];
  if(name&&sourceId)grant={name,sourceId,rank:1};
 }
 if(!grant)return [];
 const source=lookupCompendiumSpell(grant.name);
 if(!source||source.sourceId!==grant.sourceId||isDniCompendiumSpell(source))return [];
 const spell=resolveTraditionGrant(grant,owner.level,cleric?'divine':'occult');
 return spell&&spell.ruleStatus!=='custom'?[spell]:[];
}
