import {buildCharacterSheetFromDraft,createRecommendedDraft,type CharacterBuilderDraft} from '../src/lib/pf2eBuilderData';
import {runArchetypeWeaponLoreCases} from './archetype-weapon-lore.cases';
import {runArchetypeAdvancementActions} from './archetype-advancement-actions.cases';

const build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>)=>buildCharacterSheetFromDraft({
 ...createRecommendedDraft(cls,level),selectedFeats:[],freeArchetypeFeats:[],...patch,
});
runArchetypeWeaponLoreCases(build);
runArchetypeAdvancementActions(build('Fighter',2,{}),build('Wizard',2,{}));
console.log('Native archetype acquisition, Lore and weapon behavior passed');
