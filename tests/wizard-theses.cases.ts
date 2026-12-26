import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/reviewed-restricted-spell-sources.json';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {applyPf2eLevelUp} from '../src/lib/campaignEngine';
import {buildCastOptions,cantripLimit,ensurePreparedSlots,refreshSlots} from '../src/lib/spellcasting';
import {ensureDailyResources,prepareStaff,refreshDailyResources} from '../src/lib/dailyResources';
import {dailyPrepOptionsFor,setDailyChoiceFeat} from '../src/lib/restTracking';
import {preparedBookRequirements} from '../src/lib/campaigns/preparedBookAdvancement';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {WIZARD_THESES} from '../src/lib/rules/spellcasting/wizardTheses';
import {ownsSpellshape} from '../src/lib/rules/spellcasting/wizardSpellshape';
import {makeshiftStaffOptions,withMakeshiftStaffItem} from '../src/lib/rules/spellcasting/makeshiftStaff';
import {MAKESHIFT_STAFF,blendChoices,blendSlots,canTradeForCantrips,currentBlends,givableRanks,giveUpSlot,preparationsOpen,staffSpellLimit,undoBlend} from '../src/lib/rules/spellcasting/dailySlotUses';
import {recommendedWizardBook} from '../src/lib/rules/spellcasting/wizardSpellbook';
import {buildReviewedRestrictedSpellCharacter} from '../src/lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {restoreRestrictedSessionCasters} from '../src/lib/rules/integration/restrictedSpellSession';
import {createCombinedCampaignCharacter} from '../src/lib/rules/integration/combinedCampaignAcquisitions';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {selectArcaneBond} from '../src/lib/rules/spellcasting/wizardArcaneBond';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import type {Combatant,CombatEncounterData,CharacterSheet,SpellcasterProfile,WizardThesis} from '../src/types/pf2e';

const wizard=(level:number,wizardThesis:WizardThesis,school='School of Battle Magic'):CharacterSheet=>{
 const pick=catalog.schools.find(s=>s.name===school)!;
 const draft={...createRecommendedDraft('Wizard',level),...recommendedWizardBook(level,school),subclassName:school,selectedFeats:[],wizardThesis,
  ...(wizardThesis==='Experimental Spellshaping'?{wizardExperimentalFeat:'Reach Spell'}:{})};
 const built=buildReviewedRestrictedSpellCharacter(draft,{kind:'curriculum',schoolId:pick.id,revision:catalog.revision},a=>a);
 assert.ok(built.ok);
 return {...built.sheet,spellcasters:[ensurePreparedSlots(built.sheet.spellcasters[0])]};
};
const withCaster=(pc:CharacterSheet,sc:SpellcasterProfile):CharacterSheet=>({...pc,spellcasters:[sc]});
const prepare=(sc:SpellcasterProfile,rank:number,find:(i:number)=>boolean,spellName:string)=>
 ({...sc,preparedSlots:{...sc.preparedSlots,[rank]:sc.preparedSlots![rank].map((s,i)=>find(i)?{...s,spellName}:s)}});

// Every thesis levels up with chosen spells.
for(const thesis of WIZARD_THESES)for(const level of [1,2,3])assert.ok(preparedBookRequirements(wizard(level,thesis),level+1),thesis+' '+level);

// Spell Blending: two slots of one rank for one up to two ranks higher.
{
 const pc=wizard(3,'Spell Blending'),sc=pc.spellcasters[0];
 assert.deepEqual(blendChoices(pc,sc),[{from:1,to:2}],'no slot higher than the wizard can cast');
 assert.deepEqual(blendChoices({...pc,wizardThesis:'Staff Nexus'},sc),[]);
 const blended=blendSlots(pc,sc,{from:1,to:2});
 assert.deepEqual(currentBlends(blended),[{from:1,to:2}]);
 assert.deepEqual(blendChoices(pc,blended),[],'one bonus slot of each rank');
 assert.deepEqual(blended.slotsMax,sc.slotsMax);
 assert.equal(blended.preparedSlots![1].filter(s=>s.expended).length,blended.slotsUsed[1]);
 const at=blended.preparedSlots![1].findIndex(s=>s.blendedRank===2);
 const second=sc.spells.find(s=>s.rank===2&&!s.isCantrip)!.name;
 const ready=withCaster(pc,prepare(blended,1,i=>i===at,second));
 const option=buildCastOptions(ready).find(o=>o.kind==='prepared'&&o.spell.name===second&&o.usable&&o.defaultRank===2);
 assert.ok(option,'the bonus slot casts at 2nd rank');
 const before=ready.spellcasters[0].preparedSlots![1].filter(s=>s.expended).length;
 let state=ready,casts=0;
 for(;;){
  const next=buildCastOptions(state).find(o=>o.kind==='prepared'&&o.spell.name===second&&o.usable&&!o.bondedRecall);
  const plan=next&&planCastResources(state,{actorId:pc.id,optionKey:next.key,rank:2});
  if(!plan?.ok||!plan.resources.spellcasters||casts>5)break;
  state={...state,spellcasters:plan.resources.spellcasters};casts++;
 }
 const second2=ready.spellcasters[0].preparedSlots![2].filter(s=>s.spellName===second).length;
 assert.equal(casts,second2+1,'one more casting than the 2nd-rank slots alone');
 assert.equal(state.spellcasters[0].preparedSlots![1].filter(s=>s.expended).length,before+1);
 assert.equal(preparationsOpen(state.spellcasters[0]),false);
 const next=refreshSlots(state.spellcasters[0]);
 assert.deepEqual(currentBlends(next),[{from:1,to:2}],'the arrangement stays until changed');
 assert.equal(next.preparedSlots![1].filter(s=>s.expended).length,1,'the given-up slot stays spent');
 assert.ok(preparationsOpen(next));
 const undone=undoBlend(next,{from:1,to:2});
 assert.ok(undone.preparedSlots![1].every(s=>!s.expended&&!s.dayUse&&s.blendedRank===undefined));
 // One slot, once, for two cantrips.
 assert.ok(canTradeForCantrips(pc,sc));
 const traded=giveUpSlot(sc,1,'cantrips');
 assert.equal(canTradeForCantrips(pc,traded),false);
 assert.equal(cantripLimit(pc,traded),cantripLimit(pc,sc)+2);
 const advanced=applyPf2eLevelUp(withCaster(pc,blended));
 assert.deepEqual(currentBlends(advanced.spellcasters[0]),[{from:1,to:2}],'a level-up keeps the day as arranged');
}

