import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {consumeTurnStartTrigger} from '../src/lib/rules/integration/turnStartTriggers';
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveCastChoices,requiresPrimitiveDirectionChoice} from '../src/lib/compendium/primitiveSpellDisplay';
import {buildCastOptions} from '../src/lib/spellcasting';
import {animistApparitions,attuneApparitions,collectAttunements} from '../src/lib/animistApparitions';
import {CIRCLE_OF_SPIRITS,RELINQUISH_CONTROL,ownsPracticeFeat,relinquishedControl} from '../src/lib/animistPractices';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {combatReactionEligible} from '../src/lib/rules/integration/combatReactionDebit';
import {applyCombatActionDebit,planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {CHANGE_SHAPE,BILE_BURST,GARDEN_PULSE,TOXIC_PROPHECY,mirrorCount,openGift} from '../src/lib/rules/integration/sustainedGifts';
import {compiledSustainChoices,dismissSustainChoices,planLiveCompiledSustain,planNativeEffectLifecycle,planSustainCondition,sustainConditionChoices} from '../src/lib/rules/integration/combatSustain';
import {battleFormChoices,OWN_SHAPE} from '../src/lib/rules/integration/battleFormState';
import {ordinaryAthleticsRequest} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {maneuverDefenseDC} from '../src/lib/rules/combat/statistics';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {getRecallSkillOptions,hasDubiousKnowledge} from '../src/lib/rules/combat/recallKnowledge';
import {impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {attackMisfortune} from '../src/lib/rules/combat/attackMisfortune';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {withSpellshape} from '../src/lib/rules/integration/compiledSpellRequests';
import type {SpellshapeChoice} from '../src/lib/rules/integration/spellshapes';
import {dedicatedLore} from '../src/lib/animistPractices';
import {expandedEmanation,expandingApparition} from '../src/lib/rules/integration/spellshapes';
import {auraSummary,executeReviewedPaidAuraCast} from '../src/lib/rules/integration/reviewedAuraCast';
import {paidAuraReview} from '../src/lib/rules/integration/compiledSpellAuras';
import {reviewedAuraRadius} from '../src/lib/rules/integration/reviewedAuraMembership';
import {settleReviewedAuraBoundary} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {restoredBoardPaidAuras} from '../src/lib/rules/integration/boardPaidAuraCheckpoint';
import type {ReviewedAuraEncounter} from '../src/lib/rules/integration/reviewedAuraTransactions';
import type {CharacterSheet,CombatEncounterData,Combatant,ImportedFeat} from '../src/types/pf2e';

// Animist practices, feats and vessel spells, played from builder sheets.
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name.toLowerCase()==='wolf')!;
const apparition=(name:string)=>animistApparitions.find(a=>a.name===name)!.id;
const feat=(name:string):ImportedFeat=>{const row=lookupCompendiumFeat(name)!;return {id:row.sourceId!,publishedFeatSourceId:row.sourceId,name:row.n,category:'Class',level:row.l,summary:'',ruleStatus:'resolved'};};
const encounter:CombatEncounterData={id:'animist-l4',title:'Animist',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',
 enemies:[instantiateCreature({compendiumId:wolf.id,id:'wolf-1',spawnX:2,spawnY:1})]};
function setup(practice:string,options:{feats?:string[];primary?:string;level?:number}={}){
 const draft=createRecommendedDraft('Animist',options.level??4);
 const primary=apparition(options.primary??'Steward of Stone and Fire');
 const sheet=buildCharacterSheetFromDraft({...draft,attachCompanion:false,selectedFeats:[],selectedRank1Spells:['Heal','Command'],animistApparitions:[primary,apparition(options.primary==='Custodian of Groves and Gardens'?'Lurker in Devouring Dark':'Custodian of Groves and Gardens')],
  taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='animisticPractice'?{...c,value:practice}:c)});
 // Initiative is rolled; these cases are about an animist whose turn opens the fight.
 let actors=initializeCombatants([sheet],encounter,[]);
 for(let i=0;i<200&&actors[0].side!=='pc';i++)actors=initializeCombatants([sheet],encounter,[]);
 const base=actors.find(a=>a.side==='pc')!;
 const caster:Combatant={...base,heroPoints:0,actionsRemaining:3,x:1,y:1,feats:[...base.feats??[],...(options.feats??[]).map(feat)]};
 const foe:Combatant={...actors.find(a=>a.side==='enemy')!,currentHp:200,maxHp:200,ac:12};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,nowSeconds:36000};
 return {sheet,caster,foe,state:[caster,foe],g,geometry:{encounter,tileMap:new Map(),strike:g}};
}
type Board=ReturnType<typeof setup>;
const who=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)!;
const option=(c:Combatant,name:string,pool?:string)=>buildCastOptions(c).find(o=>o.spell.name===name&&(!pool||c.spellcasters?.[o.casterIndex]?.name===pool))!;
function play(b:Board,state:Combatant[],request:Parameters<typeof previewBasicAction>[1],roll=.5){
 const start=initialCombatantSnapshot(state),preview=previewBasicAction(start,request,b.geometry);
 if(preview.route!=='resolver'||!preview.result.allowed){if(process.env.WHY)console.log(request.actionId,JSON.stringify(preview).slice(0,400));return undefined;}
 return dispatchCombatAction(start,request,0,b.geometry,{next:()=>roll}).snapshot.state as Combatant[];
}
function cast(b:Board,state:Combatant[],name:string,target:string,actionCost:1|2|3,roll=.5,pool?:string,rank?:number,shape?:SpellshapeChoice,nowSeconds=b.g.nowSeconds,shapeChoice?:string){
 const chosen=option(who(state,b.caster.id),name,pool);assert.ok(chosen,name+' is known');
 const choice=shapeChoice??(requiresPrimitiveDirectionChoice(chosen.spell)?primitiveCastChoices(chosen.spell)![0].key:undefined);
 const plain=compiledEffectSpellRequest('cast:'+name+roll,{actorId:b.caster.id,optionKey:chosen.key,rank:rank??chosen.defaultRank??chosen.spell.rank,actionCost,...(choice?{programChoice:choice}:{})},target),request=shape?withSpellshape(plain,shape):plain,g={...b.g,nowSeconds,round:1+(nowSeconds-b.g.nowSeconds)/6};
 const start=initialCombatantSnapshot(state);
 const preview=previewCompiledEffectSpell(start,request,g);if(!preview.allowed){if(process.env.WHY)console.log(name,JSON.stringify(preview).slice(0,500));return undefined;}
 const done=executeCompiledEffectSpell(start,request,0,g,{next:()=>roll});
 assert.ok(done.status==='completed',JSON.stringify(done).slice(0,400));
 return done.snapshot.state as Combatant[];
}

