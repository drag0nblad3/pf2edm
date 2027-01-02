import {createSessionRecoveryActions} from '../src/lib/campaigns/sessionRecovery';
import type {SessionNode} from '../src/types/pf2e';
import {planStandbyReselection,standbyReselection} from '../src/lib/rules/spellcasting/magusSpellcasting';
import {buildCastOptions} from '../src/lib/spellcasting';
import {eligibleSpellstrike} from '../src/lib/playerRules';
import {initializeCombatants} from '../src/lib/combatEngine';
import {rideable} from '../src/lib/rules/combat/mountedPair';
import {RAW_WATCHFORT_BREACH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFourEncounterPart02';
import {applyArchetypeWeaponAcquisition,applyArchetypeArmorAcquisition} from '../src/lib/archetypeAdvancement';
import {applyArchetypeFamiliarAcquisition} from '../src/lib/archetypeAdvancement';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
import {createFamiliar,createAnimalCompanion} from '../src/lib/pf2eCompanions';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {authoredSkillModifiers} from '../src/lib/rules/exploration/authoredSkillActions';
import assert from 'node:assert/strict';
import type {CharacterBuilderDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import type {Combatant} from '../src/types/pf2e';
import {settleSpiritBond,spiritBondInRange,reconcileSpiritBond,severSpiritBond,entreatSpiritSkills,entreatSpiritBonus} from '../src/lib/rules/integration/rivethunSpiritBond';
import {planCampaignSpiritBond,planCampaignSpiritSeverance,terrainSpiritId} from '../src/lib/campaigns/spiritBondActivity';
import {newRestClock} from '../src/lib/restTracking';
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
import {
  CLASS_ARCHETYPE_IDS,
  CLASS_ARCHETYPE_L4_IDS,
  classArchetypeChoiceOptions,
  acquireClassArchetypeChoice,
  applyClassArchetypeDirect,
  applyClassArchetypeL4Direct,
} from '../src/lib/archetypeClassArchetypes';
import { ownedDamageDefenses } from '../src/lib/rules/imports/ownedDamageDefenses';

type Build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>,boostsFor?:string[])=>ReturnType<typeof buildCharacterSheetFromDraft>;
export function runExpandedDedicationCases(build:Build){
 const weapon=(sheet:ReturnType<Build>,id:string)=>sheet.weapons.find(w=>w.id===`wpn-b-${id}`)!;
{
 const dancer=build('Fighter',4,{trainedSkills:['performance'],freeArchetypeFeats:['Fan Dancer Dedication','Petal Step'],selectedFeats:['Solo Dancer']});
 assert.equal(dancer.skills.performance.profRank,4);
 const actor={...dancer,side:'pc',firstRoundActive:true,conditions:[],x:0,y:0,skills:{performance:10},skillRanks:{performance:dancer.skills.performance.profRank}} as unknown as Combatant;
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
  // Two cantrips, and the rank 1 spell its slot is for.
  assert.deepEqual(mage.spellcasters[0].spells.map(s=>s.rank),[0,0,1]);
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

 // The second requested character path deliberately uses a representative
 // Small ancestry, with both Magus and Rivethun spellcasting pools.
 const small=build('Magus',8,{ancestryName:'Halfling',heritageName:'Gutsy Halfling',trainedSkills:['religion','nature'],
  freeArchetypeFeats:['Rivethun Involutionist Dedication','Basic Rivethun Spellcasting'],dedicationChoices:{'Rivethun Involutionist Dedication':{cantrips:['Divine Lance','Guidance']}}});
 assert.equal(small.size,'Small');
 const arcane=small.spellcasters.find(s=>s.tradition==='arcane')!;
 const divine=small.spellcasters.find(s=>s.tradition==='divine')!;
 assert.ok(arcane&&divine);
 assert.equal(arcane.ability,'int');assert.equal(divine.ability,'wis');
 assert.equal(divine.slotsMax[1],1);assert.equal(divine.slotsMax[2],1);assert.equal(divine.slotsMax[3],1);
 assert.notEqual(arcane.slotsMax,divine.slotsMax);
 const smallSlot=advancementFeatSlots(small.className,8,true)!.findIndex(s=>s.kind==='free-archetype');
 const spiritPick8=acquireAdvancementFeat(small,{slotIndex:smallSlot,sourceId:spirit.sourceId!,extra:'Bear'},true);
 assert.ok(spiritPick8.ok,JSON.stringify(spiritPick8));
 assert.equal(spiritPick8.character.companions?.[0].subtype,'Bear');
 assert.equal(spiritPick8.character.size,'Small');
 assert.deepEqual(spiritPick8.character.spellcasters,small.spellcasters);
 const live=initializeCombatants([spiritPick8.character],RAW_WATCHFORT_BREACH_ENCOUNTER,[]);
 const rider=live.find(c=>c.sourceCharacterId===small.id&&!c.companionKind)!;
 const bear=live.find(c=>c.masterCombatantId===rider.id&&c.companionKind==='animal_companion')!;
 assert.equal(rider.size,'Small');assert.equal(bear.size,'Medium');
 assert.equal(rideable(rider,bear),true);
 assert.equal(rideable({...rider,size:'Medium'},bear),false);
 const lance=buildCastOptions(rider).find(o=>o.spell.name==='Divine Lance'&&o.spell.tradition==='divine');
 assert.ok(lance,'Rivethun cantrip must be available in its own caster pool');
 assert.equal(eligibleSpellstrike(lance),true);
 // Standby Spell is a choice from the actual arcane book. A different
 // rank-four preparation pays the cost; the divine archetype is untouched.
 const standbyFeat=lookupCompendiumFeat('Standby Spell')!;
 const attackSpell=resolveSpellEntry('Hydraulic Push',1,'arcane',8);
 const other=resolveSpellEntry('Haste',3,'arcane',8);
 const withBook={...small,spellcasters:small.spellcasters.map(sc=>sc===arcane?{...sc,spells:[attackSpell,other],preparedSlots:{4:[{spellName:other.name,expended:false},{spellName:other.name,expended:false}]},slotsMax:{4:2},slotsUsed:{4:0}}:sc)};
 const classSlot=advancementFeatSlots('Magus',8,true)!.findIndex(s=>s.kind==='class');
 const standbyPick=acquireAdvancementFeat(withBook,{slotIndex:classSlot,sourceId:standbyFeat.sourceId!,extra:attackSpell.name},true);
 assert.ok(standbyPick.ok,JSON.stringify(standbyPick));
 const cast=buildCastOptions(standbyPick.character).find(o=>o.slotSpell===other.name&&o.spell.name===attackSpell.name)!;
 assert.ok(cast&&eligibleSpellstrike(cast));
 assert.equal(cast.defaultRank,4);
 const payment=planCastResources(standbyPick.character,{actorId:standbyPick.character.id,optionKey:cast.key,rank:4});
 assert.ok(payment.ok,JSON.stringify(payment));
 assert.equal(payment.resources.spellcasters?.find(s=>s.tradition==='arcane')?.slotsUsed[4],1);
 assert.deepEqual(payment.resources.spellcasters?.find(s=>s.tradition==='divine'),divine);
 assert.equal(buildCastOptions(withBook).some(o=>o.slotSpell===other.name),false);
 const nextSpell=resolveSpellEntry('Briny Bolt',1,'arcane',8);
 const studies={...standbyPick.character,spellcasters:standbyPick.character.spellcasters.map(sc=>sc.tradition==='arcane'?{...sc,spells:[...sc.spells,nextSpell]}:sc)};
 assert.ok(standbyReselection(studies)?.choices.includes(nextSpell.name));
 assert.equal(planStandbyReselection(studies,attackSpell.name,nextSpell.name,false),undefined);
 assert.equal(planStandbyReselection(studies,other.name,nextSpell.name,true),undefined);
 const changed=planStandbyReselection(studies,attackSpell.name,nextSpell.name,true)!;
 assert.ok(changed);
 const switched={...studies,feats:changed};
 assert.ok(buildCastOptions(switched).some(o=>o.slotSpell===other.name&&o.spell.name===nextSpell.name));
 assert.ok(!buildCastOptions(switched).some(o=>o.slotSpell===other.name&&o.spell.name===attackSpell.name));
 assert.deepEqual(switched.spellcasters,studies.spellcasters);
 const studyFixture=(maxShortRests:number)=>{
  let clock=newRestClock(),rests:Record<string,number>={},updated:typeof studies|undefined;
  const noop=()=>{};
  const actions=createSessionRecoveryActions({party:[studies],currentNode:{id:'study',type:'exploration',restAvailability:'short_only',maxShortRests} as SessionNode,restClock:clock,shortRestsAtNode:rests,partyHp:{[studies.id]:studies.maxHp},partyFocus:{},partyDaily:{},partyConditions:{},partyShieldHp:{},partyCasters:{},setRestClock:f=>{clock=typeof f==='function'?f(clock):f;},setPartyHp:noop,setPartyFocus:noop,setPartyDaily:noop,setPartyConditions:noop,setPartyShieldHp:noop,setPartyCasters:noop,setShortRestsAtNode:f=>{rests=typeof f==='function'?f(rests):f;},setBattleMedicineImmunity:noop,setRecoveryLog:noop,setConfirmDailyRest:noop,setDailyPrep:noop,onUpdateCharacter:p=>{updated=p;}});
  return {actions,read:()=>({clock,rests,updated})};
 };
 const tooShort=studyFixture(5);tooShort.actions.handleStandbyReselection(studies.id,attackSpell.name,nextSpell.name);
 assert.equal(tooShort.read().clock.totalMinutes,0);assert.equal(tooShort.read().updated,undefined);
 const study=studyFixture(6);study.actions.handleStandbyReselection(studies.id,attackSpell.name,nextSpell.name);
 assert.equal(study.read().clock.totalMinutes,60);assert.equal(study.read().rests.study,6);
 assert.deepEqual(study.read().updated?.feats,changed);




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
 const bondOwner=pair('Rivethun Emissary','Emissary Familiar');
 assert.equal(bondOwner.spellcasters.find(s=>s.archetypeDedicationSourceId==='feats:H8w717IWBRyg8ugO')?.ability,'wis');
 const start={day:1,nowSeconds:1000},end={day:1,nowSeconds:1600};
 const creature={kind:'creature' as const,targetId:'willing-ally',distanceFt:5,willing:true};
 assert.equal(settleSpiritBond(bondOwner,start,end,{...creature,willing:false},creature),undefined);
 assert.equal(settleSpiritBond(bondOwner,start,{...end,nowSeconds:1599},creature,creature),undefined);
 const bonded={...bondOwner,daily:settleSpiritBond(bondOwner,start,end,creature,creature)};
 assert.ok(spiritBondInRange(bonded,end,{...creature,distanceFt:5280}));
 assert.equal(spiritBondInRange(bonded,end),false);
 assert.equal(spiritBondInRange(bonded,end,{...creature,targetId:'other'}),false);
 assert.equal(reconcileSpiritBond(bonded,end,{...creature,distanceFt:5281})?.rivethunSpiritBond,undefined);
 assert.equal(severSpiritBond(bonded).rivethunSpiritBond,undefined);
 assert.equal(refreshDailyResources(bonded,bonded.daily).rivethunSpiritBond,undefined);
 const terrain={kind:'terrain' as const,targetId:'known-region',distanceFt:0,currentTerrain:true};
 assert.equal(settleSpiritBond(bonded,start,end,terrain,terrain)?.rivethunSpiritBond?.targetId,'known-region');
 assert.equal(settleSpiritBond({...bondOwner,feats:[]},start,end,creature,creature),undefined);
 assert.ok(entreatSpiritSkills().includes('religion'));
 assert.ok(!entreatSpiritSkills().includes('athletics'));
 assert.deepEqual([1,3,4,7,8,10].map(entreatSpiritBonus),[1,1,2,2,3,3]);
 const companion={...bondOwner,id:'willing-companion',name:'Willing companion',feats:[]};
 const bondPlanInput={party:[bondOwner,companion],ownerId:bondOwner.id,selection:{kind:'creature' as const,targetId:companion.id,adjacentAndWilling:true as const},sessionId:'session-one',scene:{id:'grove',type:'exploration' as const,location:'Grove'},availability:'safe',clock:newRestClock(),nowSeconds:1200};
 const bondPlan=planCampaignSpiritBond(bondPlanInput);
 assert.ok(bondPlan);
 assert.equal(bondPlan.clock.totalMinutes,10);
 assert.equal(bondPlanInput.clock.totalMinutes,0);
 assert.equal(bondPlan.daily.rivethunSpiritBond?.boundAtSeconds,1800);
 assert.equal(bondPlan.daily.rivethunSpiritBond?.targetId,companion.id);
 assert.equal(planCampaignSpiritBond({...bondPlanInput,availability:'none'}),undefined);
 assert.equal(planCampaignSpiritBond({...bondPlanInput,nowSeconds:undefined}),undefined);
 assert.equal(planCampaignSpiritBond({...bondPlanInput,scene:{...bondPlanInput.scene,type:'combat'}}),undefined);
 assert.equal(planCampaignSpiritBond({...bondPlanInput,party:[bondOwner,{...companion,currentHp:0}]}),undefined);
 const terrainPlan=planCampaignSpiritBond({...bondPlanInput,selection:{kind:'terrain',currentTerrain:true}});
 assert.equal(terrainPlan?.daily.rivethunSpiritBond?.targetId,terrainSpiritId('session-one','grove'));
 assert.equal(planCampaignSpiritSeverance({...bondOwner,daily:bondPlan.daily},'separated',bondPlan.clock,1800)?.rivethunSpiritBond,undefined);
 assert.equal(planCampaignSpiritSeverance({...bondOwner,daily:bondPlan.daily},'voluntary',bondPlan.clock,undefined)?.rivethunSpiritBond,undefined);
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
 // Staged acquisitions must match the direct construction profiles.
 const dragonBase=pair('Dragon Disciple','Draconic Scent (Dragon Disciple)',{armorId:'unarmored',dedicationChoices:{'Dragon Disciple Dedication':{option:'Red'}}});
 const scalesFeat=lookupCompendiumFeat('Scales of the Dragon')!;
 const scalesRow=classifyImportedFeat(scalesFeat.n,'Archetype',4);
 const stagedScales=applyArchetypeArmorAcquisition(dragonBase,{...dragonBase,feats:[...dragonBase.feats,scalesRow]},scalesFeat);
 assert.ok(stagedScales);
 assert.equal(stagedScales.ac,dragon.ac);
 assert.equal(stagedScales.armorPotency,dragonBase.armorPotency);
 assert.equal(applyArchetypeArmorAcquisition(dragonBase,{...dragonBase,feats:[scalesRow]},scalesFeat),undefined);
 const clawsFeat=lookupCompendiumFeat('Claws of the Dragon')!;
 const clawsRow=classifyImportedFeat(clawsFeat.n,'Archetype',4);
 const stagedClaws=applyArchetypeWeaponAcquisition(dragonBase,{...dragonBase,feats:[...dragonBase.feats,clawsRow]},clawsFeat);
 const directClaws=pair('Dragon Disciple','Claws of the Dragon',{armorId:'unarmored',dedicationChoices:{'Dragon Disciple Dedication':{option:'Red'}}});
 assert.ok(stagedClaws);
 assert.deepEqual(weapon(stagedClaws,'feats:uMjczqcXuteoP7lf'),weapon(directClaws,'feats:uMjczqcXuteoP7lf'));
 assert.equal(stagedClaws.weapons.length,dragonBase.weapons.length+1);
 assert.equal(applyArchetypeWeaponAcquisition(dragonBase,{...dragonBase,feats:[clawsRow]},clawsFeat),undefined);
 const winged=pair('Winged Warrior','Battering Wings');
 assert.ok(winged.weapons.some(w=>w.name==='Wing'&&w.damageDie===4));
 const wingFeat=lookupCompendiumFeat('Battering Wings')!;
 const wingRow=classifyImportedFeat(wingFeat.n,'Archetype',4);
 const wingBase={...winged,feats:winged.feats.filter(f=>f.publishedFeatSourceId!==wingFeat.sourceId),weapons:winged.weapons.filter(w=>w.id!=='wpn-b-'+wingFeat.sourceId)};
 const stagedWing=applyArchetypeWeaponAcquisition(wingBase,{...wingBase,feats:[...wingBase.feats,wingRow]},wingFeat);
 assert.ok(stagedWing);
 assert.deepEqual(weapon(stagedWing,'feats:cJNRNyZbwVofYiUS'),weapon(winged,'feats:cJNRNyZbwVofYiUS'));
 assert.equal(stagedWing.weapons.length,wingBase.weapons.length+1);
 assert.equal(applyArchetypeWeaponAcquisition(wingBase,{...wingBase,feats:[wingRow]},wingFeat),undefined);
 assert.equal(applyArchetypeWeaponAcquisition(wingBase,{...stagedWing},wingFeat),undefined);

 assert.equal(horizontalLeapDistance({...winged,side:'pc',conditions:[],speedFt:15} as unknown as Combatant),15);
 const warrior=pair('Spirit Warrior','Sacred Wilds Oath');
 const scene={outcomes:{success:'Welcomed'},id:'court',label:'Court',description:'',checkAction:'make-impression' as const,targetTraits:['Fey']};
 assert.equal(authoredSkillModifiers(scene,warrior,'diplomacy')[0]?.value,2);
 assert.equal(authoredSkillModifiers({...scene,checkAction:'make-impression-negotiation'},warrior,'diplomacy')[0]?.value,2);
 assert.deepEqual(authoredSkillModifiers({...scene,checkAction:'make-impression-negotiation',targetTraits:['humanoid']},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers({...scene,checkAction:'request-negotiation'},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers({...scene,targetTraits:['animal']},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers({...scene,checkAction:'request'},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers(scene,winged,'diplomacy'),[]);
 assert.ok(weapon(warrior,'fist').traits.includes('Parry'));
 assert.equal(weapon(warrior,'fist').damageDie,6);
 // Spellmaster applies to all authored Identify Magic contexts, not Recall Knowledge.
 const spellmasterFeat=classifyImportedFeat('Spellmaster Dedication','Archetype',6);
 const spellmaster={...agent,level:6,feats:[spellmasterFeat],skills:{...agent.skills,occultism:{...agent.skills.occultism,profRank:2 as const}}};
 const identify={...scene,skill:'occultism' as const,isSecret:true};
 for(const checkAction of ['identify-magic','identify-magic-item','identify-magic-oddity'] as const)
   assert.ok(authoredSkillModifiers({...identify,checkAction},spellmaster,'occultism').some(m=>m.source==='feats:vuApM8xHOZs4o6oS'&&m.value===2));
 assert.equal(authoredSkillModifiers({...identify,checkAction:'recall-knowledge-oddity'},spellmaster,'occultism').some(m=>m.source==='feats:vuApM8xHOZs4o6oS'),false);
 assert.equal(authoredSkillModifiers({...identify,checkAction:'identify-magic'}, {...spellmaster,level:5},'occultism').some(m=>m.source==='feats:vuApM8xHOZs4o6oS'),false);
 assert.equal(authoredSkillModifiers({...identify,checkAction:'identify-magic'}, {...spellmaster,skills:{...spellmaster.skills,occultism:{...spellmaster.skills.occultism,profRank:0 as const}}},'occultism').some(m=>m.source==='feats:vuApM8xHOZs4o6oS'),false);
 const blessed=pair('Blessed One','Blessed Sacrifice');
 assert.equal(blessed.focusPointsMax,2);
 assert.equal(blessed.spellcasters.find(sc=>sc.castingSource==='focus')?.archetypeDedicationSourceId,'feats:eBdajOzs8kiJDic2');

 // Level-2 class-archetype dedications: Battle Harbinger, Bloodrager, Elementalist,
 // Flexible Spellcaster, Spellshot, Vindicator, Cathartic Mage, War Mage.
 const applyChoice = (pc: ReturnType<Build>, featName: string, extra: string) => {
   const feat = lookupCompendiumFeat(featName)!;
   assert.ok(feat?.sourceId, featName);
   assert.ok(classArchetypeChoiceOptions(pc, feat).includes(extra), `${featName}: missing option ${extra}`);
   const rec = { ...classifyImportedFeat(feat.n, 'Archetype', pc.level, extra), publishedFeatSourceId: feat.sourceId, slot: 'Free Archetype 2' };
   const next = acquireClassArchetypeChoice({ ...pc, feats: [...pc.feats, rec] }, feat, rec);
   assert.ok(next, featName);
   return next;
 };
 const applyDirect = (pc: ReturnType<Build>, featName: string) => {
   const feat = lookupCompendiumFeat(featName)!;
   assert.ok(feat?.sourceId, featName);
   const rec = { ...classifyImportedFeat(feat.n, 'Archetype', pc.level), publishedFeatSourceId: feat.sourceId, slot: 'Free Archetype 2' };
   const next = applyClassArchetypeDirect(pc, { ...pc, feats: [...pc.feats, rec] }, feat);
   assert.ok(next, featName);
   return next;
 };

 const ftr2 = build('Fighter', 2, { selectedFeats: [], freeArchetypeFeats: [], trainedSkills: [] });
 const ftr2Cha = { ...ftr2, attributes: { ...ftr2.attributes, cha: 2 } };
 const wiz2 = build('Wizard', 2, { selectedFeats: [], freeArchetypeFeats: [] });

 // 1. Battle Harbinger Dedication: trains Athletics/Acrobatics + grants Toughness (falls back if both trained)
 const bh = applyChoice(wiz2, 'Battle Harbinger Dedication', 'athletics');
 assert.equal(bh.skills.athletics.profRank, 2);
 assert.ok(bh.feats.some((f) => f.publishedFeatSourceId === 'feats:AmP0qu7c5dlBSath'));
 const bhFallback = classArchetypeChoiceOptions(ftr2, lookupCompendiumFeat('Battle Harbinger Dedication')!);
 assert.ok(bhFallback.length > 0 && bhFallback.every((s) => ftr2.skills[s as keyof typeof ftr2.skills]?.profRank === 0));

 // 2. Bloodrager Dedication: requires an attack cantrip, creates spontaneous Cha pool, grants Harvest Blood
 const brFeat = lookupCompendiumFeat('Bloodrager Dedication')!;
 const brOpts = classArchetypeChoiceOptions(ftr2, brFeat);
 assert.ok(!brOpts.includes('Arcane | Shield | Light'));
 const br = applyChoice(ftr2, 'Bloodrager Dedication', 'Arcane | Ignition | Shield');
 assert.ok(br.skills.arcana.profRank >= 2);
 const brPool = br.spellcasters.find((sc) => sc.archetypeDedicationSourceId === CLASS_ARCHETYPE_IDS.bloodrager);
 assert.equal(brPool?.castingType, 'spontaneous');
 assert.equal(brPool?.ability, 'cha');
 assert.equal(brPool?.spells.length, 2);
 assert.ok(br.feats.some((f) => f.name === 'Harvest Blood'));

 // 3. Elementalist Dedication: attunement projects fire resistance through ownedDamageDefenses
 const el = applyChoice(wiz2, 'Elementalist Dedication', 'fire');
 assert.ok(el.specials.includes('Elementalist Attunement: fire'));
 const elDef = ownedDamageDefenses({ ...el, side: 'pc' });
 assert.ok(elDef.resistances.some((r) => r.type === 'fire' && r.value === 1));
 const elDef6 = ownedDamageDefenses({ ...el, level: 6, side: 'pc' });
 assert.ok(elDef6.resistances.some((r) => r.type === 'fire' && r.value === 3));

 // 4. Flexible Spellcaster Dedication: 4 cantrips at L2, 5 at L4
 const fx2 = applyDirect(wiz2, 'Flexible Spellcaster Dedication');
 assert.ok(fx2.specials.includes('Flexible Spellcaster: 4 cantrips per day'));
 const fx4 = applyDirect({ ...wiz2, level: 4 }, 'Flexible Spellcaster Dedication');
 assert.ok(fx4.specials.includes('Flexible Spellcaster: 5 cantrips per day'));

 // 5. Spellshot Dedication: prepared Int arcane spellbook with 4 cantrips (2 prepared)
 const ss = applyChoice(ftr2, 'Spellshot Dedication', 'Electric Arc | Ignition | Shield | Detect Magic');
 assert.ok(ss.skills.arcana.profRank >= 2);
 const ssPool = ss.spellcasters.find((sc) => sc.archetypeDedicationSourceId === CLASS_ARCHETYPE_IDS.spellshot);
 assert.equal(ssPool?.castingType, 'prepared');
 assert.equal(ssPool?.ability, 'int');
 assert.equal(ssPool?.spells.length, 4);
 assert.equal(ssPool?.preparedCantrips?.length, 2);

 // 6. Vindicator Dedication: records Religion social substitution
 const vn = applyDirect(ftr2, 'Vindicator Dedication');
 assert.ok(vn.specials.some((s) => s.startsWith('Vindicator: Religion')));

 // 7. Cathartic Mage Dedication: non-caster needs Cha >= 2; grants Catharsis & Settle Emotions
 const cmFeat = lookupCompendiumFeat('Cathartic Mage Dedication')!;
 assert.equal(classArchetypeChoiceOptions({ ...ftr2, attributes: { ...ftr2.attributes, cha: 1 } }, cmFeat).length, 0);
 const cm = applyChoice(ftr2Cha, 'Cathartic Mage Dedication', 'Anger | arcane: Ignition');
 assert.ok(cm.feats.some((f) => f.name === 'Catharsis'));
 assert.ok(cm.feats.some((f) => f.name === 'Settle Emotions'));
 assert.ok(cm.specials.includes('Catharsis Emotion: Anger'));
 assert.ok(cm.spellcasters.some((sc) => sc.archetypeDedicationSourceId === CLASS_ARCHETYPE_IDS.catharticMage));

 // 8. War Mage Dedication: requires spellcasting, grants Additional Lore (Warfare Lore)
 const wmFeat = lookupCompendiumFeat('War Mage Dedication')!;
 assert.equal(classArchetypeChoiceOptions(ftr2, wmFeat).length, 0);
 const wm = applyChoice(wiz2, 'War Mage Dedication', 'Warfare Lore');
 assert.ok(wm.feats.some((f) => f.publishedFeatSourceId === 'feats:BocFD2KV0qgUC76x' && f.extra === 'Warfare Lore'));
 assert.ok(wm.lores.some((l) => l.name.toLowerCase().includes('warfare') && l.profRank >= 2));

 // Level-4 follow-ups for the Level-2 class archetypes above
 const applyL4Direct = (pc: ReturnType<Build>, featName: string) => {
   const feat = lookupCompendiumFeat(featName)!;
   assert.ok(feat?.sourceId, featName);
   const level = Math.max(4, pc.level);
   const atL4 = {
     ...pc,
     level,
     spellcasters: pc.spellcasters.map((sc) => ({
       ...sc,
       attackBonus: pc.attributes[sc.ability] + level + (sc.proficiencyRank ?? 2),
       spellDC: 10 + pc.attributes[sc.ability] + level + (sc.proficiencyRank ?? 2),
     })),
   };
   const rec = { ...classifyImportedFeat(feat.n, 'Archetype', level), publishedFeatSourceId: feat.sourceId, slot: 'Free Archetype 4' };
   const next = applyClassArchetypeL4Direct(atL4, { ...atL4, feats: [...atL4.feats, rec] }, feat);
   assert.ok(next, featName);
   return next;
 };
 const applyL4Choice = (pc: ReturnType<Build>, featName: string, extra: string) => {
   const feat = lookupCompendiumFeat(featName)!;
   assert.ok(feat?.sourceId, featName);
   const atL4 = { ...pc, level: Math.max(4, pc.level) };
   assert.ok(classArchetypeChoiceOptions(atL4, feat).includes(extra), `${featName}: missing option ${extra}`);
   const rec = { ...classifyImportedFeat(feat.n, 'Archetype', atL4.level, extra), publishedFeatSourceId: feat.sourceId, slot: 'Free Archetype 4' };
   const next = acquireClassArchetypeChoice({ ...atL4, feats: [...atL4.feats, rec] }, feat, rec);
   assert.ok(next, featName);
   return next;
 };

 // Battle Harbinger L4: Aura Enhancement (adds Benediction & Malediction to divine casters) + Tandem Onslaught
 const clr2 = build('Cleric', 2, { selectedFeats: [], freeArchetypeFeats: [] });
 const bhClr = applyChoice(clr2, 'Battle Harbinger Dedication', 'athletics');
 const bhAura = applyL4Direct(bhClr, 'Aura Enhancement');
 assert.ok(bhAura.specials.some((s) => s.includes('Benediction') && s.includes('Malediction')));
 assert.ok(bhAura.spellcasters.some((sc) => sc.tradition === 'divine' && sc.spells.some((s) => s.name === 'Benediction')));
 const bhTandem = applyL4Direct(bhClr, 'Tandem Onslaught');
 assert.ok(bhTandem.specials.some((s) => s.includes('Sustains 1 active battle aura')));

 // Bloodrager L4: Blood Calls Blood + Rising Blood Magic (unlocks R1 slot + rage damage note)
 const brCalls = applyL4Direct(br, 'Blood Calls Blood');
 assert.ok(brCalls.feats.some((f) => f.name === 'Blood Calls Blood' && f.actions === 'reaction'));
 const brRising = applyL4Direct(br, 'Rising Blood Magic');
 assert.equal(brRising.spellcasters.find((sc) => sc.archetypeDedicationSourceId === CLASS_ARCHETYPE_IDS.bloodrager)?.slotsMax[1], 1);
 assert.ok(brRising.specials.some((s) => s.includes('Drained 1')));

 // Elementalist L4: Dousing Spell + Elemental Familiar (requires familiar)
 const elDouse = applyL4Direct(el, 'Dousing Spell');
 assert.ok(elDouse.feats.some((f) => f.name === 'Dousing Spell' && f.actions === 1));
 const elFamFeat = lookupCompendiumFeat('Elemental Familiar')!;
 assert.deepEqual(classArchetypeChoiceOptions({ ...el, level: 4, companions: [] }, elFamFeat), []);
 const elWithFam = { ...el, level: 4, companions: [{ ...createFamiliar(4, el.ac), id: el.id + ':fam' }] };
 const elFam = applyL4Choice(elWithFam, 'Elemental Familiar', 'Earth');
 assert.ok(elFam.companions?.find((c) => c.kind === 'familiar')?.specialAbilities?.some((a) => a.startsWith('Earth Elemental: resistance 2')));

 // Spellshot L4: Spell-Woven Shot
 const ssWoven = applyL4Direct(ss, 'Spell-Woven Shot');
 assert.ok(ssWoven.feats.some((f) => f.name === 'Spell-Woven Shot' && f.publishedFeatSourceId === CLASS_ARCHETYPE_L4_IDS.spellWovenShot));

 // Cathartic Mage L4: Basic Cathartic Spellcasting (unlocks R1 slot)
 const cmBasic = applyL4Direct(cm, 'Basic Cathartic Spellcasting');
 assert.equal(cmBasic.spellcasters.find((sc) => sc.archetypeDedicationSourceId === CLASS_ARCHETYPE_IDS.catharticMage)?.slotsMax[1], 1);

 // War Mage L4: Mage's Field Dressing (requires Battle Medicine), Shield Spell Reinforcement (requires Shield), Siege Ritualist
 const bmFeat = { ...classifyImportedFeat('Battle Medicine', 'Skill', 1), publishedFeatSourceId: 'feats:wYerMk6F1RZb0Fwt', slot: 'Background' };
 const wmNoBm = { ...wm, level: 4, feats: wm.feats.filter((f) => f.name !== 'Battle Medicine') };
 assert.equal(applyClassArchetypeL4Direct(wmNoBm, { ...wmNoBm, feats: [...wmNoBm.feats, { ...classifyImportedFeat("Mage's Field Dressing", 'Archetype', 4), publishedFeatSourceId: CLASS_ARCHETYPE_L4_IDS.magesFieldDressing, slot: 'Free Archetype 4' }] }, lookupCompendiumFeat("Mage's Field Dressing")!), undefined);
 const wmWithBm = { ...wmNoBm, feats: [...wmNoBm.feats, bmFeat] };
 const wmMfd = applyL4Direct(wmWithBm, "Mage's Field Dressing");
 assert.ok(wmMfd.feats.some((f) => f.name === "Mage's Field Dressing"));
 const wmSsr = applyL4Direct(wm, 'Shield Spell Reinforcement');
 assert.ok(wmSsr.feats.some((f) => f.name === 'Shield Spell Reinforcement'));
 const wmSiege = applyL4Direct(wm, 'Siege Ritualist');
 assert.ok(wmSiege.specials.some((s) => s.startsWith('Siege Ritualist: +2 circumstance')));
}


}