// Staff Nexus: a staff of the wizard's own, charged only by the spells put in.
{
 const draft={...createRecommendedDraft('Wizard',1),wizardThesis:'Staff Nexus' as const};
 const bare=buildCharacterSheetFromDraft(draft),options=makeshiftStaffOptions(bare);
 assert.equal(bare.daily?.makeshiftStaff,undefined,'nothing is chosen for the player');
 assert.ok(options.cantrips.length&&options.spells.length);
 const makeshiftStaff={cantrip:options.cantrips.find(n=>n==='Ignition')??options.cantrips[0],spell:options.spells[0]};
 const pc=buildCharacterSheetFromDraft({...draft,makeshiftStaff}),staff=pc.weapons.find(w=>w.name===MAKESHIFT_STAFF)!;
 assert.deepEqual(pc.daily?.staff,{name:MAKESHIFT_STAFF,charges:0,maxCharges:0});
 assert.ok(staff.traits.includes('Magical'));
 assert.equal(withMakeshiftStaffItem(pc),pc);
 assert.equal(buildCharacterSheetFromDraft({...draft,makeshiftStaff:{cantrip:'Ignition',spell:'Fireball'}}).daily?.makeshiftStaff,undefined);
 const held={...pc,spellcasters:[ensurePreparedSlots(pc.spellcasters[0])],heldWeaponHands:{[staff.id]:1 as const}};
 const cast=(actor:typeof held)=>buildCastOptions(actor).filter(o=>o.kind==='staff');
 assert.equal(cast(held).find(o=>o.spell.name===makeshiftStaff.cantrip)?.usable,true,'its cantrip needs no charge');
 assert.notEqual(cast(held).find(o=>o.spell.name===makeshiftStaff.spell)?.usable,true);
 const sc=giveUpSlot(held.spellcasters[0],1,'staff');
 const charged={...held,spellcasters:[sc],daily:{...held.daily,staff:prepareStaff({spellcasters:[sc]},MAKESHIFT_STAFF,{expendedRanks:[1]})}};
 assert.equal(charged.daily.staff?.charges,1);
 const option=cast(charged).find(o=>o.spell.name===makeshiftStaff.spell)!;
 assert.equal(option.usable,true);
 const plan=planCastResources(charged,{actorId:pc.id,optionKey:option.key,rank:1});
 assert.ok(plan.ok);assert.equal(plan.resources.daily?.staff?.charges,0);
 assert.equal(cast({...charged,heldWeaponHands:{} as typeof held.heldWeaponHands}).some(o=>o.usable),false,'the staff must be held');
 assert.equal(refreshDailyResources(charged,{...charged.daily,staff:{...charged.daily.staff!,charges:0}}).staff?.charges,1);
 assert.equal(ensureDailyResources(charged).staff?.maxCharges,1);
 // Merged into a published staff, which also has its preparer's own charges.
 const merged=prepareStaff({spellcasters:[sc]},'Staff of Air',{expendedRanks:[1],makeshift:true});
 assert.deepEqual(merged,{name:'Staff of Air',expendedRanks:[1],makeshift:true,charges:2,maxCharges:2});
 assert.deepEqual([1,7,8,15,16].map(level=>staffSpellLimit({level,className:'Wizard',wizardThesis:'Staff Nexus'})),[1,1,2,2,3]);
 assert.equal(staffSpellLimit({level:20,className:'Druid'}),1);
}