// Every practice gives its feat; any animist can also take it as a class feat.
{
 const medium=setup('Medium');
 assert.ok(ownsPracticeFeat(medium.caster,'relinquishControl')&&!ownsPracticeFeat(medium.caster,'circleOfSpirits'));
 const elective=setup('Medium',{feats:['Circle of Spirits','Apparition Sense']});
 assert.ok(ownsPracticeFeat(elective.caster,'circleOfSpirits')&&ownsPracticeFeat(elective.caster,'apparitionSense'));
 const switched=play(elective,elective.state,{id:'circle',actorId:elective.caster.id,actionId:CIRCLE_OF_SPIRITS,targetIds:[],choices:{primaryApparition:elective.caster.animistApparitions![1]}});
 assert.equal(who(switched!,elective.caster.id).focusSpells![0].name,'Garden of Healing');
}

// Apparition Sense: an imprecise sense of spirits and undead within 30 feet.
{
 const b=setup('Seer'),ghost={...b.foe,traits:['undead','spirit','incorporeal'],x:6};
 assert.equal(impreciseArchetypeSense(b.caster,ghost,b.g.tileMap),'apparition sight');
 assert.equal(impreciseArchetypeSense(b.caster,{...ghost,x:9},b.g.tileMap),undefined);
 assert.equal(impreciseArchetypeSense(b.caster,{...ghost,traits:['animal']},b.g.tileMap),undefined);
 assert.equal(impreciseArchetypeSense(setup('Medium').caster,ghost,b.g.tileMap),undefined);
}

// Relinquish Control: offered as the turn begins, then limits actions and guards the will.
{
 const b=setup('Medium'),request=l4ClassFeatRequest('relinquish',b.caster.id,RELINQUISH_CONTROL);
 assert.ok(play(b,b.state,request),'the turn of whoever acts first begins with the fight');
 assert.equal(play(b,b.state.map(c=>consumeTurnStartTrigger(c,RELINQUISH_CONTROL)),request),undefined,'only as the turn begins');
 assert.equal(b.caster.feats!.find(f=>f.name==='Relinquish Control')!.combatActionKey,'custom_active','the practice puts it among the feats to use');
 const begin=(state:Combatant[])=>settleTurnBoundary(state,b.foe.id,1,new Set([b.foe.id]),{sizeGeometry:{encounter,tileMap:new Map()}}).state;
 const begun=begin(b.state).map(c=>c.id===b.caster.id?{...c,actionsRemaining:3}:c);
 const state=play(b,begun,request)!,me=who(state,b.caster.id);
 assert.ok(relinquishedControl(me)&&me.actionsRemaining===3,'a free action');
 assert.equal(play(b,state,request),undefined,'once');
 for(const [kind,ok] of [['basic:step',true],['strike',true],['basic:recall-knowledge',true],['cast-a-spell',true],['basic:sustain',true],[CIRCLE_OF_SPIRITS,true],['basic:stride',false],['ordinary',false],['basic:raise-shield',false],['basic:demoralize',false]] as const)
  assert.equal(!!planCombatActionDebit(state,me.id,1,0,kind),ok,kind);
 assert.ok(!combatReactionEligible({...me,reactionAvailable:true})&&combatReactionEligible({...b.caster,reactionAvailable:true}));
 const trained={...me,level:8,feats:[...me.feats!,{...classifyImportedFeat('Instinctive Maneuvers','Class',8),slot:'Class Feat 8'}]};
 const trainedState=state.map(c=>c.id===me.id?trained:c);
 for(const kind of ['basic:grapple','basic:reposition','basic:shove','basic:trip'] as const){
  assert.ok(planCombatActionDebit(trainedState,me.id,1,0,kind),kind);
  assert.equal(resolveCombatSkillCheck(trained,'athletics',[],'rolled-skill',kind).total-resolveCombatSkillCheck({...trained,sourceScopedEffects:[]},'athletics',[],'rolled-skill',kind).total,2);
 }
 assert.equal(planCombatActionDebit(trainedState,me.id,1,0,'basic:disarm'),null);
 const emptyHands=trainedState.map(c=>c.id===me.id?{...c,heldWeaponHands:{},freeHands:2,shieldHeld:false}:c);
 const trip=play(b,emptyHands,ordinaryAthleticsRequest('instinctive-trip',me.id,b.foe.id,'trip'));
 assert.equal(trip&&who(trip,me.id).actionsRemaining,2,'a real allowed maneuver spends one action');

 assert.equal(planCombatActionDebit(trainedState.map(c=>c.id===me.id?{...trained,level:7}:c),me.id,1,0,'basic:trip'),null);

 const weapon=me.weapons.find(w=>!w.isRanged)!;
 assert.ok(play(b,state,strikeRequest('hit',me.id,b.foe.id,weapon.id)),'Strikes');
 const plan=(name:string,pool:string)=>{const o=option(me,name,pool);return planCastResources(me,{actorId:me.id,optionKey:o.key,rank:o.defaultRank??o.spell.rank}).ok;};
 assert.ok(plan('Ignition','Apparition (Divine)')&&!plan('Heal','Animist (Divine)'));
 const command=resolveSpellEntry('Command',1,'divine',4),fear=resolveSpellEntry('Fear',1,'divine',4);
 const total=(c:Combatant,spell:typeof fear)=>resolveSpellSave({level:4},c,spell,'will',10,20).rollTotal;
 assert.equal(total(me,{...command,saveOutcomes:{failure:{conditions:[{name:'Controlled'}]}}} as never)-total(b.caster,command),4);
 assert.equal(total(me,fear),total(b.caster,fear));
 const recall=(c:Combatant,lore:string)=>getRecallSkillOptions(c,{...b.foe,traits:['fire'],recallKnowledgeSkills:['nature'],name:'x',recallKnowledgeLores:[{name:lore,tier:'specific'}]} as never).find(o=>o.label===lore)?.modifier;
 const lores=animistApparitions.find(a=>a.id===me.animistApparitions![0])!.lores;
 if(recall(me,lores[0])!==undefined)assert.equal(recall(me,lores[0])!-recall(b.caster,lores[0])!,2);
 const later=begin(state);
 assert.ok(!relinquishedControl(who(later,b.caster.id)),'ends as the next turn begins');
}

