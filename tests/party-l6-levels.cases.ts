import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classAdvancementPools} from '../src/lib/rules/spellcasting/advancementPools';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {CharacterSheet} from '../src/types/pf2e';
import {climb} from './support/levelClimb';

// An investigator, a swashbuckler, a guardian and a sorcerer, from creation at level 1 to level 6 with an archetype feat in every slot that has one.
const sleuth={name:'Vesper',ancestryName:'Human',heritageName:'Versatile Human',ancestryFreeBoosts:['int','dex'],freeBoostsLvl1:['int','dex','con','wis']};
const way='Gunslinger Dedication|Way: Way of the Pistolero · Skills: athletics';
const investigator=climb('Investigator',sleuth,{2:['Exploit Blunder',way],4:['Strategic Assessment','Basic Shooting|Cover Fire'],6:['Connect the Dots',"Slinger's Readiness"]},6,1).pc;
const duelist={name:'Sabin',ancestryName:'Catfolk',heritageName:'Clawed Catfolk'};
const swashbuckler=climb('Swashbuckler',duelist,{2:['After You','Clawdancer Dedication'],4:['Impaling Finisher','Dashing Pounce'],6:['Precise Finisher','Hindquarter Kick']},6,1).pc;
const guardian=climb('Guardian',{name:'Oren',ancestryName:'Centaur'},{2:['Phalanx Formation','Bastion Dedication'],4:['Area Armor','Disarming Block'],5:['Accommodating Mount'],6:['Stomp Ground','Nimble Shield Hand']},6,1).pc;
// Blessed One has no third feat this early and locks other dedications, so the level 6 archetype slot stays open.
const sorcerer=climb('Sorcerer',{name:'Pell',ancestryName:'Halfling',heritageName:'Gutsy Halfling',subclassName:'Draconic (Primal)',selectedCantrips:['Electric Arc','Ignition','Frostbite','Gouging Claw'],selectedRank1Spells:['Grease','Breathe Fire']},
 {2:['Reach Spell','Blessed One Dedication'],4:['Primal Evolution','Blessed Sacrifice'],6:['Advanced Bloodline']},6,1).pc;
assert.deepEqual([investigator,swashbuckler,guardian,sorcerer].map(pc=>[pc.level,classAdvancementPools(pc).length]),[[6,0],[6,0],[6,0],[6,1]]);
const focus=buildCastOptions(sorcerer).filter(x=>x.kind==='focus').map(x=>x.spell.name).sort();
assert.deepEqual([focus,sorcerer.focusPointsMax],[['Dragon Breath','Flurry of Claws','Lay on Hands',"Protector's Sacrifice"],3]);
for(const [pc,o] of [[investigator,sleuth],[swashbuckler,duelist],[guardian,{name:'Oren',ancestryName:'Centaur'}]] as const){
 const made=buildCharacterSheetFromDraft({...createRecommendedDraft(pc.className,6),...o} as Parameters<typeof buildCharacterSheetFromDraft>[0]),five=(x:CharacterSheet)=>[x.ac,x.classDC,x.perception,x.saves,x.weapons.slice(0,1).map(w=>[w.name,w.attackBonus])];
 assert.deepEqual(five(pc),five(made),pc.className+' levelled and built at 6 agree');
}
