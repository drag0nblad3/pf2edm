import type {ImportedFeat,SpellcasterProfile} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {isDniCompendiumFeat} from '../../compendium/contentDni';

export const NECROMANCER_DEDICATION='feats:Tt6WVxyR4YjmvZLO';
export const CREATE_ARCHETYPE_THRALL=NECROMANCER_DEDICATION+':create-thrall';
type Owner={level:number;className?:string;side?:string;feats?:readonly ImportedFeat[];spellcasters?:readonly SpellcasterProfile[]};
export function exactNecromancerArchetypeFeat(owner:Owner,name:string,id:string,min:number){
 if((links.matches as Record<string,string>)[name.toLowerCase()]!==id||isDniCompendiumFeat({n:name,sourceId:id})||
 owner.className==='Necromancer'||owner.side!==undefined&&owner.side!=='pc'||!Number.isSafeInteger(owner.level)||owner.level<min)return;
 const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===id);
 const row=rows[0];
 if(rows.length!==1||row.name!==name||row.category!=='Archetype'||!row.slot||
 !Number.isSafeInteger(row.level)||row.level<min||row.level>owner.level||
 row.sourceLink&&(row.sourceLink.documentId!==id||row.sourceLink.revision!==links.revision))return;
 return row;
}
export function archetypeThrallCaster(owner:Owner){
 if(!exactNecromancerArchetypeFeat(owner,'Necromancer Dedication',NECROMANCER_DEDICATION,2))return;
 const pools=(owner.spellcasters??[]).filter(s=>s.archetypeDedicationSourceId===NECROMANCER_DEDICATION);
 if(pools.length!==1)return;
 const sc=pools[0];
 if(sc.castingSource!=='archetype'||sc.tradition!=='occult'||sc.castingType!=='prepared'||sc.ability!=='int'||
 !Number.isFinite(sc.attackBonus)||!Number.isFinite(sc.spellDC))return;
 return sc;
}
