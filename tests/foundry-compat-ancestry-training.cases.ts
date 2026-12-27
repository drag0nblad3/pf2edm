import assert from 'node:assert/strict';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {ancestryTrainingPlan,resolveAncestrySkillChoices} from '../src/lib/ancestryFeatEffects';
import type {SkillKey} from '../src/types/pf2e';
for(const [name,...skills] of [["Warren Navigator","survival"],["Fascinated by Society","society"],["Knowledge of the Realm Before","nature","stealth"],["Nagaji Lore","crafting","occultism"],["Folk Healer","medicine","occultism"],["Traveler's Counsel","diplomacy"],["Progenitor Lore","deception","occultism"],["Lizardfolk Lore","survival"]] as const){
 const root={...classifyImportedFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'};
 const keys:readonly SkillKey[]=skills;
 assert.ok(keys.every(k=>ancestryTrainingPlan([],[],[root]).locked.has(k)),name);
 assert.equal(ancestryTrainingPlan(keys,[],[root,root]).replacements,keys.length,name);
 assert.equal(ancestryTrainingPlan([],[],[{...root,publishedFeatSourceId:undefined,sourceLink:undefined}]).locked.size,0,name);
}

const learn={...classifyImportedFeat('Learn by Watching','Ancestry',1),slot:'Ancestry Feat 1'};
const source='feats:Z3zahFC7SzzkX6Cs';
const project=(choice?:SkillKey)=>resolveAncestrySkillChoices('Awakened Animal','Other',new Set<SkillKey>(),[learn],{ancestrySkillChoices:choice?{[source]:choice}:{}});
assert.equal(project().complete,false);
for(const skill of ['crafting','medicine','performance'] as const){
 const plan=project(skill);
 assert.equal(plan.complete,true);
 assert.deepEqual([...plan.locked],[skill]);
}
assert.equal(project('stealth').complete,false);
assert.equal(project('stealth').locked.size,0);
assert.equal(resolveAncestrySkillChoices('Human','Other',new Set<SkillKey>(),[learn],{ancestrySkillChoices:{[source]:'medicine'}}).locked.size,0);

// Fixed primary training with explicit duplicate replacement, shared by builder and advancement.
for(const [name,ancestry,heritage,source,primary] of [
 ['Vandal','Goblin','Other','feats:7ZwXUlnqjj9zEYbO','thievery'],
 ['Transposable Compliance','Fleshwarp','Other','feats:PdIN91xKsZ4z7p17','medicine'],
 ["Shoki's Argument",'Human','Duskwalker','feats:B4e8V5nExlScjojY','diplomacy'],
] as const){
 const root={...classifyImportedFeat(name,'Ancestry',5),slot:'Ancestry Feat 5'};
 assert.equal(root.publishedFeatSourceId,source);
 const selection=(base:SkillKey[],choice:SkillKey,feat=root)=>resolveAncestrySkillChoices(ancestry,heritage,new Set(base),[feat],{ancestrySkillChoices:{[source]:choice}});
 assert.equal(selection([],primary).complete,true,name);
 assert.deepEqual([...selection([],primary).locked],[primary],name);
 assert.equal(selection([],'stealth').complete,false,name);
 assert.equal(selection([primary],'stealth').complete,true,name);
 assert.deepEqual([...selection([primary],'stealth').locked],[primary,'stealth'],name);
 assert.equal(selection([primary],primary).complete,false,name);
 assert.equal(selection([],primary,{...root,level:1}).chosen.length,0,name);
}

// Published literal/path-form skill choices and acquisition-time rank predicates.
import {ancestrySkillGrantOptions,chosenAncestrySkillGrants} from '../src/lib/ancestryAcquisition';
const sourceOptions=(name:string,trained:readonly SkillKey[]=[])=>{
 const row=chosenAncestrySkillGrants.find(r=>r.feat===name)!;
 return ancestrySkillGrantOptions(row,skill=>trained.includes(skill));
};
assert.deepEqual(sourceOptions('Learn by Watching'),['crafting','medicine','performance']);
assert.deepEqual(sourceOptions('Elemental Lore'),['arcana','nature']);
assert.deepEqual(sourceOptions('Gildedsoul',['diplomacy']),['society']);
assert.deepEqual(sourceOptions('Nephilim Lore',['intimidation']),['diplomacy']);
assert.deepEqual(sourceOptions('Molten Wit',['deception']),['diplomacy']);
assert.ok(sourceOptions('Molten Wit',['deception','diplomacy']).includes('stealth'));
assert.ok(!sourceOptions('Wisdom from Another Life',['stealth']).includes('stealth'));
const molten=chosenAncestrySkillGrants.find(row=>row.feat==='Molten Wit')!;
assert.deepEqual(ancestrySkillGrantOptions({...molten,sourceId:'feats:forged'},()=>true),[],'unknown source is not a valid empty choice eligible for fallback');
