import type {ImportedFeat,SpellcasterProfile} from '../../../types/pf2e';
import type {CompendiumSpell} from '../../pf2eRulesCompendium';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {isDniSpell} from '../../compendium/contentDni';

// Legacy Dragon Arcana's explicit list, using the pinned remaster spell
// identities where available (Sure Strike replaces True Strike).
const grants:Readonly<Record<string,number>>={
 'spells:TVKNbcgTee19PXZR':0,'spells:Gb7SeieEvd0pL2Eh':1,
 'spells:Fr58LDSrbndgld9n':2,'spells:o6YCGx4lycsYpww4':3,
 'spells:tgIhRUFtgDSELpJE':4,'spells:forsqeofEszBNtLq':5,
 'spells:5c692cCcTDXjSEzk':6,'spells:O6VQC1Bs4aSYDa6R':7,
 'spells:iL6TujgTCtRRa0Y0':8,'spells:fkDeKktdmbeplYRY':9,
};
export function dragonArcanaSlotCaster(pool:SpellcasterProfile){
 return (pool.castingType==='prepared'||pool.castingType==='spontaneous')&&
  ['arcane','divine','occult','primal'].includes(pool.tradition)&&
  Object.entries(pool.slotsMax).some(([rank,count])=>Number.isSafeInteger(Number(rank))&&Number(rank)>=1&&Number.isSafeInteger(count)&&count>0);
}
export function dragonArcanaAccess(pc:{level:number;feats?:readonly ImportedFeat[]},pool:SpellcasterProfile,spell:Pick<CompendiumSpell,'sourceId'|'n'|'r'|'t'|'fo'>){
 return !!ownedArchetypeGrant({...pc,side:'pc'},'dragonArcana')&&dragonArcanaSlotCaster(pool)&&
  !!spell.sourceId&&Object.prototype.hasOwnProperty.call(grants,spell.sourceId)&&grants[spell.sourceId]===spell.r&&
  !spell.fo&&!spell.t.includes('ritual')&&!isDniSpell(spell.n,spell.sourceId);
}