// Channeler's Stance: energy damage of apparition magic, and healing of vitality or void spells.
{
 const b=setup('Seer',{feats:["Channeler's Stance"],primary:'Lurker in Devouring Dark'});
 const stance=play(b,b.state,l4ClassFeatRequest('stance',b.caster.id,'feats:oLE64eHT9sB82lTP'))!.map(c=>c.id===b.caster.id?{...c,actionsRemaining:3}:c);
 const lost=(state:Combatant[])=>{const after=cast(b,state,'Acid Grip',b.foe.id,2,.2,'Apparition (Divine)')!;assert.ok(after);return 200-who(after,b.foe.id).currentHp;};
 assert.equal(lost(stance)-lost(b.state),2,'rank 2 acid');
 const hurt=(state:Combatant[])=>state.map(c=>c.id===b.caster.id?{...c,currentHp:1}:c);
 const healed=(state:Combatant[])=>who(cast(b,hurt(state),'Heal',b.caster.id,1,.4,'Animist (Divine)')!,b.caster.id).currentHp;
 assert.equal(healed(stance)-healed(b.state),1,'rank 1 Heal from any pool');
}
// Grasping Spirits Spell: farther, then a pull on a failed Fortitude save, once per 10 minutes.
{
 const b=setup('Medium',{feats:['Grasping Spirits Spell'],primary:'Lurker in Devouring Dark'});
 const far=b.state.map(c=>c.id===b.foe.id?{...c,x:9,saves:{...c.saves!,fortitude:-10}}:c),away=(state:Combatant[]|undefined)=>who(state!,b.foe.id).x-1;
 const vine=(state:Combatant[],shape?:SpellshapeChoice,now?:number)=>cast(b,state,'Tangle Vine',b.foe.id,2,.4,'Apparition (Divine)',undefined,shape,now);
 assert.equal(vine(far),undefined,'40 feet is too far unshaped');
 const pulled=vine(far,'grasping-spirits');
 assert.equal(away(pulled),2,'30 feet farther, and pulled 30 feet');
 assert.equal(who(pulled!,b.caster.id).actionsRemaining,0);
 assert.equal(away(vine(far,'grasping-spirits:15')),5,'the player pulls it less far');
 assert.equal(away(vine(far.map(c=>c.id===b.foe.id?{...c,saves:{...c.saves!,fortitude:40}}:c),'grasping-spirits')),8,'a successful save holds it in place');
 const again=pulled!.map(c=>c.id===b.caster.id?{...c,actionsRemaining:3}:c);
 assert.equal(vine(again,'grasping-spirits'),undefined,'once per 10 minutes');
 assert.ok(vine(again,'grasping-spirits',b.g.nowSeconds+600));
 assert.equal(cast(b,far.map(c=>({...c,feats:c.feats?.filter(f=>f.name!=='Grasping Spirits Spell')})),'Tangle Vine',b.foe.id,2,.4,'Apparition (Divine)',undefined,'grasping-spirits'),undefined,'only with the feat');
}

