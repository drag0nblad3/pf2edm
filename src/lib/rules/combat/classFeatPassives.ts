import type {Combatant,GridTile} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {activeClassStance} from '../../earlyClassFeatures';
import {isDniFeat} from '../../compendium/contentDni';

type Grant={id:string;name:string;classes:readonly string[];level:number;feature?:boolean};
const rows={
 resilientMind:{id:'feats:0Bm4WMi9u0EOHbkp',name:'Resilient Mind',classes:['champion','cleric'],level:2},
 phalanx:{id:'feats:4jaCuX2JSjTSJ3wp',name:'Phalanx Formation',classes:['guardian'],level:2},
 forest:{id:'feats:lKgpe2JKaeLjgnYF',name:'Forest Passage',classes:['druid'],level:4},
 shore:{id:'feats:kS4wxSKrZxcOvSNK',name:'Shore Step',classes:['druid'],level:1,feature:true},
 tides:{id:'feats:P3eKgdsIVYhsFbYs',name:'Convergent Tides',classes:['magus'],level:2},
 swimmer:{id:'feats:epBOnfEDOd4V9mQ0',name:'Natural Swimmer',classes:['druid'],level:4},
 senses:{id:'feats:so4v9xjBFaoJ8EQs',name:'Supernatural Senses',classes:['barbarian'],level:4},
 shieldStride:{id:'feats:tHqlcgcxHXzqLHPZ',name:'Shielded Stride',classes:['fighter'],level:4},
} satisfies Record<string,Grant>;
const norm=(s:string)=>s.trim().toLowerCase();
/** Existing character ownership is sufficient in ordinary play; do not
 * reject legacy sheets solely because their source stamp is missing. */
function owns(actor:Combatant,g:Grant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&actor.level>=g.level&&g.classes.includes(norm(actor.className??''))&&!isDniFeat(g.name,g.id)&&
 !!actor.feats?.some(f=>norm(f.name)===norm(g.name)&&f.level<=actor.level&&(f.category==='Class'||g.feature&&f.category==='Feature')&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.id));
}
export function classFeatSaveModifiers(actor:Combatant,traits?:readonly string[],originTraits?:readonly string[]):NumericModifier[]{
 if(!owns(actor,rows.resilientMind)||!traits?.some(t=>norm(t)==='mental'))return [];
 return [{source:'Resilient Mind',type:'circumstance',value:originTraits?.some(t=>norm(t)==='undead')?2:1}];
}
export const ignoresAlliedLesserCover=(actor:Combatant)=>owns(actor,rows.phalanx);
export function ignoresClassFeatTerrain(actor:Combatant,tile:GridTile|undefined):boolean{
 if(!tile)return false;
 return tile.terrain==='difficult'&&tile.ancestryTerrainCause==='foliage'&&owns(actor,rows.forest)||
 tile.terrain==='water'&&(owns(actor,rows.shore)&&tile.shallowWater===true||owns(actor,rows.tides)&&activeClassStance(actor)==='Arcane Cascade');
}
export function classFeatSwimSpeed(actor:Combatant):number|undefined{
 return owns(actor,rows.swimmer)?15:undefined;
}
export function supernaturalSensesActive(actor:Combatant):boolean{
 return owns(actor,rows.senses)&&actor.conditions.some(c=>c.name==='Raging');
}
export function shieldedStrideActive(actor:Combatant):boolean{
 return owns(actor,rows.shieldStride)&&actor.shieldHeld===true&&actor.conditions.some(c=>c.name==='Shield Raised');
}
