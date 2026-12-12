import type {Combatant,GridTile,DegreeOfSuccess} from '../../../types/pf2e';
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
 athleteRage:{id:'feats:sEWYOllJ6rYoXK4K',name:'Raging Athlete',classes:['barbarian'],level:4},
 athletePanache:{id:'feats:tmGsnUkPv8SIhBgn',name:'Flamboyant Athlete',classes:['swashbuckler'],level:4},
 wellVersed:{id:'feats:iX5HEqRImhKzfPR2',name:'Well-Versed',classes:['bard'],level:1},
 fireResistance:{id:'feats:qbH9ns3HMYBxIvEQ',name:'Fire Resistance',classes:['druid'],level:4},
 poisonResistance:{id:'feats:0lieFKdwgNVXep7u',name:'Poison Resistance',classes:['alchemist','druid'],level:2},
 shieldEyes:{id:'feats:3SiZ4hrNi8aWjP8J',name:'Shield Your Eyes',classes:['guardian'],level:2},
 divineHealth:{id:'feats:GNMy7NYfF3AQwHpN',name:'Divine Health',classes:['champion'],level:2},
 reliableSquire:{id:'feats:cT18roxM5P5MWDRT',name:'Reliable Squire',classes:['bard','champion'],level:2},
 shieldStride:{id:'feats:tHqlcgcxHXzqLHPZ',name:'Shielded Stride',classes:['fighter'],level:4},
} satisfies Record<string,Grant>;
const norm=(s:string)=>s.trim().toLowerCase();
/** Existing character ownership is sufficient in ordinary play; do not
 * reject legacy sheets solely because their source stamp is missing. */
function owns(actor:Combatant,g:Grant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&actor.level>=g.level&&g.classes.includes(norm(actor.className??''))&&!isDniFeat(g.name,g.id)&&
 !!actor.feats?.some(f=>norm(f.name)===norm(g.name)&&f.level>=g.level&&f.level<=actor.level&&(f.category==='Class'||g.feature&&f.category==='Feature')&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.id)&&(!f.sourceLink||f.sourceLink.documentId===g.id));
}
export function classFeatSaveModifiers(actor:Combatant,traits?:readonly string[],originTraits?:readonly string[]):NumericModifier[]{
 const tags=new Set(traits?.map(norm)??[]),out:NumericModifier[]=[];
 if(owns(actor,rows.resilientMind)&&tags.has('mental'))out.push({source:'Resilient Mind',type:'circumstance',value:originTraits?.some(t=>norm(t)==='undead')?2:1});
 // Exact-source registry candidates and these legacy-sheet contributions use
 // the same typed stack, so an admitted source cannot add its bonus twice.
 if(owns(actor,rows.wellVersed)&&['auditory','illusion','linguistic','sonic','visual'].some(t=>tags.has(t)))out.push({source:'Well-Versed',type:'circumstance',value:1});
 if(owns(actor,rows.fireResistance)&&tags.has('fire'))out.push({source:'Fire Resistance',type:'circumstance',value:1});
 if(owns(actor,rows.poisonResistance)&&tags.has('poison'))out.push({source:'Poison Resistance',type:'status',value:1});
 if(divineHealthApplies(actor,tags))out.push({source:'Divine Health',type:'status',value:2});
 if(shieldEyesApplies(actor,tags))out.push({source:'Shield Your Eyes',type:'circumstance',value:2});
 return out;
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

// Conditional alternate speeds are derived from the live land Speed once,
// not persisted on the sheet or fed back through the speed modifier stack.
export function classFeatAthleteSpeedFraction(actor:Combatant):number|undefined{
 if((actor.skillRanks?.athletics??0)<4)return;
 if(owns(actor,rows.athleteRage)&&actor.conditions.some(c=>c.name==='Raging'))return 1;
 if(owns(actor,rows.athletePanache)&&actor.conditions.some(c=>c.name==='Panache'))return 0.5;
}

function divineHealthApplies(actor:Combatant,tags:ReadonlySet<string>):boolean{
 return owns(actor,rows.divineHealth)&&(tags.has('disease')||tags.has('poison'));
}
function shieldEyesApplies(actor:Combatant,tags:ReadonlySet<string>):boolean{
 const shield=actor.shield;
 return owns(actor,rows.shieldEyes)&&(tags.has('visual')||tags.has('light'))&&
  !!shield&&actor.shieldHeld!==false&&shield.currentHp>(shield.brokenThreshold??Math.floor(shield.maxHp/2))&&
  actor.conditions.some(c=>c.name==='Shield Raised');
}
/** Published prose governs Shield Your Eyes: critical failure becomes
 * failure, not the inconsistent success upgrade in the pinned rule element. */
export function classFeatSaveDegree(actor:Combatant,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 const tags=new Set(traits?.map(norm)??[]);
 if(divineHealthApplies(actor,tags)&&degree==='success')return 'criticalSuccess';
 if(shieldEyesApplies(actor,tags)&&degree==='criticalFailure')return 'failure';
 return degree;
}
export function classFeatPersistentRecoveryBonus(actor:Combatant|undefined,damageType:string):number{
 return actor&&norm(damageType)==='poison'&&owns(actor,rows.divineHealth)?2:0;
}
export function classFeatAidModifiers(actor:Combatant):NumericModifier[]{
 return owns(actor,rows.reliableSquire)?[{source:'Reliable Squire',type:'circumstance',value:2}]:[];
}
export function classFeatAidDegree(actor:Combatant,degree:DegreeOfSuccess):DegreeOfSuccess{
 return degree==='criticalFailure'&&owns(actor,rows.reliableSquire)?'failure':degree;
}