// ---- Vessel spells: what casting and Sustaining each of them does.
const vessel=(primary:string,x=2)=>{const b=setup('Seer',{primary});return {...b,state:b.state.map(c=>c.id===b.foe.id?{...c,x}:c)};};
const fresh=(b:Board,state:readonly Combatant[])=>state.map(c=>c.id===b.caster.id?{...c,actionsRemaining:3}:c);
const sustain=(b:Board,state:Combatant[]):Combatant[]=>{
 const [spell]=compiledSustainChoices(state,b.caster.id),[form]=sustainConditionChoices(state,b.caster.id);
 const next=spell?planLiveCompiledSustain(state,b.caster.id,b.caster.id,spell):form&&planSustainCondition(state,b.caster.id,b.caster.id,form.targetId,form.name,form.applicationId);
 assert.ok(next,'it can be Sustained');return next;
};
/** The caster's turn ends, the foe's passes, and the caster's next one begins. */
const roundOn=(b:Board,state:Combatant[])=>{const g={sizeGeometry:{encounter,tileMap:new Map()}};return settleTurnBoundary(settleTurnBoundary(state,b.caster.id,1,new Set([b.caster.id]),g).state,b.foe.id,1,new Set([b.foe.id]),g).state as Combatant[];};
const gift=(state:readonly Combatant[],b:Board)=>openGift(who(state,b.caster.id));
const move=(b:Board,state:Combatant[],mode:'stride'|'step'|'leap',x:number,y:number)=>play({...b,geometry:{...b.geometry,movementConsequences:{turnOwnerId:b.caster.id,round:1}}as never},state,moveRequest('move:'+mode,b.caster.id,mode,x,y));
{ // Gift of the Anemos: a Step, a 10-foot jump, or a Shove with the spell attack modifier.
 const b=vessel('Shepherd of Errant Winds',3),state=cast(b,b.state.map(c=>c.id===b.caster.id?{...c,speedFt:30}:c),'Gift of the Anemos',b.caster.id,1)!,me=who(state,b.caster.id);
 assert.equal(me.actionsRemaining,2);assert.equal(gift(state,b)?.name,'Gift of the Anemos');
 const stepped=move(b,state,'step',1,2)!;
 assert.equal(who(stepped,me.id).actionsRemaining,2,'the Step is free');assert.equal(gift(stepped,b),undefined);
 assert.equal(who(move(b,stepped,'step',1,3)!,me.id).actionsRemaining,1,'the next one is not');
 const jumped=move(b,state,'leap',1,3)!;
 assert.equal(who(jumped,me.id).actionsRemaining,2);assert.equal(who(jumped,me.id).conditions.some(c=>c.name==='Sustained Gift'),false,'the gust is over');
 assert.equal(move(b,state,'leap',1,4),undefined,'10 feet, no farther');
 const spent=state.map(c=>c.id===me.id?{...c,conditions:c.conditions.filter(c=>c.name!=='Sustained Gift')}:c);
 assert.ok(move(b,spent,'leap',1,4),'an ordinary Leap still goes 15 feet');
 const shove=(from:Combatant[],roll=.7)=>play(b,from.map(c=>c.id===me.id?{...c,heroPoints:1}:c),ordinaryAthleticsRequest('shove',me.id,b.foe.id,'shove'),roll);
 const pushed=shove(state)!;
 assert.equal(who(pushed,me.id).actionsRemaining,2);assert.equal(who(pushed,me.id).attacksThisTurn,1,'an attack all the same');
 assert.ok(who(pushed,b.foe.id).x>3,'10 feet away and pushed');
 assert.equal(shove(spent),undefined,'out of reach without the wind');
 // The roll that just succeeds follows the spell attack modifier, not Athletics.
 const pool=me.spellcasters!.find(s=>s.name==='Apparition (Divine)')!,dc=maneuverDefenseDC(b.foe,'fortitude','shove'),need=dc-pool.attackBonus;
 assert.ok(need>1&&need<20);
 assert.ok(who(shove(state,(need-1+.5)/20)!,b.foe.id).x>3);assert.equal(who(shove(state,(need-2+.5)/20)!,b.foe.id).x,3);
 // Every Sustain gives it again.
 assert.ok(gift(sustain(b,fresh(b,pushed)),b));
}
{ // Crown of Prophets: advice or poison, once each round.
 const b=vessel('Speaker in Sibilance',3),state=cast(b,b.state,'Crown of Prophets',b.caster.id,1)!,id=b.caster.id;
 assert.ok(hasDubiousKnowledge(who(state,id))&&!hasDubiousKnowledge(b.caster));
 const debit=planCombatActionDebit(state,id,1,0,'recall-knowledge')!,advised=applyCombatActionDebit(state,debit);
 assert.equal(who(advised,id).actionsRemaining,2);assert.ok(hasDubiousKnowledge(who(advised,id)),'until the end of the turn');
 assert.equal(compiledSustainChoices(fresh(b,advised),id).length,0,'nothing more to gain this round');
 const nextTurn=roundOn(b,advised);
 assert.ok(!hasDubiousKnowledge(who(nextTurn,id)));assert.ok(gift(sustain(b,fresh(b,nextTurn)),b),'again on the next turn');
 const spit=l4ClassFeatRequest('spit',id,TOXIC_PROPHECY,[b.foe.id]);
 assert.equal(play(b,state,spit),undefined,'it must have damaged you');
 const hurt=state.map(c=>c.id===id?{...c,damageSourceIdsSinceTurnEnd:[b.foe.id]}:c),after=play(b,hurt,spit,.3)!;
 assert.ok(who(after,b.foe.id).currentHp<200);assert.equal(who(after,id).actionsRemaining,2);
 assert.equal(play(b,after,spit),undefined,'one or the other');
}
{ // Garden of Healing: heals around the caster, once per creature and garden.
 const b=vessel('Custodian of Groves and Gardens',3),id=b.caster.id,hurt=b.state.map(c=>c.id===id?{...c,currentHp:5}:c);
 const state=cast(b,hurt,'Garden of Healing',id,1)!,healed=play(b,state,l4ClassFeatRequest('pulse',id,GARDEN_PULSE),.5)!;
 assert.ok(who(healed,id).currentHp>5);
 assert.equal(play(b,healed,l4ClassFeatRequest('again',id,GARDEN_PULSE)),undefined,'once for each cast or Sustain');
}
{ // Earth's Bile: a burst the player places, with persistent fire on a failed save.
 const b=vessel('Steward of Stone and Fire',5),id=b.caster.id,state=cast(b,b.state,"Earth's Bile",id,1)!;
 const burst=play(b,state,l4ClassFeatRequest('burst',id,BILE_BURST,[],{mode:'5,1'}),.05)!;
 assert.ok(who(burst,b.foe.id).currentHp<200);assert.ok(who(burst,b.foe.id).conditions.some(c=>c.name==='Persistent Damage'));
 assert.equal(play(b,burst,l4ClassFeatRequest('again',id,BILE_BURST,[],{mode:'5,1'})),undefined);
 assert.equal(play(b,state,l4ClassFeatRequest('far',id,BILE_BURST,[],{mode:'11,11'})),undefined,'within 30 feet');
}
{ // River Carving Mountains: the free Stride leaves difficult terrain behind.
 const b=vessel('Vanguard of Roaring Waters',8),id=b.caster.id,state=cast(b,b.state,'River Carving Mountains',id,1)!,moved=move(b,state,'stride',1,4)!;
 assert.equal(who(moved,id).actionsRemaining,2);
 assert.ok(who(moved,id).temporaryTerrain?.some(t=>t.difficult&&t.cells.length===3));
 assert.ok(!who(move(b,moved,'stride',2,4)!,id).temporaryTerrain?.some(t=>t.cells.some(c=>c.x===2)),'only the free movement');
}
{ // Devouring Dark Form: a tentacle, and a Grapple with it 10 feet away on a Sustain.
 const b=vessel('Lurker in Devouring Dark',3),id=b.caster.id,known=option(b.caster,'Devouring Dark Form'),as=(from:Combatant[],programChoice:string)=>cast(b,from,'Devouring Dark Form',id,1,.5,undefined,undefined,undefined,undefined,programChoice)!,state=as(b.state,OWN_SHAPE);
 assert.deepEqual(battleFormChoices(known.spell)!.map(c=>c.key),[OWN_SHAPE,'shark']);
 assert.equal(cast(b,b.state,'Devouring Dark Form',id,1),undefined,'the caster chooses');
 assert.ok(who(state,id).weapons.some(w=>w.name==='Tentacle'&&w.reachFt===10));assert.equal(gift(state,b),undefined,'not when cast');
 const held=play(b,sustain(b,state),ordinaryAthleticsRequest('grab',id,b.foe.id,'grapple'),.95)!;
 assert.equal(who(held,id).actionsRemaining,1,'only the Sustain');
 assert.ok(who(held,b.foe.id).conditions.some(c=>c.name==='Grabbed'||c.name==='Restrained'));
 // As a shark, a Strike with its jaws on every Sustain, at the usual multiple attack penalty.
 const shark=as(state.map(c=>c.id===id?{...c,focusPointsCurrent:1,actionsRemaining:3}:c),'shark'),jaws=who(shark,id).weapons;
 assert.deepEqual(jaws.map(w=>w.name),['Jaws']);assert.equal(gift(shark,b),undefined,'not when cast');
 assert.equal(compiledSustainChoices(shark,id).length,0,'the tentacle version ended');
 let on=fresh(b,roundOn(b,shark)).map(c=>c.id===b.foe.id?{...c,x:2,y:1}:c);const hp=who(on,b.foe.id).currentHp;
 for(const n of [1,2]){
  on=play(b,sustain(b,on),strikeRequest('jaws'+n,id,b.foe.id,jaws[0].id),.9)!;
  assert.equal(who(on,id).actionsRemaining,3-n,'only the Sustain');assert.equal(who(on,id).attacksThisTurn,n);assert.equal(gift(on,b),undefined);
 }
 assert.ok(who(on,b.foe.id).currentHp<hp);
 const [end]=dismissSustainChoices(on,id),back=who(planNativeEffectLifecycle(on.map(c=>c.id===id?{...c,actionsRemaining:1}:c),id,id,id,end.name,end.applicationId,'dismiss')!,id);
 assert.deepEqual(back.weapons.map(w=>w.id),b.caster.weapons.map(w=>w.id),'without the tentacle');
}
{ // Darkened Forest Form: another shape on each Sustain, for as long as the spell lasts.
 const b=vessel('Stalker in Darkened Boughs',8),id=b.caster.id,known=option(b.caster,'Darkened Forest Form'),forms=battleFormChoices(known.spell)!;
 const request=compiledEffectSpellRequest('form',{actorId:id,optionKey:known.key,rank:known.defaultRank??known.spell.rank,actionCost:known.spell.actions as 2,programChoice:forms[0].key},id);
 const done=executeCompiledEffectSpell(initialCombatantSnapshot(b.state),request,0,b.g,{next:()=>.5});assert.ok(done.status==='completed');
 const state=done.snapshot.state as Combatant[],first=who(state,id).battleForm!;
 const shift=(from:Combatant[],mode:string)=>play(b,from,l4ClassFeatRequest('shift',id,CHANGE_SHAPE,[],{mode}));
 assert.equal(shift(state,forms[1].key),undefined,'only with a Sustain');
 assert.ok(shift(sustain(b,fresh(b,state)),forms[1].key),'also in the turn it is cast');
 const next=shift(sustain(b,fresh(b,roundOn(b,state))),forms[1].key)!,me=who(next,id);
 assert.equal(me.battleForm!.form,forms[1].key);assert.equal(me.battleForm!.applicationId,first.applicationId);assert.equal(me.actionsRemaining,2);
 const [end]=dismissSustainChoices(next,id),back=who(planNativeEffectLifecycle(next,id,id,id,end.name,end.applicationId,'dismiss')!,id);
 assert.deepEqual(back.weapons.map(w=>w.id),b.caster.weapons.map(w=>w.id));assert.equal(back.battleForm,undefined);assert.equal(back.size,b.caster.size);
}
{ // Trickster's Mirrors: one more mirror on each Sustain, three at most, and each can take a hit.
 const b=vessel('Reveler in Lost Glee'),id=b.caster.id;let state=cast(b,b.state,"Trickster's Mirrors",id,1)!;
 assert.equal(mirrorCount(who(state,id)),1);
 for(const n of [2,3])assert.equal(mirrorCount(who(state=sustain(b,fresh(b,state)),id)),n);
 const enemyTurn={...b,g:{...b.g,turnOwnerId:b.foe.id},geometry:{...b.geometry,strike:{...b.g,turnOwnerId:b.foe.id}}};
 const ready=state.map(c=>c.id===b.foe.id?{...c,actionsRemaining:3,weapons:c.weapons.map(w=>({...w,attackBonus:30,attackEffects:undefined}))}:c);
 const bite=(roll:number)=>play(enemyTurn,ready,strikeRequest('bite',b.foe.id,id,ready.find(c=>c.id===b.foe.id)!.weapons[0].id),roll)!;
 const struck=bite(.3);assert.equal(mirrorCount(who(struck,id)),2);assert.equal(who(struck,id).currentHp,b.caster.currentHp,'the mirror took it');
 assert.ok(who(bite(.2),id).currentHp<b.caster.currentHp,'the caster is found');
}
{ // Store Time: a second reaction for Reactive Strike, given by Embodiment of Battle or a feat.
 const b=vessel('Echo of Lost Moments'),state=cast(b,b.state,'Store Time',b.caster.id,1);
 assert.ok(state&&gift(state,b)?.actions.length!==1);
}
{ // Embodiment of Battle and Traveling Workshop run while Sustained.
 for(const [primary,name] of [['Witness to Ancient Battles','Embodiment of Battle'],['Crafter in the Vault','Traveling Workshop']] as const){
  const b=vessel(primary),state=cast(b,b.state,name,b.caster.id,1);assert.ok(state,name);assert.ok(sustain(b,fresh(b,roundOn(b,state!))),name+' goes on');
 }
}

