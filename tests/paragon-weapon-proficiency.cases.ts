import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {acquireAdvancementFeat,advancementFeatCandidates,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {advancementParameterNext,advancementParameterOptions} from '../src/lib/advancementFeatParameters';
import {nativeAncestryWeaponRank} from '../src/lib/ancestryFeatEffects';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';

const made=(className:string,level:number,over:object={})=>buildCharacterSheetFromDraft({...createRecommendedDraft(className,level),name:'Tester',ancestryName:'Human',selectedFeats:[],...over} as never);
const PARAGON=lookupCompendiumFeat('Ancestral Paragon')!,WEAPON=lookupCompendiumFeat('Weapon Proficiency')!;
const general=(pc:CharacterSheet)=>advancementFeatSlots(pc.className,pc.level)!.findIndex(s=>s.kind==='general');
const take=(pc:CharacterSheet,feat:typeof PARAGON,extra?:string)=>acquireAdvancementFeat(pc,{slotIndex:general(pc),sourceId:feat.sourceId!,...(extra?{extra}:{})});
const learned=(pc:CharacterSheet,extra:string)=>{const r=take(pc,PARAGON,extra);assert.ok(r.ok,extra+': '+(r.ok?'':r.reason));return r.character;};

// Ancestral Paragon at level-up: any 1st-level ancestry feat an ancestry slot would take, with its own choices and effects.
{
 const human=made('Fighter',3),offered=advancementParameterNext(human,PARAGON,[])!;
 assert.deepEqual(offered,['Cooperative Nature','General Training','Haughty Obstinacy','Natural Ambition','Natural Skill','Unconventional Weaponry']);
 const tough=learned(human,'General Training | Toughness');
 assert.deepEqual(tough.feats.filter(f=>['Ancestral Paragon','General Training','Toughness'].includes(f.name)).map(f=>f.category),['General','Ancestry','General']);
 assert.equal(tough.maxHp,human.maxHp+3);
 const skilled=learned(human,'Natural Skill | '+advancementParameterNext(human,PARAGON,['Natural Skill'])![0]+' | '+advancementParameterNext(human,PARAGON,['Natural Skill',advancementParameterNext(human,PARAGON,['Natural Skill'])![0]])![0]);
 const trained=(pc:CharacterSheet)=>Object.values(pc.skills).filter(s=>s.profRank>0).length;
 assert.equal(trained(skilled),trained(human)+2);
 const elf=made('Wizard',3,{ancestryName:'Elf',heritageName:'Woodland Elf'}),fast=learned(elf,'Nimble Elf');
 assert.equal(fast.speedFt,elf.speedFt+5);
 assert.ok(!advancementParameterNext(elf,PARAGON,[])!.includes('Goblin Song')&&!advancementParameterNext(fast,PARAGON,[])!.length);
 const halfling=(heritageName:string)=>advancementParameterNext(made('Rogue',3,{ancestryName:'Halfling',heritageName}),PARAGON,[])!.includes('Halfling Luck');
 assert.deepEqual([halfling('Hillock Halfling'),halfling('Jinxed Halfling')],[true,false]);
}
// Weapon Proficiency: every martial weapon first, then one advanced weapon at a time.
const falcata={name:'Falcata',category:'advanced',group:'sword',traits:['fatal d12']} as const,gada={name:'Gada',category:'advanced',group:'club',traits:[]} as const;
const rank=(pc:CharacterSheet,w:typeof falcata|typeof gada,level=pc.level)=>nativeAncestryWeaponRank(pc.className,level,w,pc.feats,pc.fighterWeaponGroup,pc.subclass);
{
 const wizard=made('Wizard',3),first=take(wizard,WEAPON);
 assert.ok(first.ok&&!first.record.extra,'the first one asks nothing');
 const later={...first.character,level:7} as CharacterSheet;
 assert.ok(advancementParameterOptions(later,WEAPON)!.options.includes('Falcata'));
 const rogue=made('Rogue',3),taught=take(rogue,WEAPON,'Falcata');
 assert.ok(taught.ok,taught.ok?'':taught.reason);
 assert.deepEqual([rank(rogue,falcata),rank(taught.character,falcata),rank(taught.character,gada),rank(taught.character,falcata,11)],[0,2,0,4]);
 assert.ok(!advancementParameterOptions(taught.character,WEAPON)!.options.includes('Falcata'));
 assert.equal(take(rogue,WEAPON).ok,false,'a martial character must name a weapon');
 assert.equal(nativeAncestryWeaponRank('Rogue',3,{...falcata,name:'+1 Striking Falcata'},taught.character.feats),2);
 // Fighters already train with every advanced weapon.
 const fighter=made('Fighter',3);
 assert.ok(!advancementFeatCandidates(fighter,general(fighter)).some(c=>c.feat.n==='Weapon Proficiency'));
}
// At creation, with the weapon in the feat's name.
{
 const build=(className:string,selectedFeats:string[])=>made(className,7,{selectedFeats});
 const both=build('Wizard',['Weapon Proficiency','Weapon Proficiency (Falcata)','Weapon Proficiency (Falcata)']);
 assert.deepEqual(both.feats.filter(f=>f.name==='Weapon Proficiency').map(f=>f.extra),[undefined,'Falcata']);
 assert.deepEqual([rank(both,falcata),rank(both,gada)],[2,0]);
 assert.equal(rank(build('Wizard',['Weapon Proficiency (Falcata)']),falcata),0,'martial weapons come first');
 assert.equal(rank(build('Rogue',['Weapon Proficiency (Falcata)']),falcata),2);
}
console.log('Ancestral Paragon and Weapon Proficiency: choices at creation and level-up passed.');

// Magical Shorthand asks nothing when it is learned: the spell is named later, in downtime.
{
 const wizard=made('Wizard',4),expert={...wizard,skills:{...wizard.skills,arcana:{...wizard.skills.arcana,profRank:4 as const}}},slotIndex=advancementFeatSlots('Wizard',4)!.findIndex(s=>s.kind==='skill');
 const r=acquireAdvancementFeat(expert,{slotIndex,sourceId:lookupCompendiumFeat('Magical Shorthand')!.sourceId!});
 assert.ok(r.ok&&r.character.feats.some(f=>f.name==='Magical Shorthand'));
}