// Experimental Spellshaping: from level 4, a daily spellshape feat of half the wizard's level.
{
 const id='experimental-spellshaping',choice=(pc:CharacterSheet)=>dailyPrepOptionsFor(pc).featChoices.find(c=>c.id===id);
 assert.equal(choice(wizard(3,'Experimental Spellshaping')),undefined);
 assert.equal(choice(wizard(4,'Spell Blending')),undefined);
 const pc=wizard(4,'Experimental Spellshaping');
 assert.equal(choice(pc)?.maxFeatLevel,2);
 assert.equal(choice(pc)?.spellshapeOnly,true);
 const feats=setDailyChoiceFeat(pc.feats,id,classifyImportedFeat('Widen Spell','Class',1));
 assert.equal(ownsSpellshape(pc,'Widen Spell'),false);
 assert.equal(ownsSpellshape({...pc,feats},'Widen Spell'),true);
}

// A session accepts blended slots, given-up slots and prepared cantrips beyond five.
{
 const school=catalog.schools.find(s=>s.name==='School of Battle Magic')!,pick={kind:'curriculum' as const,schoolId:school.id,revision:catalog.revision};
 const start=(thesis:WizardThesis,change:(pc:CharacterSheet)=>CharacterSheet)=>{
  const draft={...createRecommendedDraft('Wizard',3),...recommendedWizardBook(3,school.name),subclassName:school.name,selectedFeats:[],wizardThesis:thesis};
  const made=createCombinedCampaignCharacter({id:'thesis-session',roster:[] as CharacterSheet[]},draft,pick,a=>a);
  assert.ok(made.ok);
  const pc=change(made.state.roster[0]);
  return restoreRestrictedSessionCasters({...made.state,roster:[pc]},[pc],undefined,'new-session');
 };
 const spread=(pc:CharacterSheet,sc:SpellcasterProfile)=>withCaster(pc,{...sc,preparedCantrips:sc.spells.filter(s=>s.isCantrip&&!s.isFocus).map(s=>s.name).slice(0,cantripLimit(pc,sc))});
 const blending=start('Spell Blending',pc=>{const sc=ensurePreparedSlots(pc.spellcasters[0]);return spread(pc,giveUpSlot(blendSlots(pc,sc,{from:1,to:2}),givableRanks(sc)[0],'cantrips'));});
 assert.ok(blending.ok,JSON.stringify(blending));
 assert.equal(blending.party[0].spellcasters[0].preparedCantrips!.length>5,true);
 const expansion=start('Spell Substitution',pc=>{const more={...pc,feats:[...pc.feats,classifyImportedFeat('Cantrip Expansion','Class',2)]};return spread(more,ensurePreparedSlots(more.spellcasters[0]));});
 assert.ok(expansion.ok,JSON.stringify(expansion));
}
// Call Wizardly Tools: the bonded item comes to a free hand.
{
 const base=wizard(4,'Spell Substitution'),wolf=searchCreatures({query:'wolf'}).find(c=>c.name.toLowerCase()==='wolf')!;
 const staff=base.weapons.find(w=>w.name==='Staff')??base.weapons[0],bonded=selectArcaneBond(base,{},staff.name);
 assert.ok(bonded.arcaneBond);
 const pc={...base,daily:bonded,feats:[...base.feats,classifyImportedFeat('Call Wizardly Tools','Class',4)]};
 const encounter={id:'tools',title:'Tools',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[instantiateCreature({compendiumId:wolf.id,id:'wolf-1',spawnX:8,spawnY:8})]} as unknown as CombatEncounterData;
 const started=initializeCombatants([pc],encounter,[]),caster=started.find(a=>a.side==='pc')!,foe=started.find(a=>a.side==='enemy')!;
 const act=(over:Partial<Combatant>)=>{
  const state=[{...caster,actionsRemaining:3,...over},foe],g={encounter,tileMap:new Map(),strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,nowSeconds:36000}};
  const {route}=dispatchCombatAction(initialCombatantSnapshot(state),l4ClassFeatRequest('call',caster.id,'feats:9j90iE61ZToFR8cu',[]),0,g as never,{next:()=>.5}) as {route:{result:{status:string;snapshot?:{state:readonly Combatant[]}}}};
  return route.result;
 };
 const empty={heldWeaponHands:{},heldItemHands:{},shieldHeld:undefined,freeHands:2};
 const called=act(empty);
 assert.equal(called.status,'completed',JSON.stringify({...called,snapshot:null}));
 const after=called.snapshot!.state.find(c=>c.id===caster.id)!;
 assert.ok(after.heldWeaponHands?.[staff.id]);assert.equal(after.actionsRemaining,2);
 assert.notEqual(act({heldWeaponHands:{[staff.id]:1},freeHands:1}).status,'completed','it is already held');
 assert.notEqual(act({...empty,feats:[]}).status,'completed');
 assert.notEqual(act({...empty,arcaneBondItem:null}).status,'completed','nothing to call without a bonded item');
}
console.log('Wizard theses: blended slots, cantrip trades, makeshift staff, daily spellshape and level-ups.');