// Spiritual Expansion Spell: the primary apparition holds a lasting emanation wider, and keeps its vessel spell and Lores while it does.
{
 const b=setup('Seer',{feats:['Spiritual Expansion Spell','Circle of Spirits'],primary:'Custodian of Groves and Gardens'}),primary=b.caster.animistApparitions![0];
 const bless=resolveSpellEntry('Bless',1,'divine',4)!;
 const caster:Combatant={...b.caster,lores:[...b.caster.lores!,{name:'Farming Lore',modifier:9,profRank:4}],spellcasters:b.caster.spellcasters!.map(s=>s.castingType==='prepared'?{...s,castingType:'spontaneous' as const,slotsMax:{1:3},slotsUsed:{},spells:[bless]}:s)};
 const friend:Combatant={...caster,id:'friend',name:'Friend',sourceCharacterId:undefined,x:5,y:1,spellcasters:[],focusSpells:[]};
 let value:ReviewedAuraEncounter={snapshot:initialCombatantSnapshot([caster,friend,{...b.foe,x:9,y:9}]),authority:{groups:[],applications:[],nowSeconds:b.g.nowSeconds}};
 const me=()=>who(value.snapshot.state,caster.id),choice=option(caster,'Bless'),selection={actorId:caster.id,optionKey:choice.key,rank:1,actionCost:2 as const},die={next:():number=>{throw Error('no die');}};
 const vessel=()=>{const o=option(me(),"Garden of Healing");return planCastResources(me(),{actorId:caster.id,optionKey:o.key,rank:o.defaultRank??o.spell.rank});};
 assert.equal(expandingApparition(caster,choice.spell,'widen'),primary);assert.equal(expandedEmanation(caster,choice.spell).areaRadiusFt,20);
 assert.equal(expandingApparition({...caster,feats:[feat('Widen Spell')]},choice.spell,'widen'),undefined,'Widen Spell alone does not');
 assert.ok(vessel().ok);
 const castBless=(id:string,by?:string)=>executeReviewedPaidAuraCast(value,value.snapshot.revision,id,selection,paidAuraReview(choice.spell,by)!,b.geometry,die);
 assert.equal(castBless('wrong',caster.animistApparitions![1]).status,'rejected','only the primary');
 const done=castBless('bless',primary);assert.equal(done.status,'completed',JSON.stringify('reason' in done?done.reason:''));
 value=done.value;
 assert.match(auraSummary(paidAuraReview(choice.spell,primary)!,value),/Custodian of Groves and Gardens is dedicated.*20-ft aura/);
 assert.equal(me().actionsRemaining,0,'the shape costs an action');
 assert.equal(reviewedAuraRadius(value.authority.applications[0].application),20);
 assert.ok(who(value.snapshot.state,'friend').compiledEffects?.modifiers.length,'20 feet reaches the friend');
 assert.deepEqual(vessel(),{ok:false,reason:'dedicated-apparition'});
 assert.equal(expandingApparition(me(),choice.spell,'widen'),undefined,'it is already dedicated');
 // A saved fight restores the same emanation and dedication.
 assert.deepEqual(restoredBoardPaidAuras(value.snapshot,encounter,1,b.g.nowSeconds).applications,value.authority.applications);
 // The Lores it lends go; the character's own stay.
 const lent=me().lores!.filter(l=>l.fromApparition);assert.ok(lent.length>1);
 assert.ok(lent.some(l=>dedicatedLore(me(),l))&&lent.some(l=>!dedicatedLore(me(),l)),'the other apparition still helps');
 assert.equal(dedicatedLore(me(),{name:'Farming Lore'}),false);
 // The spell ends: everything is back.
 const ended=settleReviewedAuraBoundary(value.snapshot.state,encounter,new Map(),value.authority,{kind:'time',nowSeconds:b.g.nowSeconds+60});
 value={snapshot:{...value.snapshot,state:ended.actors},authority:ended.authority};
 assert.equal(value.authority.applications.length,0);assert.ok(vessel().ok);assert.ok(!me().lores!.some(l=>dedicatedLore(me(),l)));
 assert.equal(me().sourceScopedEffects,caster.sourceScopedEffects);
}

