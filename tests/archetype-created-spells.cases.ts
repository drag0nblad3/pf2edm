import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {buildCastOptions} from '../src/lib/spellcasting';
import {archetypeCasterEntitlement,archetypeSpellChoices} from '../src/lib/rules/spellcasting/archetypeSlots';
import {createdArchetypeRepertoires,createdSpellOptions} from '../src/lib/rules/spellcasting/createdArchetypeSpells';
import type {DedicationChoices} from '../src/lib/archetypeDedications';
import {cast,creature,hero} from './support/castingBoard';

// A character made with a casting archetype starts with its ranked spells, not only with slots for them.
const draft=(name:string,level:number,choices:DedicationChoices={},feats=[name+' Dedication','Basic '+name+' Spellcasting'])=>({...createRecommendedDraft('Fighter',level),name:'Scholar',ancestryName:'Human',
 ancestryFreeBoosts:['int','cha'],backgroundFixedBoost:'wis',backgroundFreeBoost:'cha',freeBoostsLvl1:['int','wis','cha','str'],freeArchetypeFeats:feats,dedicationChoices:choices}) as never;
const made=(...a:Parameters<typeof draft>)=>buildCharacterSheetFromDraft(draft(...a));
const open=(pc:ReturnType<typeof made>)=>pc.spellcasters.flatMap(sc=>archetypeSpellChoices(sc,pc.feats,pc.level,Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.profRank]))));
for(const name of ['Bard','Sorcerer','Oracle','Psychic','Wizard','Witch','Necromancer'])for(const level of [4,6,8]){
 const pc=made(name,level),[own]=createdArchetypeRepertoires(pc);
 assert.deepEqual(open(pc),[],name+' '+level);
 assert.equal(own.ranks.length,level/2-1,name+' '+level);
 const each=own.caster.castingType==='spontaneous'?1:2;
 assert.ok(own.ranks.every(r=>r.spells.length===each&&r.spells.every(n=>createdSpellOptions(pc,own.caster,r.rank).includes(n))),name);
 assert.equal(own.signatures.length,archetypeCasterEntitlement(pc,own.caster)!.signatureLimit,name+' signature');
}
// Those who prepare from the whole list learn nothing, and a dedication alone opens no rank.
for(const name of ['Cleric','Druid','Animist'])assert.deepEqual(createdArchetypeRepertoires(made(name,8)),[],name);
assert.deepEqual(createdArchetypeRepertoires(made('Bard',8,{},['Bard Dedication'])),[]);
// The player's picks win; one that does not fit gives way to a suggestion.
{
 const pc=made('Bard',8,{'Bard Dedication':{spells:{1:['Fear'],2:['Fireball'],3:['Haste']},signatures:['Haste']}}),[own]=createdArchetypeRepertoires(pc);
 assert.deepEqual([own.ranks[0].spells,own.ranks[2].spells,own.signatures],[['Fear'],['Haste'],['Haste']]);
 assert.ok(own.ranks[1].spells.length===1&&own.ranks[1].spells[0]!=='Fireball');
 assert.ok(pc.creationRecord!.classChoices?.['Archetype Dedication Choices']?.toString().includes('Fear'));
 const usable=buildCastOptions(pc).filter(o=>o.usable).map(o=>o.spell.name);
 assert.ok(['Fear','Haste'].every(n=>usable.includes(n)),usable.join());
}
// A psychic's mind suggests its own spell, and the spell is cast from the new slot.
assert.deepEqual(createdArchetypeRepertoires(made('Psychic',4))[0].ranks,[{rank:1,spells:['Kinetic Ram']}]);
{
 const me=hero('Fighter',4,draft('Bard',4,{'Bard Dedication':{spells:{1:['Fear']}}}) as never),done=cast([me,creature({x:7})],'Fear',['foe'],{d20:5});
 assert.ok(done.at('foe').conditions.some(c=>c.name==='Frightened'));
 assert.equal(done.me.spellcasters!.find(s=>s.castingSource==='archetype')!.slotsUsed[1],1);
}
console.log('Casting archetypes start with their ranked spells.');
