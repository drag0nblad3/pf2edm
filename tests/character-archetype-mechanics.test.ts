import {buildCharacterSheetFromDraft,createRecommendedDraft,type CharacterBuilderDraft} from '../src/lib/pf2eBuilderData';
import {runArchetypeWeaponLoreCases} from './archetype-weapon-lore.cases';
import {runArchetypeAdvancementActions} from './archetype-advancement-actions.cases';
import {runMedicAcquisitionCases} from './medic-acquisition.cases';
import {runArchetypeLevelFourExistingCases} from './archetype-level4-existing.cases';

const build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>)=>buildCharacterSheetFromDraft({
 ...createRecommendedDraft(cls,level),selectedFeats:[],freeArchetypeFeats:[],...patch,
});
runArchetypeWeaponLoreCases(build);
runArchetypeAdvancementActions(build('Fighter',2,{}),build('Wizard',2,{}));
runMedicAcquisitionCases(build('Fighter',2,{trainedSkills:['medicine']}));
runArchetypeLevelFourExistingCases(build);
console.log('Native archetype acquisition, Lore and weapon behavior passed');