// Daily preparations: other apparitions bring their Lores, spells and vessel spell, and yesterday's leave.
{
 const start=setup('Seer').sheet,[stone,groves]=start.animistApparitions!,ocean=apparition('Lurker in Devouring Dark'),battles=apparition('Witness to Ancient Battles');
 const sheet:CharacterSheet={...start,lores:[...start.lores,{name:'Ocean Lore',modifier:6,profRank:2}]};
 const lore=(pc:CharacterSheet,name:string)=>pc.lores.find(l=>l.name===name),pool=(pc:CharacterSheet)=>pc.spellcasters.find(s=>s.name==='Apparition (Divine)')!;
 assert.ok(lore(sheet,'Volcano Lore'));assert.ok(sheet.apparitionLores!.includes('Volcano Lore'));
 const {pool:spells,...change}=attuneApparitions(sheet,{animistAttuned:[groves,ocean],animistPrimaryId:ocean})!,next:CharacterSheet={...sheet,...change};
 assert.deepEqual(next.animistApparitions,[ocean,groves]);
 assert.ok(!lore(next,'Volcano Lore')&&lore(next,'Sailing Lore')&&lore(next,'Farming Lore'));
 assert.equal(next.lores.filter(l=>l.name==='Ocean Lore').length,1,'a Lore of their own stays theirs');assert.ok(!next.apparitionLores!.includes('Ocean Lore'));
 assert.equal(lore(next,'Farming Lore')!.modifier,lore(sheet,'Farming Lore')!.modifier);
 assert.ok(spells.spells.some(s=>s.name==='Acid Grip')&&!spells.spells.some(s=>s.name==='Ignition')&&spells.spells.some(s=>s.name==='Tangle Vine'));
 assert.deepEqual(spells.slotsMax,pool(sheet).slotsMax);
 assert.deepEqual(next.focusSpells.map(s=>s.name),['Devouring Dark Form']);
 // Back again: nothing of the other day is left over.
 const back={...next,spellcasters:next.spellcasters.map(s=>s.name===spells.name?spells:s)},{pool:_,...again}=attuneApparitions(back,{animistAttuned:[stone,groves]})!;
 assert.deepEqual([...again.lores!].map(l=>l.name).sort(),sheet.lores.map(l=>l.name).sort());
 for(const ids of [[stone],[stone,stone],[stone,'nobody'],[stone,groves,ocean]])assert.equal(attuneApparitions(sheet,{animistAttuned:ids}),undefined);
 assert.equal(attuneApparitions(sheet,{animistAttuned:[stone,groves],animistPrimaryId:ocean}),undefined);
 // An older sheet, from before borrowed Lores were recorded.
 const {apparitionLores:__,...older}=start;
 assert.ok(!attuneApparitions(older as CharacterSheet,{animistAttuned:[ocean,battles]})!.lores!.some(l=>l.name==='Volcano Lore'));
 // Relinquish Control keeps the apparition it was learned with.
 const medium=setup('Medium').sheet,[first,second]=medium.animistApparitions!;
 assert.equal(attuneApparitions(medium,{animistAttuned:[first,ocean]}),undefined,'the player names it first');
 const bound={...medium,...attuneApparitions(medium,{animistAttuned:[first,ocean],boundApparitionId:first})};
 assert.equal(bound.boundApparitionId,first);
 assert.equal(attuneApparitions(bound,{animistAttuned:[second,ocean]}),undefined);assert.ok(attuneApparitions(bound,{animistAttuned:[first,second],animistPrimaryId:second}));
 assert.equal(attuneApparitions(bound,{animistAttuned:[ocean,second],boundApparitionId:ocean}),undefined,'it cannot be named again');
 // One invalid character stops the whole save; unchanged ones are left alone.
 assert.equal(collectAttunements([sheet],{[sheet.id]:{animistAttuned:[stone,stone]}}),undefined);
 assert.equal(collectAttunements([sheet],{[sheet.id]:{animistPrimaryId:stone}})!.size,0);
}
// Discomfiting Whispers: whoever starts a turn beside the caster saves or has bad luck on the turn's first attack.
{
 const b=setup('Medium',{primary:'Impostor in Hidden Places'}),known=option(b.caster,'Discomfiting Whispers'),rank=known.defaultRank??known.spell.rank;
 const request=compiledAreaSpellRequest('whispers',{actorId:b.caster.id,optionKey:known.key,rank,actionCost:known.spell.actions as 1},undefined,b.state,known.spell,b.g);
 const done=executeCompiledEffectSpell(initialCombatantSnapshot(b.state),request!,0,b.g,{next:()=>.5},known.spell);
 assert.equal(done.status,'completed',JSON.stringify(done).slice(0,400));
 const running=done.snapshot.state as Combatant[];
 const starts=(natural:number)=>{const r=executeEndTurn(initialCombatantSnapshot(running),endTurnRequest('end'+natural,b.caster.id),{turnOwnerId:b.caster.id,round:1,encounterId:encounter.id,encounterStartSeconds:36000,sizeGeometry:{encounter,tileMap:new Map()},auraGeometry:{encounter,lightSources:[],darknessZones:[]}},0,{next:()=>(natural-.5)/20});
  assert.equal(r.status,'completed');return r.snapshot.state as Combatant[];};
 assert.equal(attackMisfortune(who(starts(20),b.foe.id)),undefined,'a save keeps it away');
 const cursed=starts(1);
 assert.ok(attackMisfortune(who(cursed,b.foe.id)),'a failed save leaves bad luck');
 assert.equal(attackMisfortune(who(cursed,b.caster.id)),undefined);
 // Two dice and the lower one counts; a miss costs void damage by the spell's rank.
 const bites=(state:Combatant[],...dice:number[])=>{let i=0;const g={...b.g,turnOwnerId:b.foe.id},attacker=who(state,b.foe.id);
  const r=dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest('bite'+dice.join(),attacker.id,b.caster.id,attacker.weapons[0].id),0,{encounter,tileMap:new Map(),strike:g},{next:()=>((dice[i++]??10)-.5)/20});
  assert.equal(r.route.route==='resolver'&&r.route.result.status,'completed',JSON.stringify((r.route as {result?:{issues?:unknown}}).result?.issues??r.route).slice(0,500));return r.snapshot.state as Combatant[];};
 const missed=bites(cursed,20,2),wolf=who(missed,b.foe.id);
 assert.equal(who(missed,b.caster.id).currentHp,b.caster.currentHp,'the lower die misses');
 const lost=200-wolf.currentHp;assert.ok(lost>=1&&lost<=6*Math.ceil(rank/2),'void damage: '+lost);
 assert.equal(attackMisfortune(wolf),undefined,'only the first attack');
 const again=bites(missed,20,2);
 assert.ok(who(again,b.caster.id).currentHp<b.caster.currentHp,'the next attack rolls once');
 const lucky=bites(cursed,20,19);
 assert.ok(who(lucky,b.caster.id).currentHp<b.caster.currentHp);assert.equal(who(lucky,b.foe.id).currentHp,200,'a hit costs nothing');
 assert.equal(attackMisfortune(who(lucky,b.foe.id)),undefined);
 // Fortune evens it out: one die, and no harm from the miss.
 const sure=bites(cursed.map(c=>c.id===b.foe.id?{...c,conditions:[...c.conditions,{name:'Sure Strike' as const}]}:c),2,20);
 assert.deepEqual([who(sure,b.foe.id).currentHp,who(sure,b.caster.id).currentHp],[200,b.caster.currentHp]);
 // Undead aren't hurt by void, though the luck is as bad.
 const dead=bites(cursed.map(c=>c.id===b.foe.id?{...c,traits:['undead'],voidHealing:true,currentHp:150}:c),20,2);
 assert.ok(who(dead,b.foe.id).currentHp>=150);
 // A spell attack is an attack roll, too.
 const curse=who(cursed,b.foe.id).conditions.find(c=>c.attackMisfortune)!;
 const caster2=setup('Medium',{primary:'Impostor in Hidden Places'}),spell=buildCastOptions(caster2.caster).find(o=>o.spell.isSpellAttack);
 assert.ok(spell,'an animist knows a spell attack');
 const jinxed=caster2.state.map(c=>c.id===caster2.caster.id?{...c,conditions:[...c.conditions,curse]}:{...c,ac:19});
 let n=0;const dice=[20,2],shot=executeCompiledEffectSpell(initialCombatantSnapshot(jinxed),compiledEffectSpellRequest('shot',{actorId:caster2.caster.id,optionKey:spell.key,rank:spell.defaultRank??spell.spell.rank,actionCost:spell.spell.actions as 2},caster2.foe.id),0,caster2.g,{next:()=>((dice[n++]??10)-.5)/20});
 assert.equal(shot.status,'completed',JSON.stringify(shot).slice(0,500));
 const after=shot.snapshot.state as Combatant[];
 assert.ok(who(after,caster2.caster.id).currentHp<caster2.caster.currentHp,'the failed spell attack hurts its caster');
 assert.equal(who(after,caster2.foe.id).currentHp,200);assert.equal(attackMisfortune(who(after,caster2.caster.id)),undefined);
}

console.log('Animist through level 4: practices, class feats and vessel spells played');
