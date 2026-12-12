import {applyArchetypeFamiliarAcquisition} from '../src/lib/archetypeAdvancement';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
import {createFamiliar,createAnimalCompanion} from '../src/lib/pf2eCompanions';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {authoredSkillModifiers} from '../src/lib/rules/exploration/authoredSkillActions';
import assert from 'node:assert/strict';
import type {CharacterBuilderDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import type {Combatant} from '../src/types/pf2e';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {resolveExplorationCheck} from '../src/lib/campaignExploration';
import {groundSenseReaches} from '../src/lib/rules/integration/impreciseGroundSense';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import {explorationTemporaryLores} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {bestCombatSkillStatistic} from '../src/lib/rules/combat/skillActionContributions';
import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {getRecallSkillOptions} from '../src/lib/rules/combat/recallKnowledge';
import {characterAncestryResistances} from '../src/lib/ancestryHeritageRules';
import {horizontalLeapDistance} from '../src/lib/rules/combat/jumping';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import {attemptHazardSearch} from '../src/lib/campaigns/hazardSearch';
import {createCampaignState} from '../src/data/campaigns/factory';
import type {ExplorationScene} from '../src/types/pf2e';

type Build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>,boostsFor?:string[])=>ReturnType<typeof buildCharacterSheetFromDraft>;
export function runExpandedDedicationCases(build:Build){
 const weapon=(sheet:ReturnType<Build>,id:string)=>sheet.weapons.find(w=>w.id===`wpn-b-${id}`)!;
{
 const dancer=build('Fighter',4,{trainedSkills:['performance'],freeArchetypeFeats:['Fan Dancer Dedication','Petal Step'],selectedFeats:['Solo Dancer']});
 assert.equal(dancer.skills.performance.profRank,4);
 const actor={...dancer,side:'pc',firstRoundActive:true,conditions:[],x:0,y:0,skills:{performance:10}} as unknown as Combatant;
 const foe={...actor,side:'enemy' as const,id:'foe',currentHp:25,feats:[],x:1,firstTurnStarted:false};
 assert.equal(groundSenseReaches(foe,actor,new Map(),30),false);
 assert.equal(groundSenseReaches(foe,{...actor,feats:[]},new Map(),30),true);
 assert.equal(isOffGuardAgainst(foe,actor,[actor,foe]).offGuard,true);
 assert.equal(isOffGuardAgainst(foe,actor,[foe,actor]).offGuard,false);
 const twirl=build('Fighter',4,{trainedSkills:['performance'],freeArchetypeFeats:['Fan Dancer Dedication'],selectedFeats:['Twirl Through']});
 assert.equal(bestCombatSkillStatistic({...actor,feats:twirl.feats},'tumble-through','acrobatics',s=>s==='performance'?10:4).skill,'performance');
 const student=build('Fighter',4,{trainedSkills:['society'],freeArchetypeFeats:['Loremaster Dedication','Quick Study']});
 const reader=build('Fighter',4,{trainedSkills:['society'],freeArchetypeFeats:['Loremaster Dedication'],selectedFeats:['Orthographic Mastery']});
 const text={id:'text',label:'Text',description:'Text',skill:'arcana',checkAction:'decipher-writing',dc:16,outcomes:{success:'Read',failure:'Unread'}} as const;
 assert.equal(resolveExplorationCheck(text,[reader],'auto')?.label,'Loremaster Lore');
 assert.notEqual(resolveExplorationCheck(text,[student],'auto')?.label,'Loremaster Lore');
 const daily={quickStudyLore:'Sailing'};
 assert.ok(explorationTemporaryLores({...student,daily}).some(l=>l.name==='Sailing Lore'&&l.profRank===2));
 assert.equal(refreshDailyResources(student,daily).quickStudyLore,undefined);
}

{
 const pair=(name:string,follow:string,options:Partial<CharacterBuilderDraft>={})=>build('Fighter',4,{
   trainedSkills:['religion','nature','athletics','diplomacy'],freeArchetypeFeats:[name+' Dedication',follow],...options});
 const agent=pair('Pathfinder Agent','Careful Explorer',{dedicationChoices:{'Pathfinder Agent Dedication':{skills:['religion']}}});
 assert.equal(agent.skills.religion.profRank,4);
 assert.equal(agent.skills.occultism.profRank,0);
 assert.equal(explorationSkillModifier(agent,'occultism'),agent.attributes.int+4);
 const pit=createCampaignState().sessions.flatMap(s=>Object.values(s.nodes)).find((n):n is ExplorationScene=>n.type==='exploration'&&!!n.hazardPlacements?.some(h=>h.sourceId==='hazards:OekigjNLNp9XENjx'))!;
 const scout={...agent,explorationActivity:'Scout' as const};
 const attempt=(pc:typeof scout)=>attemptHazardSearch(pit,{states:{},flags:[]},[pc],{},pc.id,()=>20);
 assert.equal(attempt(scout)?.minutes,0);
 assert.equal(attempt({...scout,feats:scout.feats.filter(f=>f.name!=='Pathfinder Agent Dedication')}),undefined);
 const mage=pair('Rivethun Involutionist','Basic Rivethun Spellcasting');
 assert.equal(mage.spellcasters[0].slotsMax[1],1);
 assert.equal(mage.spellcasters[0].ability,'wis');
 assert.equal(mage.spellcasters[0].spells.length,2);
 const spirit=lookupCompendiumFeat('Spirit Companion')!;
 const involutionist={...mage,companions:[],feats:mage.feats.filter(f=>f.name!=='Basic Rivethun Spellcasting')};
 const spiritSlot=advancementFeatSlots(involutionist.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
 const spiritPick={slotIndex:spiritSlot,sourceId:spirit.sourceId!};
 const spiritCandidate=advancementFeatCandidates(involutionist,spiritSlot,[spirit],true)[0];
 assert.equal(spiritCandidate?.status,'choice-required');
 assert.ok(spiritCandidate?.parameterChoices?.options.includes('Bear'));
 const chosen=acquireAdvancementFeat(involutionist,{...spiritPick,extra:'Bear'},true);
 assert.ok(chosen.ok,JSON.stringify(chosen));
 assert.equal(chosen.character.companions?.[0].subtype,'Bear');
 assert.equal(chosen.character.companions?.[0].kind,'animal_companion');
 assert.equal(acquireAdvancementFeat(involutionist,{...spiritPick,extra:'Unknown animal'},true).ok,false);
 assert.equal(acquireAdvancementFeat(involutionist,spiritPick,true).ok,false);
 const oldAnimal=createAnimalCompanion('Wolf',4,{name:'Current companion',isMature:true});
 const oldOwner={...involutionist,companions:[oldAnimal]};
 const preserved=acquireAdvancementFeat(oldOwner,{...spiritPick,extra:'Existing animal companion'},true);
 assert.ok(preserved.ok,JSON.stringify(preserved));
 assert.deepEqual(preserved.character.companions,[oldAnimal]);
 assert.equal(acquireAdvancementFeat(oldOwner,{...spiritPick,extra:'Bear'},true).ok,false);
 assert.equal(advancementFeatCandidates({...involutionist,feats:[]},spiritSlot,[spirit],true).length,0);

 const attendant=pair('Magaambyan Attendant','Mask Familiar',{dedicationChoices:{'Magaambyan Attendant Dedication':{tradition:'primal'}}});
 assert.equal(attendant.spellcasters[0].ability,'wis');
 assert.equal(attendant.companions?.[0].kind,'familiar');
 // Staged level-four acquisition reuses the native familiar and preserves existing profiles.
 const mask=lookupCompendiumFeat('Mask Familiar')!;
 const maskBefore={...attendant,companions:[],feats:attendant.feats.filter(f=>f.name!==mask.n)};
 const acquiredMask=applyArchetypeFamiliarAcquisition(maskBefore,{...maskBefore,feats:attendant.feats},mask);
 assert.equal(acquiredMask?.companions?.[0].kind,'familiar');
 const orphan={...attendant,feats:attendant.feats.filter(f=>f.name!=='Magaambyan Attendant Dedication')};
 assert.equal(applyArchetypeFamiliarAcquisition({...maskBefore,feats:orphan.feats.filter(f=>f.name!==mask.n)},orphan,mask),undefined);
 const emissary=lookupCompendiumFeat('Emissary Familiar')!;
 const root={...classifyImportedFeat('Rivethun Emissary Dedication','Archetype',2),slot:'Free Archetype 2'};
 const follow={...classifyImportedFeat(emissary.n,'Archetype',4),slot:'Free Archetype 4'};
 const base={...maskBefore,feats:[root]};
 const after={...base,feats:[root,follow]};
 assert.equal(applyArchetypeFamiliarAcquisition(base,after,emissary)?.companions?.[0].kind,'familiar');
 const pet=createFamiliar(4,base.ac,'Existing familiar');
 const existing={...base,companions:[pet]};
 const enhanced=applyArchetypeFamiliarAcquisition(existing,{...after,companions:[pet]},emissary);
 assert.equal(enhanced?.companions?.[0],pet);
 assert.equal(enhanced?.feats.filter(f=>f.name==='Enhanced Familiar').length,1);
 const dragon=pair('Dragon Disciple','Scales of the Dragon',{armorId:'unarmored',dedicationChoices:{'Dragon Disciple Dedication':{option:'Red'}}});
 assert.ok(characterAncestryResistances(dragon).some(r=>r.type==='fire'&&r.value===5));
 assert.equal(dragon.ac,18+Math.min(3,dragon.attributes.dex));
 const combatant=(pc:ReturnType<typeof build>)=>({...pc,side:'pc',conditions:[],playerAttributes:pc.attributes,
   skills:Object.fromEntries(Object.entries(pc.skills).map(([key,row])=>[key,row.modifier]))} as unknown as Combatant);
 const defender=combatant(dragon);
 const baseline=resolveEffectSave(defender,'will',[],[],['sleep']).total;
 assert.equal(resolveEffectSave(defender,'will',['sleep','paralysis']).total,baseline+1);
 assert.equal(resolveEffectSave(defender,'will',[],[],[],undefined,undefined,undefined,{inflictedConditions:['Paralyzed']}).total,baseline+1);
 const oath=combatant(pair('Spirit Warrior','Tricksterbane Oath'));
 const foe={id:'foe',traits:['shapechanger'],recallKnowledgeSkills:['nature']} as Combatant;
 const recall=(actor:Combatant)=>getRecallSkillOptions(actor,foe).find(o=>o.label==='Nature')!.modifier;
 assert.equal(recall(oath),recall({...oath,feats:[]})+2);
 const scholar=combatant(pair('Loremaster','Quick Study',{trainedSkills:['society']}));
 const dailySubject={...scholar,daily:{quickStudyLore:'Shapechanger'}};
 const temporary=getRecallSkillOptions(dailySubject,foe).find(o=>o.label==='Shapechanger Lore');
 assert.equal(temporary?.modifier,scholar.playerAttributes!.int+6);
 assert.equal(temporary?.dcAdjustment,-2);
 assert.ok(!getRecallSkillOptions(scholar,foe).some(o=>o.label==='Shapechanger Lore'));
 const winged=pair('Winged Warrior','Battering Wings');
 assert.ok(winged.weapons.some(w=>w.name==='Wing'&&w.damageDie===4));
 assert.equal(horizontalLeapDistance({...winged,side:'pc',conditions:[],speedFt:15} as unknown as Combatant),15);
 const warrior=pair('Spirit Warrior','Sacred Wilds Oath');
 const scene={outcomes:{success:'Welcomed'},id:'court',label:'Court',description:'',checkAction:'make-impression' as const,targetTraits:['Fey']};
 assert.equal(authoredSkillModifiers(scene,warrior,'diplomacy')[0]?.value,2);
 assert.deepEqual(authoredSkillModifiers({...scene,targetTraits:['animal']},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers({...scene,checkAction:'request'},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers(scene,winged,'diplomacy'),[]);
 assert.ok(weapon(warrior,'fist').traits.includes('Parry'));
 assert.equal(weapon(warrior,'fist').damageDie,6);
 const blessed=pair('Blessed One','Blessed Sacrifice');
 assert.equal(blessed.focusPointsMax,2);
 assert.equal(blessed.spellcasters.find(sc=>sc.castingSource==='focus')?.archetypeDedicationSourceId,'feats:eBdajOzs8kiJDic2');
}


}
