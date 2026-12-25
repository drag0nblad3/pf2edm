import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveCastChoices,requiresPrimitiveDirectionChoice} from '../src/lib/compendium/primitiveSpellDisplay';
import {buildCastOptions} from '../src/lib/spellcasting';
import {animistApparitions} from '../src/lib/animistApparitions';
import {CIRCLE_OF_SPIRITS,RELINQUISH_CONTROL,ownsPracticeFeat,relinquishedControl} from '../src/lib/animistPractices';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {combatReactionEligible} from '../src/lib/rules/integration/combatReactionDebit';
import {planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {getRecallSkillOptions} from '../src/lib/rules/combat/recallKnowledge';
import {impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {withSpellshape} from '../src/lib/rules/integration/compiledSpellRequests';
import type {SpellshapeChoice} from '../src/lib/rules/integration/spellshapes';
import type {CombatEncounterData,Combatant,ImportedFeat} from '../src/types/pf2e';

// Animist practices, feats and vessel spells, played from builder sheets.
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name.toLowerCase()==='wolf')!;
const apparition=(name:string)=>animistApparitions.find(a=>a.name===name)!.id;
const feat=(name:string):ImportedFeat=>{const row=lookupCompendiumFeat(name)!;return {id:row.sourceId!,publishedFeatSourceId:row.sourceId,name:row.n,category:'Class',level:row.l,summary:'',ruleStatus:'resolved'};};
const encounter:CombatEncounterData={id:'animist-l4',title:'Animist',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',
 enemies:[instantiateCreature({compendiumId:wolf.id,id:'wolf-1',spawnX:2,spawnY:1})]};
function setup(practice:string,options:{feats?:string[];primary?:string;level?:number}={}){
 const draft=createRecommendedDraft('Animist',options.level??4);
 const primary=apparition(options.primary??'Steward of Stone and Fire');
 const sheet=buildCharacterSheetFromDraft({...draft,attachCompanion:false,selectedFeats:[],selectedRank1Spells:['Heal','Command'],animistApparitions:[primary,apparition('Custodian of Groves and Gardens')].filter((id,i,all)=>all.indexOf(id)===i),
  taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='animisticPractice'?{...c,value:practice}:c)});
 const actors=initializeCombatants([sheet],encounter,[]);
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
 if(preview.route!=='resolver'||!preview.result.allowed)return undefined;
 return dispatchCombatAction(start,request,0,b.geometry,{next:()=>roll}).snapshot.state as Combatant[];
}
function cast(b:Board,state:Combatant[],name:string,target:string,actionCost:1|2|3,roll=.5,pool?:string,rank?:number,shape?:SpellshapeChoice,nowSeconds=b.g.nowSeconds){
 const chosen=option(who(state,b.caster.id),name,pool);assert.ok(chosen,name+' is known');
 const choice=requiresPrimitiveDirectionChoice(chosen.spell)?primitiveCastChoices(chosen.spell)![0].key:undefined;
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
 assert.equal(play(b,b.state,request),undefined,'only as the turn begins');
 assert.equal(b.caster.feats!.find(f=>f.name==='Relinquish Control')!.combatActionKey,'custom_active','the practice puts it among the feats to use');
 const begin=(state:Combatant[])=>settleTurnBoundary(state,b.foe.id,1,new Set([b.foe.id]),{sizeGeometry:{encounter,tileMap:new Map()}}).state;
 const begun=begin(b.state).map(c=>c.id===b.caster.id?{...c,actionsRemaining:3}:c);
 const state=play(b,begun,request)!,me=who(state,b.caster.id);
 assert.ok(relinquishedControl(me)&&me.actionsRemaining===3,'a free action');
 assert.equal(play(b,state,request),undefined,'once');
 for(const [kind,ok] of [['basic:step',true],['strike',true],['basic:recall-knowledge',true],['cast-a-spell',true],['basic:sustain',true],[CIRCLE_OF_SPIRITS,true],['basic:stride',false],['ordinary',false],['basic:raise-shield',false],['basic:demoralize',false]] as const)
  assert.equal(!!planCombatActionDebit(state,me.id,1,0,kind),ok,kind);
 assert.ok(!combatReactionEligible({...me,reactionAvailable:true})&&combatReactionEligible({...b.caster,reactionAvailable:true}));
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
console.log('Animist through level 4: practices, class feats and vessel spells played');
