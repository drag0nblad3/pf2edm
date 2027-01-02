import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import {resolveCombatPerceptionCheck,resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {checkDegreeFor} from '../src/lib/rules/combat/unhurriedCheck';
import {demoralizeRequest} from '../src/lib/rules/integration/ordinaryTacticalActions';
import {applyAncestryLevelUp} from '../src/lib/ancestryLevelUp';
import {rankedAncestryInnateCasters} from '../src/lib/ancestryFeatMagic';
import {dailyListChoices} from '../src/lib/ancestryPreparedChoices';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {initiativeActionsFor,SCURRY,SENSE_FOR_TROUBLE} from '../src/lib/rules/integration/initiativeFreeActions';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {checkCreatureLine} from '../src/lib/rules/combat/visibility';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {planSocialCheck} from '../src/lib/rules/integration/nativeSocialChecks';
import {settleEscapeState} from '../src/lib/rules/integration/conditionRecoveryActions';
import {choiceGroups,modeOptions} from '../src/lib/rules/integration/boardMapChoice';
import {openConditionResponses,sinVulnerability} from '../src/lib/rules/integration/conditionResponses';
import {clearCombatConditions,settleCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {createSessionRecoveryActions} from '../src/lib/campaigns/sessionRecovery';
import {noteSunlight,restHealing,sunlightHealing,sunlightImmune,type RestSurroundings} from '../src/lib/campaigns/restHealing';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {newRestClock} from '../src/lib/restTracking';
import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant,CombatEncounterData,ConditionInstance,DailyResources,GridTile,SessionNode,WeaponAttack} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import type {ActionRequest} from '../src/lib/rules/core/contracts';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {availableHands} from '../src/lib/playerEquipmentRules';
import {l4ActionModes,l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {moveActivity,moveActivityLeapRoutes,moveActivityRequest,moveActivityRoutes,moveActivityStrikes,planMoveActivity,type MoveActivitySelection,type MoveKind} from '../src/lib/rules/integration/moveActivities';
import {ordinaryAthleticsAvailable} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {longerTouch,spellshapeRange} from '../src/lib/rules/spellcasting/wizardSpellshape';
import {touchSpellReachBonus} from '../src/lib/ancestryCombatPassives';
import {movementAllowanceFt,computeReachableCells} from '../src/lib/rules/combat/reachability';
import {moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {ordinaryTakeCoverAvailable} from '../src/lib/rules/integration/ordinaryTacticalActions';
import {brute,dice,field,geo,hero,of,strike} from './level5-ancestry.cases';

/** Ancestry feats that share one rule: several moves in one action, longer reach, ground that does not slow you, healing from a rest. */
const lookupSpell=(name:string)=>lookupCompendiumSpell(name)!.sourceId!;
const d20=(n:number)=>(n-.5)/20,id=(name:string)=>lookupCompendiumFeat(name)!.sourceId!;
export const ground=(o:Record<string,Partial<GridTile>>={})=>{const m=new Map<string,GridTile>();for(let x=0;x<12;x++)for(let y=0;y<12;y++)m.set(x+','+y,{x,y,terrain:'open',...o[x+','+y]} as GridTile);return m;};
export const on=(tileMap:Map<string,GridTile>,turn='comb-pc-a',now=1000,round=1)=>{const g=geo(turn,now,round);return {...g,tileMap,strike:{...g.strike,tileMap},movementConsequences:{turnOwnerId:turn,hazardsDisabled:true,encounterLevel:5}} as never as ReturnType<typeof geo>;};
/** One request played to its end; every prompt is declined. */
export function play(party:readonly Combatant[],request:ActionRequest,g=on(ground()),rolls:readonly number[]=[.5]){
 const random=dice(rolls);
 let run=dispatchCombatAction(initialCombatantSnapshot([...party]),request,0,g,random);
 while(run.snapshot.pending)run=resumeCombatAction(run.snapshot,combatPromptDecision(pendingCombatPrompt(run.snapshot)!,null),run.snapshot.revision,g,random) as typeof run;
 const state=run.snapshot.state as Combatant[];
 return {ok:run.snapshot.revision>0,why:JSON.stringify(run.route,(k,v)=>k==='snapshot'?undefined:v).slice(0,700),state,pc:of(state,party[0].id),foe:of(state,brute.id)};
}
export const feat=(party:readonly Combatant[],name:string,o:{mode?:string;target?:string;g?:ReturnType<typeof on>;rolls?:readonly number[]}={})=>play(party,l4ClassFeatRequest('f',party[0].id,id(name),o.target?[o.target]:[],o.mode?{mode:o.mode}:undefined),o.g,o.rolls);
export const did=<T extends {ok:boolean;why:string}>(r:T)=>{assert.ok(r.ok,r.why);return r;};
const again=(c:Combatant)=>({...c,actionsRemaining:3}) as Combatant;
const far={...brute,x:10,y:10} as Combatant;

// Several Strides in one action.
{
 const go=(state:readonly Combatant[],actionId:string,move:MoveKind,to:string,o:Partial<MoveActivitySelection>={},g=on(ground()),rolls?:readonly number[])=>{
  const r=moveActivityRoutes(state,state[0].id,move,g as never,moveActivity(actionId)).find(x=>x.path.at(-1)===to);
  return r?play(state,moveActivityRequest('m',{actorId:state[0].id,actionId,move,path:[...r.path],...(r.stops?{stops:[...r.stops]}:{}),...o}),g,rolls):undefined;
 };
 const reached=(state:readonly Combatant[],actionId:string,move:MoveKind,g=on(ground()))=>new Set(moveActivityRoutes(state,state[0].id,move,g as never,moveActivity(actionId)).map(r=>r.path.at(-1)));
 const bare={weapons:[],heldWeaponHands:{},freeHands:2,speedFt:10,speed:10,x:0,y:0} as Partial<Combatant>;
 const dog=hero('Kholo','Dog Kholo',['Rabid Sprint'],bare),sprint=id('Rabid Sprint');
 const cells=reached([dog,far],sprint,'three-strides');
 assert.deepEqual([cells.has('6,0'),cells.has('7,0')],[true,false],'three Strides of 10 feet');
 const ran=did(go([dog,far],sprint,'three-strides','6,0')!);
 assert.deepEqual([ran.pc.x,ran.pc.actionsRemaining,ran.pc.flourishUsed],[6,1,true]);
 const refuse=(a:Combatant,actionId:string,move:MoveKind,path:string[],o:Partial<MoveActivitySelection>={})=>{const p=planMoveActivity([a,far],{actorId:a.id,actionId,move,path,...o},on(ground()) as never);return p.ok?'':p.reason;};
 assert.match(refuse({...dog,playerHeritage:'Ant Kholo'} as Combatant,sprint,'three-strides',['0,0','1,0'],{stops:[1]}),/dog kholo/);
 assert.match(refuse({...dog,freeHands:1,weapons:[brute.weapons[0]],heldWeaponHands:{maul:1}} as Combatant,sprint,'three-strides',['0,0','1,0'],{stops:[1]}),/both hands/);
 assert.match(refuse(dog,sprint,'three-strides',['0,0','1,0','2,0','3,0'],{stops:[3]}),/not reachable/,'the player’s stops are checked');
 const ape=hero('Awakened Animal','Running Animal',['Wild Stride'],bare),wild=id('Wild Stride');
 assert.deepEqual([reached([ape,far],wild,'two-strides').has('8,0'),reached([ape,far],wild,'two-strides').has('9,0')],[true,false],'twice 20 feet with both hands free');
 const swung=did(go([ape,far],wild,'two-strides','8,0')!).pc;
 assert.deepEqual([swung.x,swung.actionsRemaining,swung.activityGrant],[8,1,undefined],'the Speed goes back');
 // Green Dash needs a plant beside you.
 const leaf=hero('Leshy','Leaf Leshy',['Green Dash'],{...bare,level:9}),dash=id('Green Dash'),brush=on(ground({'0,1':{terrain:'difficult',ancestryTerrainCause:'foliage'}}));
 assert.match(refuse(leaf,dash,'stride',['0,0','1,0']),/tree, shrub or plant/);
 assert.ok(reached([leaf,far],dash,'stride',brush).has('5,0')&&!reached([leaf,far],dash,'stride',brush).has('6,0'),'25 feet');
 const dashed=did(go([leaf,far],dash,'stride','5,0',{},brush)!);
 assert.equal(dashed.pc.actionsRemaining,2);
 assert.ok(!go([again(dashed.pc),far],dash,'stride','7,0',{},on(ground({'5,1':{terrain:'difficult',ancestryTerrainCause:'foliage'}})))!.ok,'once every 10 minutes');
 // Looming Gait: 10 feet of reach, for the Strike only.
 const loom=hero('Bugbear','Towering Bugbear',['Looming Gait'],{x:0,y:0}),gait=id('Looming Gait'),mark={...brute,x:5,y:0} as Combatant;
 const s=(to:string):MoveActivitySelection=>({actorId:loom.id,actionId:gait,move:'stride',path:[...moveActivityRoutes([loom,mark],loom.id,'stride',on(ground()) as never,moveActivity(gait)).find(r=>r.path.at(-1)===to)!.path]});
 assert.deepEqual([moveActivityStrikes([loom,mark],s('3,0'),on(ground()) as never).length,moveActivityStrikes([loom,mark],s('2,0'),on(ground()) as never).length],[1,0]);
 const loomed=did(play([loom,mark],moveActivityRequest('m',{...s('3,0'),strike:{targetId:mark.id,weaponId:'own'}}),on(ground()),[d20(15),.5]));
 assert.ok(loomed.foe.currentHp<mark.currentHp);
 assert.deepEqual([loomed.pc.activityGrant,meleeReachFt(loomed.pc,loomed.pc.weapons[0])],[undefined,5]);
 // Silent Step: Hide where something hides you, or Sneak on.
 const cat=hero('Catfolk','Clawed Catfolk',['Silent Step'],{level:9,skills:{stealth:30},skillRanks:{stealth:8},x:2,y:2} as never),quiet=id('Silent Step');
 const crept=did(go([cat,{...brute,x:9,y:2} as Combatant],quiet,'step','2,3',{},on(ground({'5,2':{terrain:'wall'},'5,3':{terrain:'wall'},'5,4':{terrain:'wall'},'5,1':{terrain:'wall'}})),[d20(15)])!);
 assert.deepEqual([crept.pc.y,crept.pc.actionsRemaining],[3,2]);
 const sneak:MoveActivitySelection={actorId:cat.id,actionId:quiet+':sneak',move:'step-sneak',path:['2,2','2,3']};
 assert.ok(moveActivityLeapRoutes([cat,far],sneak,on(ground()) as never).includes('3,4'));
 // Prompt Pratfall trips a creature three sizes larger on the way.
 const pixie=hero('Sprite','Pixie',['Prompt Pratfall'],{...bare,speedFt:25,speed:25,size:'Small',skills:{athletics:5,performance:25},skillRanks:{athletics:2,performance:6}} as never),prank=id('Prompt Pratfall');
 const big={...brute,size:'Huge',x:2,y:1} as Combatant,path=moveActivityRoutes([pixie,big],pixie.id,'stride',on(ground()) as never,moveActivity(prank)).find(r=>r.path.at(-1)==='4,0')!.path;
 const fell=did(play([pixie,big],moveActivityRequest('m',{actorId:pixie.id,actionId:prank,move:'stride',path:[...path],at:path.indexOf('2,0')>0?path.indexOf('2,0'):1,maneuver:{targetId:big.id,actionId:'basic:trip'}}),on(ground()),[d20(10),.5]));
 assert.ok(fell.foe.conditions.some(c=>c.name==='Prone'),'Performance, where Athletics would miss');
 assert.equal(fell.pc.x,4);
 assert.ok(!play([{...pixie,size:'Tiny'} as Combatant,big],moveActivityRequest('m',{actorId:pixie.id,actionId:prank,move:'stride',path:[...path],at:2,maneuver:{targetId:big.id,actionId:'basic:trip'}})).ok,'four sizes is too many');
 // Water Strider runs over deep water.
 const river=ground(Object.fromEntries([1,2,3].flatMap(x=>Array.from({length:12},(_,y)=>[x+','+y,{terrain:'water'}])))),wet=on(river);
 const strider=hero('Azarketi','River Azarketi',['Water Strider'],{...bare,level:9}),across=id('Water Strider');
 const walked=did(go([{...strider,speedFt:25,speed:25} as Combatant,far],across,'stride','4,0',{},wet)!);
 assert.deepEqual([walked.pc.x,walked.pc.actionsRemaining,walked.pc.activityGrant],[4,1,undefined]);
 assert.ok(reached([strider,far],across+':far','stride',wet).has('6,0'),'three times 10 feet');
}
// A longer reach.
{
 const great={...brute.weapons[0],id:'great',name:'Greataxe',handsRequired:2,attackBonus:15} as WeaponAttack,two={weapons:[great],heldWeaponHands:{great:2},freeHands:0} as Partial<Combatant>;
 const near=(x:number)=>({...brute,x,y:3}) as Combatant;
 const hit=(pc:Combatant,foe:Combatant,weaponId:string)=>play([pc,foe],strikeRequest('s',pc.id,foe.id,weaponId),on(ground()),[d20(15),.5]);
 const giant=hero('Jotunborn','Warder Jotunborn',["Jotun's Battle Stance"],two),stance=did(feat([giant,near(5)],"Jotun's Battle Stance")).pc;
 assert.ok(!hit(giant,near(5),'great').ok&&hit(stance,near(5),'great').ok);
 assert.equal(meleeReachFt(stance,{...great,traits:['reach'],reachFt:10}),10,'nothing for a weapon with reach');
 // Towering Presence.
 const fiend=hero('Human','Nephilim',['Towering Presence']),tower=did(feat([fiend,near(8)],'Towering Presence'));
 assert.deepEqual([tower.pc.size,meleeReachFt(tower.pc,tower.pc.weapons[0])],['Large',10]);
 assert.equal(getEffectiveAC(tower.pc,null,[tower.pc],new Map()).ac-getEffectiveAC(fiend,null,[fiend],new Map()).ac,-1,'clumsy 1');
 assert.ok(!feat([again({...tower.pc,size:'Medium',conditions:[]} as Combatant),near(8)],'Towering Presence').ok,'once an hour');
 const g=on(ground()),later=settleTurnBoundary([{...tower.pc,initiative:20} as Combatant,{...near(8),initiative:10} as Combatant],near(8).id,1,new Set([near(8).id]),{sizeGeometry:{encounter:field,tileMap:g.tileMap},auraGeometry:{encounter:field,lightSources:[],darknessZones:[]},encounterId:'field'});
 assert.equal(of(later.state,fiend.id).size,fiend.size,'gone as your next turn begins');
 // Greater Transformation.
 const oni=hero('Human','Hungerseed',['Oni Form','Greater Transformation'],{level:9}),grown={...oni,size:'Large',conditions:[{name:'Oni Form'}]} as Combatant;
 assert.deepEqual([meleeReachFt(oni,oni.weapons[0]),meleeReachFt(grown,grown.weapons[0]),meleeReachFt({...grown,feats:grown.feats!.slice(0,1)},grown.weapons[0])],[5,10,5]);
 // Mutate Weapon.
 const tail={...brute.weapons[0],id:'zi84Xt4dTsLeJ3uD-tail',name:'Tail',attackBonus:15,traits:['unarmed'],damageDice:1,damageBonus:0} as WeaponAttack;
 const warped=hero('Fleshwarp','Mutated Fleshwarp',['Mutate Weapon','Living Weapon'],{weapons:[tail],heldWeaponHands:{},freeHands:2});
 assert.equal(l4ActionModes([warped,near(5)],warped.id,id('Mutate Weapon'),undefined,on(ground()).strike as never).length,2);
 const long=did(feat([warped,near(5)],'Mutate Weapon',{mode:tail.id+':reach'})).pc,sharp=did(feat([warped,near(5)],'Mutate Weapon',{mode:tail.id+':attack'})).pc;
 const hurt=(pc:Combatant,x:number,roll=.99)=>{const r=play([pc,near(x)],strikeRequest('s',pc.id,brute.id,tail.id),on(ground()),[d20(5),roll]);return r.ok?brute.currentHp-r.foe.currentHp:undefined;};
 assert.deepEqual([hurt(warped,4),hurt(long,4),hurt(long,5),hurt(sharp,5)],[6,8,8,undefined]);
 assert.equal(l4ActionModes([{...warped,weapons:brute.weapons} as Combatant,near(5)],warped.id,id('Mutate Weapon'),undefined,on(ground()).strike as never).length,0);
 // Well-Armed.
 const bones=hero('Skeleton','Sturdy Skeleton',['Well-Armed']),arm=did(feat([bones,near(5)],'Well-Armed',{mode:'own'})).pc;
 assert.deepEqual([availableHands(bones),availableHands(arm),meleeReachFt(arm,arm.weapons[0])],[1,0,10]);
 const exposed=(pc:Combatant,x:number)=>isOffGuardAgainst(near(x),pc,[pc,near(x)],true,pc.weapons[0]).offGuard;
 assert.deepEqual([exposed(arm,5),exposed(arm,4)],[true,false],'only whoever was out of reach');
 const struck=did(hit(arm,near(5),'own')).pc;
 assert.deepEqual([exposed(struck,5),exposed(again(did(hit(again(struck),near(5),'own')).pc),5)],[true,false],'for the very next action');
 const back=did(feat([again(struck),near(5)],'Well-Armed',{mode:'back'})).pc;
 assert.deepEqual([availableHands(back),meleeReachFt(back,back.weapons[0])],[1,5]);
 assert.ok(!feat([{...bones,freeHands:0,heldWeaponHands:{own:1,great:1},weapons:[...bones.weapons,great]} as Combatant,near(5)],'Well-Armed',{mode:'own'}).ok,'the other arm must be free');
 // Long Tongue and Tongue Tether.
 const frog=(feats:string[])=>hero('Tripkee','Snaptongue Tripkee',feats,{...two,level:9,skills:{athletics:20},skillRanks:{athletics:6}} as never),trips=(c:Combatant,x:number)=>ordinaryAthleticsAvailable([c,near(x)],c.id,brute.id,'trip',false,on(ground()).strike as never);
 assert.deepEqual([frog([]),frog(['Tongue Tether']),frog(['Tongue Tether','Long Tongue'])].map(c=>[trips(c,4),trips(c,5)]),[[false,false],[true,false],[true,true]]);
 const heal={id:'h',name:'Heal',rangeFt:30,targetType:'singleAlly',traits:[]} as never;
 const bonus=touchSpellReachBonus(frog(['Long Tongue']));
 assert.deepEqual([bonus,spellshapeRange(heal,1,false,bonus),spellshapeRange(heal,2,false,bonus),longerTouch(heal,1,bonus)],[5,10,30,{...(heal as object),rangeFt:10}]);
}

// Ground that does not slow you.
{
 const costs=(c:Combatant,tile:Partial<GridTile>,mode:'stride'|'step'|'swim'='stride',others:readonly Combatant[]=[far],all=false)=>{
  const at=ground(all?Object.fromEntries(Array.from({length:12},(_,x)=>x).flatMap(x=>Array.from({length:12},(_,y)=>[x+','+y,tile]))):{'4,3':tile});
  return computeReachableCells(c,field,at,[c,...others],mode).get('4,3')?.cost;
 };
 const mud={terrain:'difficult',movementTerrainCause:'mud'} as const,rubble={terrain:'difficult',movementTerrainCause:'rubble',ancestryTerrainCause:'stone'} as const,bog={terrain:'difficult',ancestryTerrainCause:'bog'} as const,pool={terrain:'water',shallowWater:true} as const;
 const nymph=hero('Nymph','Dryad Nymph',['Outrun'],{level:9}),dancer=hero('Azarketi','River Azarketi',['Water Dancer'],{level:9}),carp=hero('Athamaru','Coral Athamaru',['Skilled Swimmer']),siren=hero('Merfolk','Sirenic Merfolk',['Fishblooded']);
 assert.deepEqual([mud,rubble,bog].map(t=>[nymph,dancer,carp].map(c=>costs(c,t))),[[5,10,10],[10,10,10],[5,5,10]]);
 assert.deepEqual([nymph,dancer,carp,siren].map(c=>costs(c,pool)),[10,5,5,5],'wading');
 assert.equal(costs({...nymph,feats:[]} as Combatant,mud),10);
 const spell=(sourceId:string,by:Combatant=far)=>({...by,temporaryTerrain:[{id:'t',sourceId,originId:by.id,encounterId:'field',cells:[{x:4,y:3,elevationFt:0}],difficult:true,duration:{kind:'turns',actorId:by.id,boundary:'start',remaining:5}}]}) as unknown as Combatant;
 const vines=spell(lookupSpell('Entangling Flora')),grease=spell(lookupSpell('Grease'));
 assert.deepEqual([vines,grease].map(z=>costs(nymph,{terrain:'open'},'stride',[z])),[5,10],'magic that shares the dryad’s traits');
 // Briar Battler takes cover in the briars.
 const scout=hero('Kobold','Cavernstalker Kobold',['Briar Battler'],{level:9}),hides=(c:Combatant,tile:Partial<GridTile>)=>ordinaryTakeCoverAvailable([c,far],c.id,on(ground({'3,3':tile})).strike as never);
 assert.deepEqual([hides(scout,mud),hides(scout,{}),hides({...scout,feats:[]} as Combatant,mud)],[true,false,false]);
 // Don't Stop Dancing.
 const faun=hero('Human','Faun',["Don't Stop Dancing"],{level:9}),friend={...hero('Human','Skilled Human',[]),id:'comb-pc-b',name:'Bo',x:3,y:5} as Combatant;
 const danced=did(feat([faun,friend,far],"Don't Stop Dancing",{target:friend.id})),light=of(danced.state,friend.id);
 assert.equal(movementAllowanceFt(light,danced.state,'stride'),movementAllowanceFt(friend,[friend],'stride'),'no faster');
 const through=(c:Combatant)=>computeReachableCells(c,field,ground({'4,5':mud}),[c,far],'stride').get('4,5')?.cost;
 assert.deepEqual([through(friend),through(light)],[10,5]);
 const over=settleTurnBoundary([{...light,initiative:20},{...far,initiative:15},{...of(danced.state,faun.id),initiative:10}] as Combatant[],far.id,1,new Set([far.id]),{sizeGeometry:{encounter:field,tileMap:ground()},encounterId:'field'}).state;
 assert.deepEqual([light,of(over,friend.id)].map(c=>c.conditions.length),[1,0],'until the start of your next turn');
 assert.ok(!feat([again(danced.pc),friend,far],"Don't Stop Dancing",{target:friend.id}).ok,'once a day');
 // Treacherous Earth: the corner is the player's.
 const oread=hero('Human','Oread',['Treacherous Earth']);
 assert.equal(l4ActionModes([oread,far],oread.id,id('Treacherous Earth'),undefined,on(ground()).strike as never).length,4);
 assert.ok(!feat([oread,far],'Treacherous Earth').ok,'no corner is picked for you');
 const g=on(ground()),random=dice([.5]),cracked=dispatchCombatAction(initialCombatantSnapshot([oread,far]),l4ClassFeatRequest('f',oread.id,id('Treacherous Earth'),[],{mode:'se'}),0,g,random),laid=of(cracked.snapshot.state,oread.id);
 assert.deepEqual(laid.temporaryTerrain?.map(t=>t.cells.map(c=>c.x+','+c.y)),[['3,3','4,3','3,4','4,4']]);
 const receipts=(r:typeof cracked)=>{assert.ok(r.route.route==='resolver'&&'receipt' in r.route.result);return [r.route.result.receipt as never];};
 validateCombatTerrainHistory(cracked.snapshot.state,receipts(cracked),field);
 assert.equal(computeReachableCells({...friend,x:5,y:3},field,g.tileMap,[...cracked.snapshot.state,{...friend,x:5,y:3}] as Combatant[],'stride').get('4,3')?.cost,10);
 assert.ok(!feat([again(laid),far],'Treacherous Earth',{mode:'nw'}).ok,'every 10 minutes');
 // Flowering Path: what you leave, not where you stop.
 const tree=hero('Human','Ardande',['Flowering Path'],{level:9}),bloom=did(feat([tree,far],'Flowering Path')).pc;
 assert.equal(bloom.actionsRemaining,1);
 const walked=dispatchCombatAction(initialCombatantSnapshot([bloom,far]),moveRequest('w',bloom.id,'stride',5,3,['3,3','4,3','5,3']),0,on(ground()),dice([.5]));
 assert.deepEqual(of(walked.snapshot.state,bloom.id).temporaryTerrain?.map(t=>t.cells.map(c=>c.x+','+c.y)),[['3,3','4,3']]);
 validateCombatTerrainHistory(walked.snapshot.state,receipts(walked),field);
}

// Healing from a ten-minute rest: each feat in its own surroundings, on top of Treat Wounds.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',9));
 const hero=(id:string,ancestry:string,feats:[string,string][],extra:Partial<CharacterSheet>={}):CharacterSheet=>({...base,id,name:id,ancestry,heritage:'',ancestryTraits:undefined,daily:undefined,attributes:{...base.attributes,con:3},
  feats:feats.map(([source,name])=>({id:source,publishedFeatSourceId:source,name,category:'Ancestry',level:9,summary:'',ruleStatus:'automated'})) as CharacterSheet['feats'],...extra});
 const surki=hero('surki','Surki',[['feats:LrPfGV6snjCrZ4h2','Nodal Healing']]),leshy=hero('leshy','Leshy',[['feats:velPTcpjLXPnaYrm','Solar Rejuvenation']]),
  azarketi=hero('azarketi','Azarketi',[['feats:zpQEOqMDoujexNfA','Replenishing Hydration']]),conrasu=hero('conrasu','Conrasu',[],{heritage:'Rite of Light'}),plain=hero('plain','Human',[]);
 const party=[surki,leshy,azarketi,conrasu,plain];
 const recovery=(heroes:CharacterSheet[],hp:Record<string,number>,restSurroundings:RestSurroundings[]=[],now=0)=>{
  type Update<T>=T|((old:T)=>T);
  const cell=<T,>(value:T)=>({read:()=>value,set:(f:Update<T>)=>{value=typeof f==='function'?(f as (old:T)=>T)(value):f;}});
  const noop=()=>{},health=cell(hp),daily=cell<Record<string,DailyResources>>({}),clock=cell(newRestClock()),log=cell<string[]>([]),conditions=cell<Record<string,ConditionInstance[]>>({});
  const actions=()=>createSessionRecoveryActions({party:heroes,currentNode:{id:'rest',type:'exploration',restAvailability:'short_only'} as SessionNode,restClock:clock.read(),setRestClock:clock.set,campaignNowSeconds:now+clock.read().totalMinutes*60,restSurroundings,
   shortRestsAtNode:{},partyHp:health.read(),setPartyHp:health.set,partyFocus:{},partyDaily:daily.read(),setPartyDaily:daily.set,partyConditions:conditions.read(),setPartyConditions:conditions.set,partyShieldHp:{},partyCasters:{},
   setPartyFocus:noop,setPartyShieldHp:noop,setPartyCasters:noop,setShortRestsAtNode:noop,setBattleMedicineImmunity:noop,setRecoveryLog:log.set,setConfirmDailyRest:noop,setDailyPrep:noop});
  return {actions,health,daily,clock,log,conditions};
 };
 const hurt=()=>Object.fromEntries(party.map(p=>[p.id,10])),healedBy=(where:RestSurroundings[])=>{const r=recovery(party,hurt(),where);r.actions().handleShortRest();return party.map(p=>r.health.read()[p.id]-10);};
 // Constitution 3 × half of level 9.
 assert.deepEqual(healedBy([]),[12,0,0,0,0]);
 assert.deepEqual(healedBy(['sun']),[12,12,0,0,0]);
 assert.deepEqual(healedBy(['water']),[12,0,12,0,0]);
 const near=recovery([surki],{surki:surki.maxHp-4});near.actions().handleShortRest();assert.equal(near.health.read().surki,surki.maxHp);
 const down=recovery([surki],{surki:0});down.actions().handleShortRest();assert.equal(down.health.read().surki,0,'an unconscious hero is not resting');
 assert.equal(restHealing(hero('undying','Gnome',[['feats:7vUOlVqjheZV0Nmc','Vivacious Conduit']],{ancestryTraits:['undead']})).amount,0,'vitality does not mend the undead');

 // Sunlight Healing: 5d8 at level 9, once a day for each patient, and 9d8 with Ceremony of Sunlight.
 assert.equal(sunlightHealing(conrasu)?.formula,'5d8');
 assert.equal(sunlightHealing({...conrasu,level:1})?.formula,'1d8');
 const ceremony=hero('ceremony','Conrasu',[['feats:ZwvSiuFFsyNGJiB3','Ceremony of Sunlight']]);
 assert.equal(sunlightHealing(ceremony)?.formula,'9d8');
 assert.equal(sunlightHealing(plain),undefined);
 const sun=recovery(party,hurt());
 sun.actions().handleSunlightHealing('conrasu');
 const first=sun.health.read().conrasu;
 assert.ok(first>=15&&first<=50);
 assert.deepEqual([sun.health.read().surki,sun.clock.read().totalMinutes],[22,10],'the others rest meanwhile');
 sun.actions().handleSunlightHealing('conrasu');
 assert.deepEqual([sun.health.read().conrasu,sun.clock.read().totalMinutes],[first,10],'immune for a day, and no time passes');
 sun.actions().handleSunlightHealing('conrasu','plain');
 assert.ok(sun.health.read().plain>=15,'Rite of Light mends an ally, who keeps their own immunity');
 const alone=recovery([ceremony,plain],{ceremony:10,plain:10});
 alone.actions().handleSunlightHealing('ceremony','plain');
 assert.equal(alone.health.read().plain,10,'only Rite of Light reaches an ally');
 const tomorrow=refreshDailyResources(conrasu,sun.daily.read().conrasu);
 assert.deepEqual([sunlightImmune(tomorrow,86399),sunlightImmune(tomorrow,86400)],[true,false],'a night does not shorten the day');
 const untimed=noteSunlight(undefined,undefined);
 assert.deepEqual([sunlightImmune(untimed,undefined),sunlightImmune(refreshDailyResources(conrasu,untimed),undefined)],[true,false]);
}

// A DC 17 flat check against a condition as it is gained: the owner chooses to roll.
{
 const open=(s:readonly Combatant[])=>openConditionResponses(s,{encounterId:'field',round:1,nowSeconds:1000});
 const answer=(s:readonly Combatant[],mode:string,roll:number)=>{const [o]=open(s);assert.ok(o,'something to answer');return of(did(play(s,l4ClassFeatRequest('a',o.actorId,o.actionId,[],{mode}),on(ground()),[d20(roll)])).state,o.actorId);};
 const gain=(c:Combatant,name:'Doomed'|'Drained'|'Fascinated'|'Stupefied'|'Frightened',value:number)=>settleCombatConditionGrants([c,far],c.id,[{name,value}],{sourceId:far.id,applicationId:name+value});
 const shown=(c:Combatant)=>c.conditions.map(k=>[k.name,k.value]);
 const cat=hero('Catfolk','Clawed Catfolk',['Evade Doom'],{level:9}),doomed=gain(cat,'Doomed',1);
 assert.deepEqual(shown(of(doomed,cat.id)),[['Doomed',1]]);
 assert.deepEqual([shown(answer(doomed,'use',17)),shown(answer(doomed,'use',16)),shown(answer(doomed,'skip',20))],[[],[['Doomed',1]],[['Doomed',1]]]);
 const worse=gain(answer(doomed,'skip',20),'Doomed',2);
 assert.deepEqual(shown(answer(worse,'use',17)),[['Doomed',1]],'only the new part is avoided');
 assert.equal(open(gain(cat,'Drained',1)).length,0);
 const horned=hero('Kashrishi','Trogloshi',['Fortified Mind'],{level:9});
 assert.deepEqual(shown(answer(gain(horned,'Stupefied',2),'use',17)),[]);
 assert.deepEqual(shown(answer(gain(horned,'Fascinated',1),'use',17)),[]);
 const stout={...hero('Hobgoblin','Elfbane Hobgoblin',['Vigorous Health']),maxHp:60,currentHp:50} as Combatant,bled=gain(stout,'Drained',2);
 assert.ok(of(bled,stout.id).currentHp<50);
 const whole=answer(bled,'use',17);
 assert.deepEqual([shown(whole),whole.currentHp],[[],50],'and the Hit Points were never lost');
 const spent=answer(bled,'use',5);
 assert.deepEqual([shown(spent),spent.currentHp],[[['Drained',2]],of(bled,stout.id).currentHp]);
}

// Goblin Scuttle becomes a Stride of half Speed with Skittering Scuttle, away from foes who would answer it.
{
 const friend=hero('Human','Skilled Human',[],{id:'comb-pc-b',sourceCharacterId:'b',name:'Bo',x:8,y:3,weapons:[]});
 const squares=(goblin:Combatant,foe:Combatant)=>{
  const g=on(ground(),friend.id),run=dispatchCombatAction(initialCombatantSnapshot([goblin,friend,foe]),moveRequest('walk',friend.id,'stride',4,3),0,g,dice([.5]));
  return {run,g,labels:run.snapshot.pending?pendingCombatPrompt(run.snapshot)!.choices.filter(c=>c.label.startsWith('Goblin Scuttle')):[]};
 };
 const quick=hero('Goblin','Snow Goblin',['Goblin Scuttle','Skittering Scuttle'],{level:9,weapons:[],speed:25} as never),slow={...quick,feats:quick.feats!.slice(0,1)} as Combatant;
 const at=(c:{id:string})=>{const [,,x,y]=JSON.parse(c.id);return Math.max(Math.abs(x-3),Math.abs(y-3));};
 assert.equal(Math.max(...squares(slow,far).labels.map(at)),1);
 const swift=squares(quick,far);
 assert.equal(Math.max(...swift.labels.map(at)),2,'half of 25 feet');
 const two=swift.labels.find(c=>at(c)===2)!,ran=resumeCombatAction(swift.run.snapshot,combatPromptDecision(pendingCombatPrompt(swift.run.snapshot)!,two.id),swift.run.snapshot.revision,swift.g,dice([.5]));
 const [,,x,y]=JSON.parse(two.id),moved=of(ran.snapshot.state as Combatant[],quick.id);
 assert.deepEqual([moved.x,moved.y,moved.reactionAvailable],[x,y,false]);
}

// Tikling Bird Twirl: a melee critical hit, then a Step or a Stride; the map shows one kind at a time.
{
 const bull=hero('Sarangay','Rhinoceros Sarangay',['Tikling Bird Twirl']),near={...brute,x:4,y:3} as Combatant;
 const open=(s:readonly Combatant[])=>openConditionResponses(s,{encounterId:'field',round:1,nowSeconds:1000}).map(o=>o.name);
 const hit=(n:number,foe=near)=>did(play([bull,foe],strikeRequest('h',bull.id,brute.id,'own'),on(ground()),[d20(n),.5])).state;
 const twirl=hit(20);
 assert.deepEqual(open(twirl),['Tikling Bird Twirl']);
 assert.deepEqual(open(hit(10,{...near,ac:22} as Combatant)),[],'an ordinary hit is not enough');
 const source=id('Tikling Bird Twirl'),modes=l4ActionModes(twirl,bull.id,source,undefined,on(ground()).strike);
 assert.deepEqual(choiceGroups(modeOptions(modes,'x')),['Step','Stride']);
 const go=(mode:string)=>of(did(play(twirl,l4ClassFeatRequest('a',bull.id,source,[],{mode}))).state,bull.id);
 const ran=go('stride:0,3'),stepped=go('step:2,3'),stayed=go('skip');
 assert.deepEqual([[ran.x,ran.reactionAvailable],[stepped.x,stepped.reactionAvailable],[stayed.x,stayed.reactionAvailable]],[[0,false],[2,false],[3,true]]);
 const bow={...bull,weapons:[{...bull.weapons[0],isRanged:true,rangeIncrementFt:60}]} as Combatant;
 assert.deepEqual(open(did(play([bow,{...near,x:6} as Combatant],strikeRequest('h',bow.id,brute.id,'own'),on(ground()),[d20(20),.5])).state),[],'not from a ranged Strike');
}

// Hallucinogenic Ink: the same spray, and a Will save against fear.
{
 const mer=hero('Merfolk','Cecaelia Merfolk',['Spray Ink','Hallucinogenic Ink'],{level:9});
 const seen=strike([mer],undefined,[.95]);
 assert.ok(seen.offered.some(l=>l.startsWith('Hallucinogenic Ink'))&&!seen.offered.some(l=>l.startsWith('Spray Ink')),seen.offered.join());
 const fear=(roll:number)=>{const r=strike([mer],'Hallucinogenic Ink',[.95,d20(roll)],{foe:{saves:{fortitude:0,reflex:0,will:10}}});return r.foe.conditions.map(c=>[c.name,c.value]);};
 assert.deepEqual([fear(1),fear(8),fear(19)],[[['Dazzled',undefined],['Frightened',2]],[['Dazzled',undefined],['Frightened',1]],[['Dazzled',undefined]]]);
 assert.ok(strike([{...mer,feats:mer.feats!.slice(0,1)} as Combatant],undefined,[.95]).offered.some(l=>l.startsWith('Spray Ink')));
}

// Stranglehold: twice your Strength, no roll, and a hoarse whisper while the hold lasts.
{
 const bear=hero('Goblin','Snow Goblin',['Stranglehold'],{level:9,playerAncestry:'Bugbear',playerHeritage:'Grabbing Bugbear'}),near={...brute,x:4,y:3} as Combatant;
 const held=settleCombatConditionGrants([bear,near],near.id,[{name:'Grabbed',sourceId:bear.id,combatGrabHold:true}]);
 const choked=did(feat(held,'Stranglehold',{target:near.id}));
 assert.equal(near.currentHp-choked.foe.currentHp,8);
 assert.ok(choked.foe.conditions.some(c=>c.name==='Strangled'));
 assert.deepEqual([choked.pc.attacksThisTurn,choked.pc.actionsRemaining],[1,2]);
 assert.ok(!feat([again(choked.pc),choked.foe],'Stranglehold',{target:near.id}).ok,'once per round');
 assert.ok(!feat([bear,near],'Stranglehold',{target:near.id}).ok,'you must hold it');
 const freed=settleEscapeState(choked.state,near.id,choked.foe.conditions.find(c=>c.name==='Grabbed')!,'success',{encounter:field,tileMap:ground()},{skill:'athletics',creatureId:bear.id});
 assert.ok(!of(freed,near.id).conditions.some(c=>c.name==='Strangled'),'until it Escapes');
}

// Incredible Improvisation: +4, once a day, waiting for a check in an untrained skill.
{
 const wit=hero('Human','Skilled Human',['Incredible Improvisation'],{level:9,skills:{intimidation:12,athletics:20},skillRanks:{intimidation:0,athletics:4}} as never),near={...brute,x:4,y:3} as Combatant;
 const inspired=did(feat([wit,near],'Incredible Improvisation'));
 assert.deepEqual([inspired.pc.actionsRemaining,inspired.pc.reactionAvailable],[3,true]);
 const scare=(a:Combatant)=>planSocialCheck([a,near],a,near,'demoralize',{},on(ground()).strike)!.modifier;
 assert.equal(scare(inspired.pc)-scare(wit),4);
 const act=(a:Combatant,actionId:string)=>did(play([a,near],{id:'c',actorId:a.id,actionId,targetIds:[near.id]},on(ground()),[.5])).pc;
 const waits=(a:Combatant)=>a.conditions.some(c=>c.name==='Brilliant Improvisation');
 const tripped=act(inspired.pc,'basic:trip');
 assert.ok(waits(tripped),'a trained check does not use it up');
 assert.ok(!waits(act(tripped,'basic:demoralize')),'spent on the untrained one');
 assert.ok(!feat([{...inspired.pc,conditions:[]} as Combatant,near],'Incredible Improvisation').ok,'once per day');
 assert.ok(!feat([{...wit,skillRanks:{intimidation:2,athletics:4}} as Combatant,near],'Incredible Improvisation').ok,'only for someone untrained in something');
}

// Agonizing Rebuke: mental damage as each of its turns starts, while it is frightened and near.
{
 const hob=hero('Hobgoblin','Elfbane Hobgoblin',['Agonizing Rebuke'],{initiative:20} as never),near={...brute,x:4,y:3,initiative:10} as Combatant;
 const shouted=did(play([hob,near],{id:'d',actorId:hob.id,actionId:'basic:demoralize',targetIds:[near.id]},on(ground()),[d20(19)]));
 const marked=(c:Combatant)=>c.conditions.filter(k=>k.name==='Agonizing Rebuke').map(k=>k.damageFormula);
 assert.deepEqual(marked(shouted.foe),['1d4']);
 const turn=(state:readonly Combatant[])=>{
  const g={turnOwnerId:hob.id,round:1,encounterId:'field',encounterStartSeconds:600,sizeGeometry:{encounter:field,tileMap:ground()},auraGeometry:{encounter:field,tileMap:ground()}};
  const r=executeEndTurn(initialCombatantSnapshot([...state]),endTurnRequest('t',hob.id),g as never,0,{next:()=>.99});
  assert.equal(r.status,'completed');
  return of(r.snapshot.state,near.id);
 };
 assert.equal(near.currentHp-turn(shouted.state).currentHp,4);
 const away=turn(shouted.state.map(c=>c.id===near.id?{...c,x:11,y:11}:c));
 assert.deepEqual([near.currentHp-away.currentHp,marked(away)],[0,[]],'it ends beyond 30 feet');
 assert.deepEqual(marked(of(clearCombatConditions(shouted.state,near.id,['Frightened']),near.id)),[],'and with the fear');
 const expert={...hob,skillRanks:{intimidation:8}} as Combatant;
 assert.deepEqual(marked(did(play([expert,near],{id:'d',actorId:hob.id,actionId:'basic:demoralize',targetIds:[near.id]},on(ground()),[d20(19)])).foe),['3d4']);
}

// Start of a fight: free actions chosen before initiative, played before anyone acts.
{
 const built=(ancestryName:string,heritageName:string,names:readonly string[],level:number)=>{
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',level),ancestryName,heritageName,selectedFeats:[]});
  return {...sheet,feats:[...sheet.feats.filter(f=>f.category!=='Ancestry'),...names.map(n=>({...classifyImportedFeat(n,'Ancestry',lookupCompendiumFeat(n)!.l),slot:'Ancestry'}))]} as CharacterSheet;
 };
 // A hero at 2,6 with a crate at 4,6 between it and the brute at 9,6; a wall far behind.
 const camp={...field,pcSpawns:[{x:2,y:6}],enemies:[{...field.enemies[0],spawnX:9,spawnY:6}],terrainTiles:[{x:4,y:6,terrain:'cover'}]} as unknown as CombatEncounterData;
 const begin=(pc:CharacterSheet,entries:string[],encounter=camp,rolls:readonly number[]=[d20(10)])=>{
  const r=initializeEncounterWithExploration([pc],encounter,[],'none',[],dice(rolls),[],undefined,entries);
  return {...r,pc:r.combatants.find(c=>c.id==='comb-pc-'+pc.id)!,foe:r.combatants.find(c=>c.side==='enemy')!,log:r.explorationLogs.map(l=>l.summary+': '+l.detail).join('\n')};
 };
 const offered=(pc:CharacterSheet)=>initiativeActionsFor([pc]).map(a=>a.profile.key);

 for(const [ancestry,heritage,name] of [['Awakened Animal','Running Animal','Scurry!'],['Gremlin','Mitflit Gremlin','Scurry! (Gremlin)']] as const){
  const pc=built(ancestry,heritage,[name],5),pick=(want:string,encounter=camp)=>begin(pc,[SCURRY+':'+pc.id+'@'+want],encounter);
  assert.ok(offered(pc).includes(SCURRY),name);
  assert.ok(!offered({...pc,feats:[]}).includes(SCURRY),name);
  const still=begin(pc,[]);
  assert.deepEqual([still.pc.x,still.pc.y],[2,6],'nothing moves unless the player asks');
  for(const want of ['shelter','near','away','close']){
   const {pc:moved,foe:seen,log}=pick(want),line=checkCreatureLine(seen,moved,buildTileMap(camp.terrainTiles));
   assert.ok(moved.x!==2||moved.y!==6,want+log);
   assert.ok(line.blocked||line.coverBonus>=2,want+' ends in cover');
   assert.match(log,/Scurry!: Moves \d+ feet into cover from Brute/);
   assert.equal(moved.actionsRemaining,still.pc.actionsRemaining,'free');
  }
  const gap=(want:string)=>{const r=pick(want);return Math.abs(r.pc.x-r.foe.x);};
  assert.ok(gap('away')>gap('close'));
  const bare=pick('near',{...camp,terrainTiles:[]});
  assert.deepEqual([bare.pc.x,bare.pc.y],[2,6],'not without cover');
  assert.match(bare.log,/Not used: no cover within reach/);
  const walled=pick('near',{...camp,terrainTiles:Array.from({length:12},(_,y)=>({x:6,y,terrain:'wall'}))} as unknown as CombatEncounterData);
  assert.match(walled.log,/Not used: no enemy in sight/);
  const held=pick('near',{...camp,partyStartingConditions:{[pc.id]:[{name:'Immobilized'}]}} as unknown as CombatEncounterData);
  assert.deepEqual([held.pc.x,held.pc.y],[2,6],'an immobilized hero stays put');
  const hazard=pick('near',{...camp,terrainTiles:[...camp.terrainTiles,...[5,6,7].map(y=>({x:3,y,terrain:'hazard'}))]} as unknown as CombatEncounterData);
  assert.notEqual(hazard.pc.x,3,'never into a hazard');
  // Whoever started unseen gives that away by running.
  const sneaky=begin({...pc,explorationActivity:'Avoid Notice'} as CharacterSheet,[SCURRY+':'+pc.id+'@near'],camp,[d20(20),d20(1)]);
  assert.ok(!sneaky.pc.conditions.some(c=>c.name==='Hidden'||c.name==='Undetected'),sneaky.log);
 }

 // Recognize Ambush: any weapon, without spending an action; only one trigger answer per hero.
 {
  const sheet=built('Hobgoblin','Elfbane Hobgoblin',['Recognize Ambush'],5),arm=(id:string,name:string,hands:number)=>({...sheet.weapons[0],id,name,handsRequired:hands,traits:[]}) as CharacterSheet['weapons'][number];
  const pc={...sheet,shield:undefined,weapons:[arm('sword','Longsword',1),arm('axe','Hatchet',1),arm('pole','Glaive',2)]} as CharacterSheet;
  const draws=(w:string)=>begin(pc,['recognize-ambush:'+pc.id+'@'+w]),before=begin(pc,[]).pc;
  assert.ok(offered(pc).includes('recognize-ambush'));
  assert.ok(!offered({...pc,feats:[]}).includes('recognize-ambush'));
  assert.ok(!before.heldWeaponHands?.pole);
  const pole=draws('pole');
  assert.deepEqual(pole.pc.heldWeaponHands,{pole:2},'the others go back');
  assert.deepEqual([pole.pc.freeHands,pole.pc.actionsRemaining],[0,before.actionsRemaining]);
  assert.match(pole.log,/Recognize Ambush: Free initiative draw: Glaive/);
  const shielded={...pc,shield:{...sheet.shield,name:'Steel Shield',acBonus:2,hardness:5,hp:20,maxHp:20}} as CharacterSheet;
  const guard=begin(shielded,['recognize-ambush:'+pc.id+'@axe']).pc;
  assert.ok(guard.heldWeaponHands?.axe&&guard.shieldHeld,'a shield stays up');
  assert.match(begin(shielded,['recognize-ambush:'+pc.id+'@pole']).log,/Recognize Ambush: Not used: No free hand/);
 }

 // Sense for Trouble: Cat's Luck on initiative, the higher die, once a day, and only when it rerolls.
 {
  const cat=built('Catfolk','Clawed Catfolk',["Cat's Luck",'Sense for Trouble'],9),entry=(limit:string)=>[SENSE_FOR_TROUBLE+':'+cat.id+'@'+limit];
  const roll=(limit:string,...dies:number[])=>{const r=begin(cat,entry(limit),camp,dies.map(d20));return [r.initiativeObservations[0].die,r.pc.daily?.ancestryUses?.includes("Cat's Luck")??false];};
  assert.ok(offered(cat).includes(SENSE_FOR_TROUBLE));
  assert.deepEqual([roll('5',4,17),roll('5',4,2),roll('5',6,17),roll('10',10,12),roll('7',1,20)],[[17,true],[4,true],[6,false],[12,true],[1,false]]);
  const rerolled=begin(cat,entry('5'),camp,[d20(4),d20(17)]);
  assert.equal(rerolled.pc.initiative,begin(cat,[],camp,[d20(17)]).pc.initiative);
  const spent={...cat,daily:{...cat.daily,ancestryUses:["Cat's Luck"]}} as CharacterSheet;
  assert.ok(!offered(spent).includes(SENSE_FOR_TROUBLE),"today's Cat's Luck is gone");
  assert.equal(begin(spent,entry('5'),camp,[d20(4),d20(17)]).initiativeObservations[0].die,4);
  assert.ok(!offered({...cat,feats:cat.feats.filter(f=>f.name!=="Cat's Luck")}).includes(SENSE_FOR_TROUBLE));
 }
}

// Six feats that answer a Strike, a grab, a lost turn or a slower check.
{
 const clock=(nowSeconds=1000)=>({encounterId:'field',round:1+Math.floor((nowSeconds-1000)/6),nowSeconds});
 const asked=(state:readonly Combatant[],name:string,now=1000)=>openConditionResponses(state,clock(now)).find(r=>r.name===name);
 const mine=(a:Combatant,b:Combatant,rolls:readonly number[],weapon='own',g=on(ground()))=>did(play([a,b],strikeRequest('s',a.id,b.id,weapon),g,rolls));
 const demon={...brute,traits:['demon','fiend'],currentHp:300,maxHp:300} as Combatant;

 // Shame the Sin: a critical hit on your own turn, 1 action, once an hour.
 {
  const elf=hero('Elf','Woodland Elf',['Shame the Sin'],{level:13}),hit=mine(elf,demon,[d20(20),.5]);
  const offer=asked(hit.state,'Shame the Sin')!;
  assert.match(offer.text,/1 action.*2d6 mental/);
  const shamed=did(feat(hit.state,'Shame the Sin',{mode:'use',rolls:[.5]}));
  assert.deepEqual([shamed.pc.actionsRemaining,hit.foe.currentHp-shamed.foe.currentHp],[hit.pc.actionsRemaining-1,8]);
  assert.ok(!asked(shamed.state,'Shame the Sin'));
  const later=mine({...shamed.pc,actionsRemaining:3} as Combatant,demon,[d20(20),.5]);
  assert.deepEqual([!!asked(later.state,'Shame the Sin',2000),!!asked(later.state,'Shame the Sin',4700)],[false,true]);
  const kept=did(feat(hit.state,'Shame the Sin',{mode:'skip'}));
  assert.deepEqual([kept.pc.actionsRemaining,kept.foe.currentHp],[hit.pc.actionsRemaining,hit.foe.currentHp]);
  for(const [a,b,rolls] of [[elf,brute,[d20(20),.5]],[elf,demon,[d20(3),.5]],[{...elf,actionsRemaining:1},demon,[d20(20),.5]],[{...elf,feats:[]},demon,[d20(20),.5]]] as [Combatant,Combatant,number[]][])
   assert.ok(!asked(mine(a,b,rolls).state,'Shame the Sin'));
  // The printed vulnerability replaces the dice.
  const text=(name:string,description:string)=>({...demon,abilities:[{name,description}]}) as unknown as Combatant;
  assert.deepEqual([text('Consecration Vulnerability','takes @Damage[(3d6+6)[mental]] damage'),text('Hatred of Mirrors','takes 1d6 mental damage'),text('Jaws','2d6 mental')].map(d=>sinVulnerability(d)?.formula),['3d6+6','1d6',undefined]);
  const real=(name:string)=>sinVulnerability({abilities:instantiateCreature({compendiumId:searchCreatures({query:name}).find(c=>c.name===name)!.id,id:'d',spawnX:1,spawnY:1}).abilities} as unknown as Combatant)?.formula;
  assert.deepEqual(['Succubus','Abrikandilu','Brimorak','Kithangian','Urglid'].map(real),['2d6','1d6','3d6','3d6','3d6+6']);
  const proud=mine(elf,text('Consecration Vulnerability','takes @Damage[(3d6+6)[mental]] damage'),[d20(20),.5]);
  const fell=did(feat(proud.state,'Shame the Sin',{mode:'use',rolls:[.5]}));
  assert.equal(proud.foe.currentHp-fell.foe.currentHp,18);
 }

 // Demonblood Frenzy: tusks, and a living fiend.
 {
  const tusks={...brute.weapons[0],id:'own',name:'Tusks',attackBonus:15,traits:['unarmed'],weaponCategory:'unarmed'} as WeaponAttack,orc=hero('Orc','Hold-Scarred Orc',['Demonblood Frenzy'],{weapons:[tusks],heldWeaponHands:{},freeHands:2});
  const bitten=mine(orc,demon,[d20(12),.5]);
  assert.ok(asked(bitten.state,'Demonblood Frenzy'));
  const wild=did(feat(bitten.state,'Demonblood Frenzy',{mode:'use'})).pc,quick=wild.conditions.find(c=>c.name==='Quickened')!;
  assert.deepEqual([quick.extraActions,quick.durationRounds,quick.expiresAt,wild.reactionAvailable],[['strike','stride','step'],2,'end',false]);
  const again=(now:number)=>!!asked(mine({...wild,actionsRemaining:3,reactionAvailable:true} as Combatant,demon,[d20(12),.5]).state,'Demonblood Frenzy',now);
  assert.deepEqual([again(1030),again(1061)],[false,true],'once a minute');
  for(const [a,b,die] of [[orc,brute,12],[orc,{...demon,traits:['fiend','undead']},12],[orc,demon,1],[{...orc,weapons:[{...tusks,name:'Club'}]},demon,12]] as [Combatant,Combatant,number][])
   assert.ok(!asked(mine(a,b,[d20(die),.5]).state,'Demonblood Frenzy'));
 }

 // Defensive Needles: unarmed hits from beside you, and a grab.
 {
  const spiny=(level:number,heritage='Cactus Leshy')=>hero('Leshy',heritage,['Defensive Needles'],{level});
  const hurt=(a:Combatant,weapon:Partial<WeaponAttack>,foe:Partial<Combatant>={})=>{const r=strike([a],undefined,[d20(15),.5],{foe:{...foe,weapons:[{...brute.weapons[0],...weapon}]}});return brute.currentHp-r.foe.currentHp;};
  const claw={name:'Claw',traits:['unarmed']};
  assert.deepEqual([5,9,13,17].map(l=>hurt(spiny(l,l===9?'Pine Leshy':undefined),claw)),[2,3,4,5]);
  assert.deepEqual([hurt(spiny(5),{name:'Jaws',traits:[]}),hurt(spiny(5),{}),hurt(spiny(5,'Leaf Leshy'),claw),hurt({...spiny(5),ac:60},claw),hurt(spiny(5),{...claw,reachFt:10},{x:5})],[2,0,0,0,0]);
  const held=settleCombatConditionGrants([spiny(5),brute],'comb-pc-a',[{name:'Grabbed',sourceId:brute.id}]);
  assert.match(asked(held,'Defensive Needles')!.text,/Brute grabbed Ada/);
  assert.equal(did(feat(held,'Defensive Needles',{mode:'use',g:on(ground(),brute.id)})).foe.currentHp,brute.currentHp-2);
  assert.ok(!asked(settleCombatConditionGrants([spiny(5),brute],'comb-pc-a',[{name:'Restrained',sourceId:brute.id}]),'Defensive Needles'));
 }

 // Defiance Unto Death: a Will save as the lost turn begins.
 {
  const elf=hero('Elf','Woodland Elf',['Defiance Unto Death']),lost=(name:'Confused'|'Fleeing'|'Controlled'|'Frightened',save:'will'|'fortitude'='will',a=elf)=>({...a,conditions:[{name,value:1,sourceId:brute.id,durationRounds:5,effectSave:{dc:20,save,traits:['mental']}}]}) as Combatant;
  const begin=(pc:Combatant)=>executeEndTurn(initialCombatantSnapshot([pc,{...brute,actionsRemaining:0} as Combatant]),endTurnRequest('e',brute.id),{...on(ground(),brute.id).strike,round:1,turnOwnerId:brute.id,encounterId:'field'} as never,0,{next:()=>.5}).snapshot.state as Combatant[];
  for(const name of ['Confused','Fleeing','Controlled'] as const){
   const state=begin(lost(name));
   assert.match(asked(state,'Defiance Unto Death')!.text,/DC 20 Will save/);
   const won=did(feat(state,'Defiance Unto Death',{mode:'use',rolls:[d20(12)]})).pc.conditions;
   assert.deepEqual(won.filter(c=>c.name==='Paralyzed').map(c=>[c.durationRounds,c.expiresOnId,c.expiresAt]),[[1,elf.id,'start']]);
   assert.ok(won.some(c=>c.name===name),'the effect itself goes on');
   assert.ok(!did(feat(state,'Defiance Unto Death',{mode:'use',rolls:[d20(3)]})).pc.conditions.some(c=>c.name==='Paralyzed'));
  }
  for(const pc of [lost('Frightened'),lost('Confused','fortitude'),lost('Confused','will',{...elf,feats:[]}),elf])assert.ok(!asked(begin(pc),'Defiance Unto Death'));
 }

 // Ageless Patience: one more action, then the very next single action is the careful one.
 {
  const elf=hero('Elf','Woodland Elf',['Ageless Patience']),slow=did(feat([elf,brute],'Ageless Patience')).pc;
  assert.equal(slow.actionsRemaining,2);
  const plain=resolveCombatSkillCheck(elf,'intimidation').total;
  const scare=(a:Combatant,die:number)=>did(play([a,brute],demoralizeRequest('d',a.id,brute.id),on(ground()),[d20(die)]));
  const fear=(a:Combatant,die:number)=>scare(a,die).foe.conditions.find(c=>c.name==='Frightened')?.value??0;
  const dc=18,edge=dc-plain;
  assert.deepEqual([fear(elf,edge-2),fear(slow,edge-2)],[0,1],'+2');
  const calm=scare(slow,10).pc;
  assert.ok(!calm.conditions.some(c=>c.name==='Unhurried'&&c.note!=='in use'));
  const struck=mine(slow,brute,[d20(2),.5]).pc;
  assert.equal(fear({...struck} as Combatant,edge-2),0,'spent on the Strike');
  assert.deepEqual([checkDegreeFor(slow,1,20,20),checkDegreeFor(elf,1,20,20),checkDegreeFor(slow,1,10,20)],['success','failure','criticalFailure']);
  assert.equal(resolveCombatPerceptionCheck(slow).total-resolveCombatPerceptionCheck(elf).total,2);
  assert.match(feat([{...elf,actionsRemaining:1} as Combatant,brute],'Ageless Patience').why,/2 actions/);
  assert.match(feat([{...elf,feats:[]} as Combatant,brute],'Ageless Patience').why,/not acquired/);
 }

 // Mask of Power: one of three spells a day, of the tradition the warmask draws on.
 {
  const orc=(feats:string[],warmask?:'the-gods'|'the-land'|'magic'|'the-unknown')=>buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),ancestryName:'Orc',heritageName:'Badlands Orc',selectedFeats:feats,attachCompanion:false,...(warmask?{versatileChoices:{warmask}}:{})} as never);
  const god=orc(['Orc Warmask','Mask of Power'],'the-gods'),pool=god.spellcasters.find(s=>s.name.startsWith('Mask of Power'))!;
  assert.deepEqual([pool.tradition,pool.spells.map(s=>[s.name,s.rank,s.innateUsesPerDay]),pool.sharedDailyUse],['divine',[['Fear',1,1],['Phantom Pain',1,1],['Sure Strike',1,1]],true]);
  assert.ok(god.skills.religion.profRank>=2);
  assert.ok(dailyListChoices(god).some(c=>c.feat==='Mask of Power'&&c.options.length===3));
  for(const [w,t] of [['the-land','primal'],['magic','arcane'],['the-unknown','occult']] as const)assert.equal(rankedAncestryInnateCasters(god.feats,5,0,2,undefined,w)[0].tradition,t);
  // A warmask from before its source was kept is asked about with the feat.
  const old=orc(['Orc Warmask']),feat5=lookupCompendiumFeat('Mask of Power')!,record={...classifyImportedFeat(feat5.n,'Ancestry',5),slot:'Ancestry'},grown=applyAncestryLevelUp({...old,feats:[...old.feats,record]},feat5,record,['the-land'])!;
  assert.deepEqual([grown.versatileChoices?.warmask,grown.skills.nature.profRank>=2],['the-land',true]);
 }
}
