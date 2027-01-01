import {readFileSync} from 'node:fs';
import {ladderChoices,ladderRequest} from '../src/lib/rules/integration/battlefieldObjectStrike';
import {creatureDistanceFt,perchOf} from '../src/lib/rules/combat/gridGeometry';
import {applyForcedMovementPlacement,applyNonTraversalPlacement,settleRadialForcedMovement} from '../src/lib/rules/combat/legacyBoardMovement';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {footprintFits,footprintStepFits} from '../src/lib/rules/combat/gridGeometry';
/** Impulses that move someone, attack, heal, grow armor or change the aura, and what each element's gate adds to them. */
import assert from 'node:assert/strict';
import {hurtByFall,projectRaisedWalls,raisedWall,setPerch} from '../src/lib/rules/integration/auraStanceTerrain';
import {projectBattlefieldTiles} from '../src/lib/rules/integration/battlefieldObjects';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {mapWall,mapWallChoices,strikeWallChoices,strikeWallRequest} from '../src/lib/rules/integration/battlefieldObjectStrike';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {getBurstCells} from '../src/lib/rules/combat/areaGeometry';
import {checkCreatureLine} from '../src/lib/rules/combat/visibility';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {VOLCANIC_ESCAPE,openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {consumedPower} from '../src/lib/rules/integration/classFeatsL4Kineticist';
import {castReactionSpell,reactionSpellChoices} from '../src/lib/rules/integration/reactionSpells';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {weaponReady} from '../src/lib/playerEquipmentRules';
import {reviewedFlySpeed} from '../src/lib/rules/combat/reachability';
import {settleCombatConditionList} from '../src/lib/rules/integration/combatConditionGrants';
import {FLASHFORGE,forgeableWeapons,reconcileForgedWeapons} from '../src/lib/rules/integration/flashforge';
import {ETERNAL_TORCH,carriedIlluminationLights} from '../src/lib/rules/integration/illumination';
import {impulseSaveModifiers} from '../src/lib/rules/integration/impulseAftermath';
import {routeNativeBlast} from '../src/lib/rules/integration/nativeElementalBlast';
import type {CombatEncounterData,Combatant,GridTile} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {getEffectiveAC,initializeCombatants} from '../src/lib/combatEngine';
import {movementTraversalProfile,movementTraversalStep} from '../src/lib/rules/combat/movementTraversal';
import {impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {createdArmor,freeForImpulses} from '../src/lib/rules/effects/createdArmor';
import {dispatchCombatAction,moveRequest,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {decodeEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import {BURNING_JET,CALL_THE_HURRICANE,FOUR_WINDS,LAVA_LEAP,LIGHTNING_DASH,MAGNETIC_PINIONS,TORRENT_IN_THE_BLOOD,WHISPER_ON_THE_WIND,canMoveBeforeAirImpulse} from '../src/lib/rules/integration/impulseActions';
import {GEOLOGIC_ATTUNEMENT,MAGNETIC_FIELD,polarityOf} from '../src/lib/rules/integration/kineticistAuraJunctions';
import {AIR_JUNCTION_FIRST,airImpulsePledged,AIR_JUNCTION_MOVE,IMPULSE_JUNCTION,OVERFLOW_USE,WATER_JUNCTION_MOVE,earthJunctionAC,metalJunctionDamage,movementJunctionTargets} from '../src/lib/rules/integration/kineticistJunctions';
import {flyingBoomerang,saveImpulseDefinition} from '../src/lib/rules/integration/kineticistSaveImpulses';
import {roundUseIssue} from '../src/lib/rules/integration/abilityResources';
import {WINTER_SLEET} from '../src/lib/rules/integration/auraStanceTerrain';
import {l4ActionIssue,l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {aimAreaAbility,routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {BOOMERANG_RETURN,advanceCombatTerrain,combatTerrainRoster,temporaryTerrainMovementKeys,terrainName} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';

const field:CombatEncounterData={id:'impulses',title:'Impulses',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:16,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:3,y:5}],enemies:[]};
type Tiles=Map<string,GridTile>;
const at=(turnOwnerId:string,tileMap:Tiles=new Map(),round=1):GroundGeometry=>({encounter:field,tileMap,movementConsequences:{encounterLevel:4,hazardsDisabled:false,turnOwnerId},strike:{encounter:field,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId,nowSeconds:1000}} as GroundGeometry);
function kineticist(element:string,level:number,...names:string[]):Combatant{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',level),subclassName:element+' Gate'});
 const feats=names.map(n=>{const f=classifyImportedFeat(n,'Class',level);assert.ok(f.publishedFeatSourceId,n);return f;});
 return {...initializeCombatants([{...base,feats:[...base.feats.filter(f=>!feats.some(n=>n.publishedFeatSourceId===f.publishedFeatSourceId)),...feats]}],field,[]).find(c=>c.side==='pc')!,
  kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:3,y:5,zFt:0,conditions:[],speedFt:25};
}
const other=(a:Combatant,id:string,x:number,y:number,over:Partial<Combatant>={}):Combatant=>({...a,id,name:id,side:'enemy',className:'Fighter',feats:[],playerSubclass:undefined,sourceScopedEffects:undefined,kineticAuraActive:false,x,y,ac:15,currentHp:100,maxHp:100,tempHp:0,
 saves:{fortitude:-20,reflex:-20,will:-20},conditions:[],resistances:[],weaknesses:[],immunities:[],traits:['human'],reactionAvailable:false,...over});
let n=0;
/** The fight as it is after a save and a reload. */
function reload(s:ReturnType<typeof initialCombatantSnapshot>,ownerId:string){
 const saved={version:1,identity:'impulses',snapshot:s,ownerId,round:2,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const loaded=decodeEncounterCheckpoint(JSON.stringify(saved),'impulses',undefined,undefined,undefined,undefined,undefined,undefined,field).snapshot;
 assert.deepEqual(loaded.state,JSON.parse(JSON.stringify(s.state)));
}
/** Uses an action of the shared table and answers its questions in order. */
function play(state:readonly Combatant[],actor:Combatant,actionId:string,o:{mode?:string;target?:string;picks?:readonly string[];face?:number;tiles?:Tiles;round?:number}={}){
 const g=at(actor.id,o.tiles,o.round),random={next:()=>o.face??.5},id='impulse:'+(++n),asked:string[]=[],picks=[...(o.picks??[])];
 const sent=dispatchCombatAction(initialCombatantSnapshot([...state]),l4ClassFeatRequest(id,actor.id,actionId,o.target?[o.target]:[],o.mode===undefined?undefined:{mode:o.mode}),0,g,random);
 let run=sent.snapshot;
 while(run.pending){
  const prompt=pendingCombatPrompt(run)!,want=!picks.length&&prompt.choices[0]?.label==='No ledges'?'No ledges':picks.shift();
  asked.push(...prompt.choices.map(c=>c.label));
  const pick=prompt.choices.find(c=>want!==undefined&&c.label.startsWith(want));assert.ok(pick,want+' in '+prompt.choices.map(c=>c.label).join());
  run=resumeCombatAction(run,combatPromptDecision(prompt,pick.id),run.revision,g,random).snapshot;
 }
 assert.equal(picks.length,0,'unused picks '+picks.join());
 const done=run.receipts.at(-1);
 if(done?.status==='completed'&&!state.some(c=>c.temporaryTerrain))reload(run,actor.id);
 return {ok:done?.status==='completed',state:run.state as Combatant[],receipts:run.receipts,asked,of:(who:string)=>run.state.find(c=>c.id===who)!,
  why:done?.status==='completed'?undefined:l4ActionIssue(state,actor.id,actionId,o.target,o.mode,g.strike)??JSON.stringify((sent.route as {result?:{issues?:unknown}}).result?.issues??sent.route).slice(0,500)};
}
function cast(state:readonly Combatant[],actor:Combatant,choice:Parameters<typeof routePlayerSaveAbility>[3],face=0,tiles?:Tiles){
 const r=routePlayerSaveAbility(initialCombatantSnapshot([...state]),'cast:'+(++n),actor.id,choice,at(actor.id,tiles).strike!,{next:()=>face});
 if(r.kind!=='native')throw Error(r.reason);
 assert.equal(r.result.status,'completed',JSON.stringify(r.result).slice(0,400));
 const s=r.result.snapshot;reload(s,actor.id);
 return {state:s.state as Combatant[],receipts:s.receipts,of:(id:string):Combatant=>s.state.find(c=>c.id===id)!};
}
const clock={encounterId:field.id,round:1};
const spot=(c:Combatant)=>c.x+','+c.y;

// ---- Air
{
 const pc=kineticist('Air',4,'Four Winds','Aerial Boomerang','Lightning Dash'),ally=other(pc,'ally',4,6,{side:'pc'}),foe=other(pc,'foe',7,5);
 // Four Winds: willing creatures Stride half their Speed; the gate then moves the kineticist.
 const winds=play([pc,ally,foe],pc,FOUR_WINDS,{picks:['ally','Stride to 5, 9','Nobody else']});
 assert.ok(winds.ok,winds.why);assert.equal(spot(winds.of('ally')),'4,8');assert.ok(!winds.asked.includes('foe'));
 assert.equal(winds.of(pc.id).actionsRemaining,1);assert.equal(winds.of(pc.id).kineticAuraActive,true);
 assert.deepEqual(movementJunctionTargets(winds.of(pc.id),'air',clock),[pc.id]);
 const aim=aimAreaAbility(winds.state,winds.of(pc.id),{kind:'class-feat-burst',actionId:AIR_JUNCTION_MOVE},{aim:{x:3,y:3}},at(pc.id).strike!)!;
 assert.deepEqual([aim.issue,aim.actions,aim.feat?.mode],[undefined,0,'3,3']);
 const step=play(winds.state,winds.of(pc.id),AIR_JUNCTION_MOVE,{mode:'3,3'});
 assert.ok(step.ok,step.why);assert.equal(spot(step.of(pc.id)),'3,3');assert.equal(step.of(pc.id).actionsRemaining,1);
 assert.ok(roundUseIssue(step.of(pc.id),IMPULSE_JUNCTION,clock));
 assert.equal(play(step.state,step.of(pc.id),AIR_JUNCTION_MOVE,{mode:'3,4'}).ok,false,'once');
 assert.equal(play(winds.state,winds.of(pc.id),AIR_JUNCTION_MOVE,{mode:'3,1'}).ok,false,'half the Speed');
 // Without the gate's junction (two elements) the winds blow and nothing is offered.
 const dual={...pc,playerSubclass:'Dual Gate (Air, Fire)'};
 assert.deepEqual(movementJunctionTargets(play([dual,ally],dual,FOUR_WINDS,{picks:['ally','Stride to 5, 9','Nobody else']}).of(pc.id),'air',clock),[]);
 // The next paid action closes the offer.
 const walked=dispatchCombatAction(initialCombatantSnapshot(winds.state),moveRequest('close',pc.id,'stride',3,6,['3,5','3,6']),0,at(pc.id),{next:()=>.5}).snapshot;
 assert.deepEqual(movementJunctionTargets(walked.state.find(c=>c.id===pc.id)!,'air',clock),[]);

 // Aerial Boomerang: a line, then it whirls where it ended until it returns or falls.
 const thrown=cast([pc,foe],pc,{kind:'aerial-boomerang',aim:{x:9,y:5}});
 assert.ok(thrown.of('foe').currentHp<100);
 const flying=flyingBoomerang(thrown.of(pc.id))!;assert.equal(flying.returns,false);
 assert.deepEqual(movementJunctionTargets(thrown.of(pc.id),'air',clock),[pc.id]);
 assert.equal(terrainName(thrown.of(pc.id),combatTerrainRoster(thrown.state,field)[0]),'Aerial Boomerang');
 assert.equal(spot(play(thrown.state,thrown.of(pc.id),AIR_JUNCTION_MOVE,{mode:'3,3'}).of(pc.id)),'3,3','the whirling boomerang elsewhere does not stop the gate');
 const later=advanceCombatTerrain(thrown.state,field,[{kind:'turn',actorId:pc.id,boundary:'end'}]),owner={...later.find(c=>c.id===pc.id)!,actionsRemaining:3};
 assert.equal(play(thrown.state,thrown.of(pc.id),BOOMERANG_RETURN).ok,false,'not on the turn it was thrown');
 const g=at(pc.id,new Map(),2).strike!;
 assert.equal(l4ActionIssue([owner,foe],pc.id,BOOMERANG_RETURN,undefined,undefined,g),undefined);
 const back=dispatchCombatAction(initialCombatantSnapshot([owner,foe]),l4ClassFeatRequest('back',pc.id,BOOMERANG_RETURN,[],undefined),0,at(pc.id,new Map(),2),{next:()=>.5}).snapshot;
 assert.equal(back.receipts.at(-1)?.status,'completed');
 assert.ok(back.state.find(c=>c.id==='foe')!.currentHp<100,'it cuts whoever stands between');
 assert.equal(flyingBoomerang(back.state.find(c=>c.id===pc.id)!),undefined);
 assert.equal(flyingBoomerang(advanceCombatTerrain([owner,foe],field,[{kind:'turn',actorId:pc.id,boundary:'end'}])[0]),undefined,'it falls after a turn');

 // Lightning Dash: 2d12 in a 30-foot line, and you appear at its end; the aura ends.
 const dash=play([pc,foe],pc,LIGHTNING_DASH,{mode:'9,5'});
 assert.ok(dash.ok,dash.why);assert.equal(spot(dash.of(pc.id)),'9,5');assert.ok(dash.of('foe').currentHp<100);
 assert.equal(dash.of(pc.id).kineticAuraActive,false);assert.ok(roundUseIssue(dash.of(pc.id),OVERFLOW_USE,clock));
 assert.deepEqual(movementJunctionTargets(dash.of(pc.id),'air',clock),[pc.id]);
 const seen=aimAreaAbility([pc,foe],pc,{kind:'class-feat-burst',actionId:LIGHTNING_DASH},{aim:{x:9,y:5}},at(pc.id).strike!)!;
 assert.deepEqual(seen.targetIds,['foe']);assert.ok(seen.cells!.has('9,5')&&seen.usesUp);
 assert.equal(play(dash.state.map(c=>c.id===pc.id?{...c,kineticAuraActive:true,actionsRemaining:3}:c),pc,LIGHTNING_DASH,{mode:'3,5'}).ok,false,'one overflow a round');
}
// ---- Fire
{
 const pc=kineticist('Fire',4,'Burning Jet'),foe=other(pc,'foe',7,5),wall=other(pc,'wall',9,5);
 const jet=play([pc,foe],pc,BURNING_JET,{mode:'3,1'});
 assert.ok(jet.ok,jet.why);assert.equal(spot(jet.of(pc.id)),'3,1');
 assert.equal(play([pc,foe],pc,BURNING_JET,{mode:'5,2'}).ok,false,'a straight line');
 assert.equal(play([pc,foe],pc,BURNING_JET,{mode:'8,5'}).ok,false,'not through an enemy');
 assert.equal(play([pc,wall],pc,BURNING_JET,{mode:'12,5'}).ok,false,'40 feet at 4th level');
 const mud:Tiles=new Map([...Array(8)].map((_,i)=>[(4+i)+',5',{x:4+i,y:5,terrain:'difficult'} as GridTile]));
 assert.equal(spot(play([pc],pc,BURNING_JET,{mode:'11,5',tiles:mud}).of(pc.id)),'11,5','over difficult ground');
 assert.match(String(l4ActionIssue([{...pc,kineticAuraActive:false}],pc.id,BURNING_JET,undefined,'3,1',at(pc.id).strike)),/aura/);
}
// ---- Metal
{
 const pc=kineticist('Metal',5,'Magnetic Pinions','Metal Carapace','Magnetic Field'),foes=[1,2,3,4].map(i=>other(pc,'foe'+i,7,i*2,{ac:5}));
 const pins=play([pc,...foes],pc,MAGNETIC_PINIONS,{picks:['foe1','foe2','No more','Retaliate with acid']});
 assert.ok(pins.ok,pins.why);
 assert.deepEqual([pins.of('foe1').currentHp<100,pins.of('foe2').currentHp<100,pins.of('foe3').currentHp],[true,true,100]);
 assert.deepEqual([pins.of(pc.id).actionsRemaining,pins.of(pc.id).attacksThisTurn,pins.of(pc.id).kineticAuraActive],[0,2,false]);
 assert.equal(metalJunctionDamage(pins.of(pc.id))?.type,'acid');
 // Metal Carapace shatters when a critical hit does damage.
 const empty={...pc,shield:undefined,shieldHeld:false,heldWeaponHands:{},heldItemHands:{},freeHands:2,hasShieldBlock:false},CARAPACE='feats:HbdOZ8YTtu8ykASc';
 const worn=play([empty,foes[0]],empty,CARAPACE,{mode:'shield'});assert.ok(worn.ok,worn.why);
 const clad=worn.of(pc.id);assert.ok(createdArmor(clad)&&clad.shield&&freeForImpulses(clad));
 const hit=(critical:boolean)=>applyCombatDamage(worn.state,{targetId:pc.id,rawDamage:9,damageType:'slashing',isCrit:critical,extra:{attackerId:'foe1',strike:true,criticalAttack:critical}} as Parameters<typeof applyCombatDamage>[1],'foe1',()=>1).state.find(c=>c.id===pc.id)!;
 assert.ok(createdArmor(hit(false)));assert.equal(createdArmor(hit(true)),undefined);
 const off=play(worn.state,clad,CARAPACE+':dismiss');assert.ok(off.ok,off.why);assert.equal(createdArmor(off.of(pc.id)),undefined);
 // Magnetic Field: metal finds one direction hard, whoever it belongs to.
 const steel=other(pc,'steel',4,5,{traits:['metal','construct']}),flesh=other(pc,'flesh',4,5);
 for(const polarity of ['attract','repel'] as const){
  const on=play([pc,steel,foes[3]],pc,MAGNETIC_FIELD,{mode:polarity});assert.ok(on.ok,on.why);assert.equal(polarityOf(on.of(pc.id)),polarity);
  const cost=(who:Combatant,from:number,to:number)=>{const mover={...who,x:from},state=[on.of(pc.id),mover];return movementTraversalStep(mover,{x:from,y:5},{x:to,y:5},new Map(),movementTraversalProfile(mover,'stride',state,field,new Map()),0,false)?.cost;};
  assert.deepEqual([cost(steel,4,5),cost(steel,5,4),cost(flesh,4,5)],polarity==='attract'?[10,5,5]:[5,10,5],polarity);
  const flip=play(on.state.map(c=>c.id===pc.id?{...c,actionsRemaining:3}:c),pc,MAGNETIC_FIELD+':switch');assert.ok(flip.ok,flip.why);
  assert.equal(polarityOf(flip.of(pc.id)),polarity==='attract'?'repel':'attract');assert.equal(flip.of(pc.id).actionsRemaining,3);
  assert.equal(play(on.state,on.of(pc.id),MAGNETIC_FIELD+':switch').ok,false,'only at the start of the turn');
 }
}
// ---- Earth, and earth with fire
{
 const pc=kineticist('Earth',4,'Geologic Attunement','Armor in Earth','Lava Leap'),foe=other(pc,'foe',4,5,{ac:15});
 const sense=(a:Combatant,t:Combatant)=>impreciseArchetypeSense(a,t,new Map());
 const tuned=play([pc,foe],pc,GEOLOGIC_ATTUNEMENT);assert.ok(tuned.ok,tuned.why);
 const tunedPc=tuned.of(pc.id);
 assert.deepEqual([sense(pc,foe),sense(tunedPc,foe),sense(tunedPc,{...foe,x:9}),sense(tunedPc,{...foe,zFt:10}),sense({...tunedPc,kineticAuraActive:false},foe)],[undefined,'tremorsense',undefined,undefined,undefined]);
 const plate=play([{...pc,freeHands:2},foe],{...pc,freeHands:2},'feats:plEZoAyPwjAOdY4e');assert.ok(plate.ok,plate.why);
 assert.ok(getEffectiveAC(plate.of(pc.id),foe,plate.state,new Map()).ac>=getEffectiveAC(pc,foe,[pc,foe],new Map()).ac);
 const both=kineticist('Earth',4,'Lava Leap'),dual={...both,playerSubclass:'Dual Gate (Earth, Fire)'},far=other(pc,'far',8,5),near=other(pc,'near',7,4);
 const leap=play([dual,far,near],dual,LAVA_LEAP,{mode:'7,5'});assert.ok(leap.ok,leap.why);
 const landed=leap.of(dual.id);assert.equal(spot(landed),'7,5');
 assert.ok(leap.of('far').currentHp<100&&leap.of('near').currentHp<100);assert.equal(landed.kineticAuraActive,false);
 assert.equal(getEffectiveAC(landed,far,[landed,far],new Map()).ac-getEffectiveAC({...landed,sourceScopedEffects:[]},far,[landed,far],new Map()).ac,2);
 assert.equal(earthJunctionAC(landed).length,0,'two elements have no gate junction');
 const single=play([both,far],both,LAVA_LEAP,{mode:'7,5'});
 assert.equal(earthJunctionAC(single.of(both.id)).length,1);
 assert.equal(play([dual,far],dual,LAVA_LEAP,{mode:'8,5'}).ok,false,'someone stands there');
 assert.equal(play([dual,far],dual,LAVA_LEAP,{mode:'12,5'}).ok,false,'beyond its Speed');
}
// ---- Water
{
 const pc=kineticist('Water',8,'Winter Sleet','Torrent in the Blood','Call the Hurricane','Driving Rain'),foe=other(pc,'foe',5,5),ally=other(pc,'ally',5,6,{side:'pc',currentHp:20}),stone=other(pc,'stone',5,4,{traits:['construct']});
 // Winter Sleet: ice around you that others must Balance on, and that goes along with you.
 const ice=play([pc,foe],pc,WINTER_SLEET);assert.ok(ice.ok,ice.why);
 const zone=combatTerrainRoster(ice.state,field)[0];assert.equal(zone.saveDC,pc.classDC!-2);assert.ok(zone.balance&&!zone.damage);
 const walk=(state:readonly Combatant[],id:string,to:string,path:string[],seed=3)=>{const [x,y]=to.split(',').map(Number);return dispatchCombatAction(initialCombatantSnapshot(state.map(c=>c.id===id?{...c,actionsRemaining:3}:c)),moveRequest('walk'+(++n),id,'stride',x,y,path),0,at(id),new SeededRandom(seed)).snapshot;};
 const slip=walk([ice.of(pc.id),{...foe,x:8,skills:{...foe.skills,acrobatics:-20}}],'foe','5,5',['8,5','7,5','6,5','5,5']);
 assert.ok(slip.state.find(c=>c.id==='foe')!.conditions.some(c=>c.name==='Prone'),'a failed Balance falls');
 const own=walk(ice.state,pc.id,'3,8',['3,5','3,6','3,7','3,8']).state;
 assert.deepEqual([spot(own.find(c=>c.id===pc.id)!),own.find(c=>c.id===pc.id)!.conditions.some(c=>c.name==='Prone')],['3,8',false],'its owner walks freely');
 assert.ok(combatTerrainRoster(own,field)[0].cells.some(c=>c.x===3&&c.y===10),'and the ice goes along');
 const splash=cast(ice.state.map(c=>c.id==='foe'?{...c,x:4}:{...c,actionsRemaining:3}),ice.of(pc.id),{kind:'driving-rain',aim:{x:4,y:5}});
 assert.equal(play(splash.state,splash.of(pc.id),WATER_JUNCTION_MOVE,{target:'foe',mode:'5,5'}).of('foe').x,5,'pushed over the ice');
 // Torrent in the Blood: every living creature in the cone, once per 10 minutes.
 const wave=play([pc,foe,ally,stone],pc,TORRENT_IN_THE_BLOOD,{mode:'6,5'});assert.ok(wave.ok,wave.why);
 assert.ok(wave.of('ally').currentHp>20);
 const again=play(wave.state.map(c=>c.id===pc.id?{...c,sourceScopedEffects:c.sourceScopedEffects?.filter(e=>e.sourceId!==OVERFLOW_USE),classActionUses:undefined,kineticAuraActive:true,actionsRemaining:3}:c),pc,TORRENT_IN_THE_BLOOD,{mode:'6,5',round:2});
 assert.ok(again.ok,again.why);assert.equal(again.of('ally').currentHp,wave.of('ally').currentHp);
 // Call the Hurricane: everyone within 20 feet, pushed 20 feet on a critical failure; then the gate moves one of them.
 const swirl=aimAreaAbility([pc,foe,{...stone,x:9}],pc,{kind:'class-feat-burst',actionId:CALL_THE_HURRICANE},{},at(pc.id).strike!)!;
 assert.deepEqual([swirl.around,swirl.targetIds,swirl.issue],[true,['foe'],undefined]);assert.ok(swirl.cells!.has('7,5')&&!swirl.cells!.has('8,5'));
 const storm=play([pc,foe,stone],pc,CALL_THE_HURRICANE,{face:.05});assert.ok(storm.ok,storm.why);
 assert.ok(storm.of('foe').currentHp<100&&storm.of('foe').x>=8,spot(storm.of('foe')));
 assert.deepEqual([...movementJunctionTargets(storm.of(pc.id),'water',clock)].sort(),['foe','stone']);
 const f=storm.of('foe'),push=play(storm.state,storm.of(pc.id),WATER_JUNCTION_MOVE,{target:'foe',mode:(f.x+1)+','+f.y});
 assert.ok(push.ok,push.why);assert.equal(push.of('foe').x,f.x+1);
 assert.equal(play(push.state,push.of(pc.id),WATER_JUNCTION_MOVE,{target:'stone',mode:'9,1'}).ok,false,'once');
 // Driving Rain leaves rain that conceals.
 const rain=cast([pc,{...foe,x:9}],pc,{kind:'driving-rain',aim:{x:9,y:5}});
 const cloud=combatTerrainRoster(rain.state,field).find(z=>z.concealment)!;assert.equal(terrainName(rain.of(pc.id),cloud),'Driving Rain');
 assert.ok(play(rain.state,rain.of(pc.id),WATER_JUNCTION_MOVE,{target:'foe',mode:'10,5'}).ok);
 assert.deepEqual(movementJunctionTargets(rain.of(pc.id),'water',clock),['foe']);
}
// ---- Every impulse of the save table is aimed, paid and saved as one.
{
 const rows=[['Water,Earth',6,'Roiling Mudslide','roiling-mudslide',{x:5,y:5}],['Earth',6,'Weight of Stone','weight-of-stone',{x:7,y:5}],['Metal',8,'Retch Rust','retch-rust',{x:5,y:5}],['Fire',8,'Solar Detonation','solar-detonation',{x:7,y:5}],['Air',8,'Storm Spiral','storm-spiral',{x:7,y:5}]] as const;
 for(const [gate,level,name,kind,aim] of rows){
  const [first]=gate.split(','),pc=kineticist(first,level,name),actor=gate.includes(',')?{...pc,playerSubclass:'Dual Gate (Earth, Water)'}:pc,foe=other(pc,'foe',aim.x,aim.y);
  const shown=aimAreaAbility([actor,foe],actor,{kind},{aim},at(actor.id).strike!)!;
  assert.ok(shown.choice&&shown.targetIds.includes('foe'),kind+' '+shown.issue);
  const done=cast([actor,foe],actor,shown.choice);
  assert.ok(done.of('foe').currentHp<100,kind);assert.equal(done.of(actor.id).actionsRemaining,3-shown.actions,kind);
  assert.equal(done.of(actor.id).kineticAuraActive,!shown.usesUp,kind);
 }
}
// ---- Cyclonic Ascent
{
 const pc=kineticist('Air',8,'Cyclonic Ascent'),up=play([pc],pc,'feats:u9ZuPuXj0xA4dHxr');
 assert.ok(up.ok,up.why);assert.deepEqual(movementJunctionTargets(up.of(pc.id),'air',clock),[pc.id]);
}
// ---- The air junction before an impulse: what follows is settled.
{
 const pc=kineticist('Air',4,'Four Winds','Whisper on the Wind'),ally=other(pc,'ally',4,6,{side:'pc'}),foe=other(pc,'foe',4,3);
 const first=play([pc,ally,foe],pc,AIR_JUNCTION_FIRST,{mode:'3,3'});assert.ok(first.ok,first.why);
 const moved=first.of(pc.id);assert.equal(spot(moved),'3,3');assert.equal(moved.actionsRemaining,3);assert.ok(airImpulsePledged(moved));
 const stride=dispatchCombatAction(initialCombatantSnapshot(first.state),moveRequest('nope',pc.id,'stride',3,4,['3,3','3,4']),0,at(pc.id),{next:()=>.5});
 assert.equal(stride.snapshot.state.find(c=>c.id===pc.id)!.actionsRemaining,3,'nothing else comes between');
 assert.equal(play(first.state,moved,WHISPER_ON_THE_WIND,{target:'ally'}).ok,false,'a one-action impulse does not count');
 assert.equal(play(first.state,moved,AIR_JUNCTION_FIRST,{mode:'3,2'}).ok,false,'once');
 const winds=play(first.state,moved,FOUR_WINDS,{picks:['ally','Stride to 5, 9','Nobody else']});assert.ok(winds.ok,winds.why);
 assert.deepEqual([airImpulsePledged(winds.of(pc.id)),movementJunctionTargets(winds.of(pc.id),'air',clock)],[false,[]],'and it is spent');
 assert.equal(canMoveBeforeAirImpulse({...pc,actionsRemaining:1},at(pc.id).strike!),false);
 assert.equal(canMoveBeforeAirImpulse({...pc,playerSubclass:'Dual Gate (Air, Fire)'},at(pc.id).strike!),false);
 // Whisper on the Wind reaches an ally 500 feet away, unless it cannot hear.
 assert.ok(play([pc,ally],pc,WHISPER_ON_THE_WIND,{target:'ally'}).ok);
 assert.equal(play([pc,{...ally,conditions:[{name:'Deafened'}]}],pc,WHISPER_ON_THE_WIND,{target:'ally'}).ok,false);
}
// ---- What a failed save leaves behind.
{
 const mudder=kineticist('Water',8,'Roiling Mudslide'),pc={...mudder,playerSubclass:'Dual Gate (Earth, Water)'},foe=other(pc,'foe',5,5);
 const slid=cast([pc,foe],pc,{kind:'roiling-mudslide',aim:{x:5,y:5}}),muddy=slid.of('foe');
 assert.equal(muddy.conditions.find(c=>c.name==='Coated in Mud')?.spellDC,pc.classDC);
 const go=(mode:'stride'|'step',c:Combatant,face:number)=>dispatchCombatAction(initialCombatantSnapshot([slid.of(pc.id),{...c,actionsRemaining:3}]),moveRequest('mud'+(++n),'foe',mode,c.x+1,c.y,[spot(c),(c.x+1)+','+c.y]),0,at('foe'),{next:()=>face}).snapshot.state.find(c=>c.id==='foe')!;
 const down=(c:Combatant)=>c.conditions.some(k=>k.name==='Prone');
 const fell=go('stride',muddy,0);assert.deepEqual([fell.x,down(fell),fell.actionsRemaining],[muddy.x+1,true,2],'it falls at the end and keeps its turn');
 assert.equal(down(go('step',muddy,0)),false,'a Step is safe');
 const steady=go('stride',{...muddy,saves:{...muddy.saves,reflex:40}},.5);assert.deepEqual([steady.x,down(steady)],[muddy.x+1,false]);
 // Weight of Stone drives a flyer down and keeps it there.
 const stone=kineticist('Earth',6,'Weight of Stone'),bird=other(stone,'bird',7,5,{zFt:30,conditions:[{name:'Flying'}],alternateSpeeds:{fly:40}});
 const landed=cast([stone,bird],stone,{kind:'weight-of-stone',aim:{x:7,y:5}}).of('bird');
 assert.deepEqual([landed.zFt,landed.conditions.map(c=>c.name),reviewedFlySpeed(landed)],[0,['Grounded'],undefined]);
 const walker=cast([stone,other(stone,'walker',7,5)],stone,{kind:'weight-of-stone',aim:{x:7,y:5}}).of('walker');assert.equal(walker.conditions.length,0);
 // Retch Rust eats metal; Storm Spiral finds it.
 const smith=kineticist('Metal',8,'Retch Rust'),golem=other(smith,'golem',5,5,{traits:['metal','construct']}),man=other(smith,'man',5,4);
 const rust=cast([smith,golem,man],smith,{kind:'retch-rust',aim:{x:5,y:5}});
 const bleeds=(c:Combatant)=>c.conditions.filter(k=>k.name==='Persistent Damage').length;
 assert.deepEqual([bleeds(rust.of('golem')),bleeds(rust.of('man'))],[1,0]);
 const storm=saveImpulseDefinition(kineticist('Air',8,'Storm Spiral'),clock,{kind:'storm-spiral'})!;
 assert.deepEqual([impulseSaveModifiers(storm,golem).map(m=>m.value),impulseSaveModifiers(storm,man).length],[[-1],0]);
 // Solar Detonation blinds nobody twice in 10 minutes, and still burns.
 const sun=kineticist('Fire',8,'Solar Detonation'),eyes=other(sun,'eyes',7,5,{currentHp:900,maxHp:900}),once=cast([sun,eyes],sun,{kind:'solar-detonation',aim:{x:7,y:5}});
 assert.ok(once.of('eyes').conditions.some(c=>c.name==='Blinded'));
 const fresh={...sun},seen={...once.of('eyes'),conditions:[]},twice=cast([fresh,seen],fresh,{kind:'solar-detonation',aim:{x:7,y:5}}).of('eyes');
 assert.deepEqual([twice.conditions.length,twice.currentHp<seen.currentHp],[0,true]);
}
// ---- Winter Sleet slows whoever a water impulse crushes on its ice.
{
 const pc=kineticist('Water',8,'Winter Sleet','Call the Hurricane','Driving Rain'),near=other(pc,'near',5,5),far=other(pc,'far',7,5);
 const ice=play([pc,near,far],pc,WINTER_SLEET),ready=ice.state.map(c=>c.id===pc.id?{...c,actionsRemaining:3}:c),slow=(c:Combatant)=>c.conditions.find(k=>k.name==='Slowed')?.value;
 const storm=play(ready,ready.find(c=>c.id===pc.id)!,CALL_THE_HURRICANE,{face:.05});assert.ok(storm.ok,storm.why);
 assert.deepEqual([slow(storm.of('near')),slow(storm.of('far'))],[1,undefined]);
 const rain=cast(ready,ready.find(c=>c.id===pc.id)!,{kind:'driving-rain',aim:{x:6,y:5}});
 assert.deepEqual([slow(rain.of('near')),slow(rain.of('far'))],[1,undefined]);
 const blast=routeNativeBlast(initialCombatantSnapshot(ready),'blast',pc.id,'near',{element:'water',damageType:'bludgeoning',mode:'ranged',cost:1,channel:false},at(pc.id).strike!,{next:()=>.999});
 assert.ok(blast.kind==='native');assert.equal(slow((blast as {result:{snapshot:{state:Combatant[]}}}).result.snapshot.state.find(c=>c.id==='near')!),1,'a critical hit too');
}
// ---- Armor in Earth is plate: 1 against slashing, 2 once it is heavy, and the worn suit's potency.
{
 const slash=(level:number)=>{const pc=kineticist('Earth',level,'Armor in Earth'),free={...pc,freeHands:2},on=play([free],free,'feats:plEZoAyPwjAOdY4e');assert.ok(on.ok,on.why);return [free,on.of(pc.id)].map(c=>projectPacketDefenses(c).resistances.find(r=>r.type==='slashing')?.value??0);};
 assert.deepEqual([slash(1),slash(4)],[[0,1],[0,2+(kineticist('Earth',4,'Armor in Earth').armorClassBasis?.potency??0)]]);
}
// ---- Eternal Torch and Flashforge
{
 const pc=kineticist('Fire',4,'Eternal Torch'),most=Math.max(1,pc.conMod??0),allies=Array.from({length:most+1},(_,i)=>other(pc,'ally'+i,4+i,7,{side:'pc'}));
 let state:Combatant[]=[pc,...allies];
 for(let i=0;i<most;i++){const lit=play(state,pc,ETERNAL_TORCH,{target:'ally'+i});assert.ok(lit.ok,lit.why);state=lit.state.map(c=>c.id===pc.id?{...c,actionsRemaining:3}:c);}
 const lights=carriedIlluminationLights(state);assert.deepEqual([lights.length,lights[0].brightRadiusFt,lights[0].dimRadiusFt],[most,20,40]);
 assert.equal(play(state,pc,ETERNAL_TORCH,{target:'ally'+most}).ok,false,'as many as its Constitution');
 const out=play(state,pc,ETERNAL_TORCH+':dismiss',{target:'ally0'});assert.ok(out.ok,out.why);assert.equal(carriedIlluminationLights(out.state).length,most-1);
 const elder=kineticist('Fire',8,'Eternal Torch');assert.equal(carriedIlluminationLights(play([elder],elder,ETERNAL_TORCH,{target:elder.id}).state)[0].brightRadiusFt,60);

 const base=kineticist('Metal',4,'Flashforge'),smith={...base,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,shield:undefined,freeHands:2,ammo:undefined} as Combatant,foe=other(smith,'foe',4,5,{ac:1});
 const choices=forgeableWeapons(smith).map(w=>w.name);assert.ok(choices.length>1&&choices.includes('Mace')&&!choices.includes('Longsword'),choices.join());
 // Every flat check fails: the mace holds for one Strike.
 const made=play([smith,foe],smith,FLASHFORGE,{picks:['Mace','No junction'],face:0});assert.ok(made.ok,made.why);
 const armed=made.of(smith.id),mace=armed.weapons.at(-1)!;assert.equal(mace.name,'Flashforged Mace');assert.equal(armed.freeHands,1);assert.ok(weaponReady(armed,mace));
 const hit=dispatchCombatAction(initialCombatantSnapshot(made.state),strikeRequest('forged',smith.id,'foe',mace.id),0,at(smith.id),{next:()=>.6}).snapshot;
 assert.equal(hit.receipts.at(-1)?.status,'completed');assert.ok(hit.state.find(c=>c.id==='foe')!.currentHp<100);
 const spent=hit.state.find(c=>c.id===smith.id)!;assert.equal(weaponReady(spent,mace),false);
 const after=reconcileForgedWeapons(spent);assert.deepEqual([after.weapons.some(w=>w.id===mace.id),after.freeHands],[false,2]);
 const lasting=play([smith,foe],smith,FLASHFORGE,{picks:['Mace','No junction'],face:.99}).of(smith.id);
 assert.equal(reconcileForgedWeapons(lasting),lasting);
 assert.equal(settleCombatConditionList(lasting,lasting.conditions.filter(c=>c.name!=='Flashforged Item')).weapons.length,smith.weapons.length,'and it goes when its time is up');
}
console.log('Impulses that move, attack, heal and grow armor play, with the junction of every gate.');

import {
 ASH_STRIDER,CLEAR_AS_AIR,CONDUCTIVE_SPHERE,CRAWLING_FIRE,DESERT_WIND,ELEMENTAL_ARTILLERY,FEARSOME_FAMILIAR,
 FLINGING_UPDRAFT,IMPENETRABLE_FOG,JAGGED_BERMS,KINDLE_INNER_FLAMES,LIGHTNING_ROD,MOLTEN_WIRE,SAND_SNATCHER,
 SCRAP_BARRICADE,SPIKE_SKIN,STEAM_KNIGHT,SWIM_THROUGH_EARTH,TREE_OF_DUALITY,WOODEN_PALISADE,
} from '../src/lib/rules/integration/impulseActions';
// ---- L6–8 Kineticist board impulses (walls, zones, minions, attacks, stances, utility)
{
 // Ash Strider + Clear as Air + Flinging Updraft + Desert Wind
 const airFire=kineticist('Air',8,'Ash Strider','Clear as Air','Flinging Updraft','Desert Wind','Fearsome Familiar');
 const foe=other(airFire,'foe',5,5,{saves:{fortitude:0,reflex:-20,will:0}});
 const ash=play([airFire,foe],airFire,ASH_STRIDER,{mode:'7,5',face:.1});assert.ok(ash.ok,ash.why);
 assert.equal(spot(ash.of(airFire.id)),'7,5');assert.ok(ash.of('foe').currentHp<100);
 assert.ok(ash.of(airFire.id).conditions.some(k=>k.name==='Concealed'));assert.equal(ash.of(airFire.id).kineticAuraActive,false);
 const clear1=play([airFire],airFire,CLEAR_AS_AIR);assert.ok(clear1.ok,clear1.why);
 assert.ok(clear1.of(airFire.id).conditions.some(k=>k.name==='Invisible'));
 const clear2=play([clear1.of(airFire.id)].map(c=>({...c,kineticAuraActive:true,actionsRemaining:3,classActionUses:undefined,sourceScopedEffects:c.sourceScopedEffects?.filter(e=>e.sourceId!==OVERFLOW_USE)})),airFire,CLEAR_AS_AIR,{round:2});
 assert.ok(clear2.ok,clear2.why);assert.ok(clear2.of(airFire.id).conditions.some(k=>k.name==='Concealed'));
 const updraft=play([airFire,foe],airFire,FLINGING_UPDRAFT,{target:'foe',face:.1});assert.ok(updraft.ok,updraft.why);
 assert.ok(updraft.of('foe').x>5);
 const dw=play([airFire],airFire,DESERT_WIND);assert.ok(dw.ok,dw.why);assert.equal(dw.of(airFire.id).stanceState?.active?.id,DESERT_WIND);
 const ff=play([airFire],airFire,FEARSOME_FAMILIAR);assert.ok(ff.ok,ff.why);

 // Walls, fog, berms, tree, minions, attacks & stances
 const earthWood=kineticist('Earth',8,'Jagged Berms','Wooden Palisade','Sand Snatcher','Spike Skin','Swim Through Earth','Tree of Duality');
 const ally=other(earthWood,'ally',4,5,{side:'pc',currentHp:20});
 const foeAdj=other(earthWood,'foe',6,5,{ac:1,saves:{fortitude:-20,reflex:-20,will:0}});
 const berms=play([earthWood,foeAdj],earthWood,JAGGED_BERMS,{mode:'8,5',picks:['East','2 mounds','Stakes: all sides']});assert.ok(berms.ok,berms.why);
 assert.ok(combatTerrainRoster(berms.state,field).some(z=>z.sourceId===JAGGED_BERMS&&z.damage?.type==='piercing'));
 const wall=play([earthWood],earthWood,WOODEN_PALISADE,{mode:'8,5',picks:['North side, going east','40 feet']});assert.ok(wall.ok,wall.why);
 assert.deepEqual(raisedWall(wall.of(earthWood.id),WOODEN_PALISADE)?.hp,[30,30,30,30]);
 const snatcher=play([earthWood,foeAdj],earthWood,SAND_SNATCHER,{mode:'5,5',face:.95});assert.ok(snatcher.ok,snatcher.why);
 assert.ok(snatcher.of('foe').conditions.some(k=>k.name==='Grabbed'||k.name==='Restrained'));
 const spike=play([earthWood,ally],earthWood,SPIKE_SKIN,{target:'ally'});assert.ok(spike.ok,spike.why);
 assert.equal(play(spike.state.map(c=>c.id===earthWood.id?{...c,actionsRemaining:3}:c),earthWood,SPIKE_SKIN,{target:'ally'}).ok,false,'1-hour target immunity');
 const burrow=play([earthWood],earthWood,SWIM_THROUGH_EARTH);assert.ok(burrow.ok,burrow.why);
 const tree=play([earthWood,ally,foeAdj],earthWood,TREE_OF_DUALITY,{mode:'5,5'});assert.ok(tree.ok,tree.why);
 assert.ok(tree.of('ally').currentHp>20);assert.ok(tree.of('foe').conditions.some(k=>k.name==='Dazzled'));

 const metalFire=kineticist('Metal',8,'Elemental Artillery','Scrap Barricade','Conductive Sphere','Lightning Rod','Molten Wire','Crawling Fire','Kindle Inner Flames');
 const target=other(metalFire,'foe',5,5,{ac:1,saves:{fortitude:0,reflex:-20,will:0}});
 const art=play([metalFire,target],metalFire,ELEMENTAL_ARTILLERY,{mode:'4,5',picks:['No junction'],face:.95});assert.ok(art.ok,art.why);
 assert.ok(art.of('foe').currentHp<100);
 const scrap=play([metalFire],metalFire,SCRAP_BARRICADE,{mode:'8,5',picks:['West side, going south','20 feet','No junction']});assert.ok(scrap.ok,scrap.why);
 assert.deepEqual(raisedWall(scrap.of(metalFire.id),SCRAP_BARRICADE)?.edges,[[8,5,1],[8,6,1],[8,7,1],[8,8,1]]);
 const sphere=play([metalFire,target],metalFire,CONDUCTIVE_SPHERE,{mode:'4,5',picks:['No junction'],face:.1});assert.ok(sphere.ok,sphere.why);
 assert.ok(sphere.of('foe').currentHp<100);
 const rod=play([metalFire,target],metalFire,LIGHTNING_ROD,{target:'foe',picks:['No junction'],face:.95});assert.ok(rod.ok,rod.why);
 assert.ok(rod.of('foe').currentHp<100);
 const wire=play([metalFire,target],metalFire,MOLTEN_WIRE,{target:'foe',picks:['No junction'],face:.95});assert.ok(wire.ok,wire.why);
 assert.ok(wire.of('foe').conditions.some(k=>k.name==='Clumsy'));
 assert.ok(wire.of('foe').conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='fire'));
 const crawl=play([metalFire],metalFire,CRAWLING_FIRE,{mode:'4,5'});assert.ok(crawl.ok,crawl.why);
 const kindle=play([metalFire],metalFire,KINDLE_INNER_FLAMES);assert.ok(kindle.ok,kindle.why);assert.equal(kindle.of(metalFire.id).stanceState?.active?.id,KINDLE_INNER_FLAMES);

 const water=kineticist('Water',8,'Impenetrable Fog','Steam Knight');
 const fog=play([water],water,IMPENETRABLE_FOG,{mode:'7,5'});assert.ok(fog.ok,fog.why);
 assert.ok(combatTerrainRoster(fog.state,field).some(z=>z.sourceId===IMPENETRABLE_FOG&&z.difficult&&z.concealment));
 const steam=play([water],water,STEAM_KNIGHT);assert.ok(steam.ok,steam.why);assert.equal(steam.of(water.id).stanceState?.active?.id,STEAM_KNIGHT);
}
console.log('All 20 L6–8 Kineticist board impulses play end-to-end.');
{ // Volcanic Escape: an enemy in the aura who hurts the kineticist is burned, and the kineticist leaps clear.
 const kin={...kineticist('Fire',10,'Volcanic Escape'),reactionAvailable:true},foe=other(kin,'foe',4,5,{maxHp:200,currentHp:200});
 const hurt=(who:Combatant,by:Combatant,damage=5)=>applyCombatDamage([who,by],{targetId:who.id,rawDamage:damage,damageType:'slashing',extra:{attackerId:by.id,strike:true}} as never,by.id,()=>1).state as Combatant[];
 const offered=(state:readonly Combatant[])=>openConditionResponses(state,{encounterId:field.id,round:1}).map(r=>r.actionId);
 const hit=hurt(kin,foe),me=hit[0];
 assert.deepEqual(offered(hit),[VOLCANIC_ESCAPE]);
 const leapt=play(hit,me,VOLCANIC_ESCAPE,{mode:'1,5',face:.99});assert.ok(leapt.ok,leapt.why);
 // 2d6 at 10th level, both sixes, on a failed save. The aura and the reaction are spent.
 assert.equal(leapt.of('foe').currentHp,200-12);
 assert.deepEqual([leapt.of(kin.id).x,leapt.of(kin.id).kineticAuraActive,leapt.of(kin.id).reactionAvailable,leapt.of(kin.id).actionsRemaining],[1,false,false,3]);
 assert.notEqual(roundUseIssue(leapt.of(kin.id),OVERFLOW_USE,{encounterId:field.id,round:1}),undefined);
 assert.equal(play(hit,me,VOLCANIC_ESCAPE,{mode:'9,5'}).ok,false,'no farther than half its Speed');
 const kept=play(hit,me,VOLCANIC_ESCAPE,{mode:'skip'});assert.ok(kept.ok,kept.why);
 assert.deepEqual([kept.of('foe').currentHp,kept.of(kin.id).kineticAuraActive,kept.of(kin.id).reactionAvailable,offered(kept.state)],[200,true,true,[]]);
 for(const [who,by] of [[{...kin,kineticAuraActive:false},foe],[{...kin,reactionAvailable:false},foe],[{...kin,feats:[]},foe],[kin,{...foe,x:9}],[kin,{...foe,side:'pc' as const}]] as [Combatant,Combatant][])assert.deepEqual(offered(hurt(who,by)),[]);
}
{ // Consume Power: resistance to one energy, then that much of it goes into the next metal impulse.
 const kin={...kineticist('Metal',8,'Consume Power','Magnetic Pinions','Metal Carapace'),reactionAvailable:true},foe=other(kin,'foe',5,5,{ac:1});
 const choices=(who:Combatant,type:string)=>reactionSpellChoices([who,foe],{targetId:who.id,packets:[{type,amount:9}]},{turnOwnerId:'foe',encounterId:field.id}).flatMap(c=>c.actionIds);
 assert.deepEqual(['fire','sonic','cold','slashing'].map(t=>choices(kin,t).length),[1,1,0,0]);
 for(const over of [{kineticAuraActive:false},{reactionAvailable:false},{feats:[]}])assert.deepEqual(choices({...kin,...over} as Combatant,'fire'),[]);
 const done=castReactionSpell([kin,foe],kin.id,{targetId:kin.id,eventId:'e',actionId:choices(kin,'fire')[0],natural:10},{turnOwnerId:'foe',encounterId:field.id}),full=done.state[0];
 assert.deepEqual([done.resistance,full.reactionAvailable],[{type:'fire',value:8},false]);
 const harm=(who:Combatant)=>{const r=play([who,foe],who,MAGNETIC_PINIONS,{picks:['foe','No junction']});assert.ok(r.ok,r.why);return {lost:100-r.of('foe').currentHp,left:consumedPower(r.of(kin.id),['impulse','metal'])};};
 const plain=harm(kin),fed=harm(full);
 assert.ok([4,8].includes(fed.lost-plain.lost),'half the level, doubled on a critical hit: '+(fed.lost-plain.lost));
 assert.deepEqual([consumedPower(full,['impulse','metal']),consumedPower(full,['impulse','fire']),fed.left],[4,0,0]);
}
{ // Raised walls stand on the lines between squares: they take up no space, but stop movement and sight until a section is broken.
 const wood=kineticist('Wood',6,'Wooden Palisade'),axe={id:'axe',name:'Greataxe',attackBonus:20,damageDice:3,damageDie:12,damageBonus:6,damageType:'slashing',traits:[],isRanged:false,weaponCategory:'martial',group:'axe',propertyRunes:[],reach:5,reachFt:5,reload:0} as unknown as Combatant['weapons'][number];
 const brute=other(wood,'brute',9,5,{weapons:[axe],heldWeaponHands:{axe:2},actionsRemaining:3,attacksThisTurn:0});
 // From the top edge to the bottom one is 12 squares: two walls of 30 feet would close it, one leaves gaps.
 const raised=play([wood,brute],wood,WOODEN_PALISADE,{mode:'7,3',picks:['West side, going south','30 feet']});assert.ok(raised.ok,raised.why);
 assert.equal(raised.of(wood.id).kineticAuraActive,false);
 const map=projectRaisedWalls(new Map(),raised.state);
 assert.deepEqual([...map.keys()],['7,3','7,4','7,5','7,6','7,7','7,8']);
 assert.equal(checkCreatureLine(raised.of(wood.id),brute,map).blocked,true);
 assert.ok([...map.values()].every(t=>t.terrain==='open'&&t.raised?.west?.heightFt===20&&!t.raised.north));
 // Side by side with the wall between them, two creatures cannot see or reach each other.
 assert.deepEqual([checkCreatureLine({...wood,x:6,y:5},{...brute,x:7},map).blocked,footprintStepFits({...brute,x:7},{...brute,x:6},field,map),footprintStepFits({...brute,x:7},{...brute,x:7,y:4},field,map)],[true,false,true]);
 // Nor flank: the one on the far side threatens nobody.
 const axed={weapons:[axe],heldWeaponHands:{axe:2}},left=other(wood,'left',6,5,{side:'pc',...axed}),right=other(wood,'right',8,5,{side:'pc',...axed}),caught={...brute,x:7};
 assert.deepEqual([isFlankedBy(caught,right,[wood,left,right,caught]),isFlankedBy(caught,right,[raised.of(wood.id),left,right,caught])],[true,false]);
 // Past its end there is a way around, but no squeezing diagonally by the tip.
 assert.deepEqual([footprintStepFits({...brute,x:7,y:2},{...brute,x:6,y:2},field,map),footprintStepFits({...brute,x:7,y:3},{...brute,x:6,y:2},field,map),checkCreatureLine({...wood,x:7,y:3},{...brute,x:6,y:2},map).blocked],[true,false,false]);
 // A Large creature does not fit across it.
 assert.deepEqual([footprintFits({...brute,size:'Large',x:6},field,map),footprintFits({...brute,size:'Large',x:7},field,map)],[false,true]);
 const walk=computeReachableCells({...brute,speedFt:25},field,map,raised.state,'stride');
 assert.deepEqual([walk.has('7,5'),walk.has('6,5'),walk.has('8,5')],[true,false,true]);
 assert.equal(projectRaisedWalls(map,[wood,brute]).size,0,'the ground comes back with the wall gone');
 // It may stand right beside a creature, but not through one, unless that one hovers above it.
 const big=other(wood,'big',9,5,{size:'Large'}),through=(who:Combatant,...picks:string[])=>raisedWall(play([wood,who],wood,WOODEN_PALISADE,{mode:'10,3',picks:['West side, going south',...picks]}).of(wood.id),WOODEN_PALISADE)?.edges.length;
 assert.ok(play([wood,brute],wood,WOODEN_PALISADE,{mode:'9,5',picks:['West side, going south','30 feet']}).ok);
 assert.deepEqual([through(big),through({...big,conditions:[{name:'Flying'}]},'30 feet')],[2,6]);
 // Anyone can hack at a section: AC 10, Hardness 10, 20 Hit Points at 6th level, no critical damage.
 const swing=(state:readonly Combatant[],face:number,weapon='axe')=>{
  const tiles=projectRaisedWalls(new Map(),state),g=at('brute',tiles),sent=dispatchCombatAction(initialCombatantSnapshot([...state]),strikeWallRequest('hack:'+(++n),'brute',7,5,1,weapon),0,g,{next:()=>face});
  const receipt=sent.snapshot.receipts.at(-1);return {ok:receipt?.status==='completed',state:sent.snapshot.state as Combatant[],brute:sent.snapshot.state.find(c=>c.id==='brute')!,said:JSON.stringify(receipt?.events??[])};
 };
 const near=raised.state.map(c=>c.id==='brute'?{...c,x:7}:c);
 assert.equal(swing(raised.state,.5).ok,false,'out of reach');
 const one=swing(near,.3);assert.ok(one.ok);
 // Three 12-sided dice showing 4, and 6: 18 damage, 8 past the Hardness.
 assert.deepEqual(raisedWall(one.state.find(c=>c.id===wood.id)!,WOODEN_PALISADE)?.hp,[20,12,20]);
 assert.deepEqual([one.brute.actionsRemaining,one.brute.attacksThisTurn],[2,1]);assert.match(one.said,/12 of 20 Hit Points left/);
 const broken=swing(near,.99),gap=projectRaisedWalls(new Map(),broken.state);
 assert.deepEqual([...gap.keys()],['7,3','7,4','7,7','7,8']);
 assert.equal(checkCreatureLine(broken.state.find(c=>c.id===wood.id)!,broken.brute,gap).blocked,false);
 // An enemy that cannot get past breaks through instead of standing still.
 const boxed=near.map(c=>c.id==='brute'?{...c,speedFt:0}:c),tiles=projectRaisedWalls(new Map(),boxed),self=boxed.find(c=>c.id==='brute')!;
 const plan=decideEnemyAction(self,boxed,field,tiles,1,[],[],at('brute',tiles),()=>.5);
 assert.deepEqual([plan.type,plan.weapon?.id],['strike-wall','axe']);
 assert.equal(strikeWallChoices(self,boxed,{tileMap:tiles,encounter:field}).length,2,'one button for each section in reach, not for each square');
 // With the whole passage closed it walks up to the wall first, and never through it.
 {
  const hall={...field,gridHeight:6},shut=play([{...wood,y:3},{...brute,x:12,y:3}],{...wood,y:3},WOODEN_PALISADE,{mode:'7,0',picks:['West side, going south','30 feet']});assert.ok(shut.ok,shut.why);
  let state=shut.state.map(c=>c.id==='brute'?{...c,speedFt:15}:c);const steps:string[]=[];
  const g=()=>{const tileMap=projectRaisedWalls(new Map(),state),base=at('brute',tileMap);return {...base,encounter:hall,strike:{...base.strike!,encounter:hall}} as GroundGeometry;};
  for(let i=0;i<4&&steps.at(-1)!=='strike-wall';i++){
   const self=state.find(c=>c.id==='brute')!,d=decideEnemyAction(self,state,hall,g().tileMap,1,[],[],g(),()=>.5);steps.push(d.type);
   if(d.type==='move')state=state.map(c=>c.id==='brute'?{...c,x:d.destX!,y:d.destY!}:c);
   assert.ok(state.find(c=>c.id==='brute')!.x>=7);
  }
  assert.equal(steps[0],'move');assert.equal(steps.at(-1),'strike-wall',steps.join());
 }
 // It ends with the next turn unless Sustained, once a round.
 const endOf=(state:readonly Combatant[],round:number)=>executeEndTurn(initialCombatantSnapshot([...state]),endTurnRequest('end:'+(++n),wood.id),{turnOwnerId:wood.id,round,encounterId:field.id,encounterStartSeconds:0,initiativeOrder:[wood.id,'brute'],sizeGeometry:{encounter:field,tileMap:projectRaisedWalls(new Map(),state)}} as never,0,{next:()=>.5}).snapshot.state;
 const standing=(state:readonly Combatant[])=>!!raisedWall(state.find(c=>c.id===wood.id)!,WOODEN_PALISADE),turn=(state:readonly Combatant[])=>state.map(c=>c.id===wood.id?{...c,actionsRemaining:3}:c);
 const later=turn(endOf(raised.state,1));
 assert.deepEqual([standing(later),standing(endOf(later,2))],[true,false]);
 const me=later.find(c=>c.id===wood.id)!;
 assert.equal(play(raised.state,raised.of(wood.id),WOODEN_PALISADE+':sustain',{round:1}).ok,false,'not in the round it was raised');
 const kept=play(later,me,WOODEN_PALISADE+':sustain',{round:2});assert.ok(kept.ok,kept.why);
 assert.deepEqual([kept.of(wood.id).actionsRemaining,standing(endOf(kept.state,2)),play(kept.state,kept.of(wood.id),WOODEN_PALISADE+':sustain',{round:2}).ok],[2,true,false]);
 assert.equal(play(later,me,WOODEN_PALISADE+':sustain',{round:11}).ok,false,'a minute at most');
}
{ // One broken section brings a Scrap Barricade down on everyone beside it.
 const metal=kineticist('Metal',6,'Scrap Barricade'),fists={id:'fist',name:'Fist',attackBonus:20,damageDice:4,damageDie:12,damageBonus:20,damageType:'bludgeoning',traits:['unarmed'],isRanged:false,weaponCategory:'unarmed',group:'brawling',propertyRunes:[],reachFt:5,reload:0} as unknown as Combatant['weapons'][number];
 const brute=other(metal,'brute',8,5,{weapons:[fists],actionsRemaining:3,attacksThisTurn:0}),bystander=other(metal,'far',12,5);
 const raised=play([metal,brute,bystander],metal,SCRAP_BARRICADE,{mode:'8,5',picks:['West side, going south','30 feet','No junction']});assert.ok(raised.ok,raised.why);
 const tiles=projectRaisedWalls(new Map(),raised.state),sent=dispatchCombatAction(initialCombatantSnapshot(raised.state),strikeWallRequest('smash','brute',8,5,1,'fist'),0,at('brute',tiles),{next:()=>.9}).snapshot;
 assert.equal(sent.receipts.at(-1)?.status,'completed');
 const by=(id:string)=>sent.state.find(c=>c.id===id)!;
 assert.equal(raisedWall(by(metal.id),SCRAP_BARRICADE),undefined);
 // 2d8 showing 8 each, on a failed Reflex save or worse.
 assert.ok([84,68].includes(by('brute').currentHp),String(by('brute').currentHp));assert.equal(by('far').currentHp,100);
 reload(sent,'brute');
}
{ // A diagonal wall leaves no gap at its corners, for walkers or for sight.
 const wood=kineticist('Wood',8,'Wooden Palisade'),foe=other(wood,'foe',9,5);
 const slant=play([wood,foe],wood,WOODEN_PALISADE,{mode:'8,3',picks:['Diagonal, going southwest','30 feet']});assert.ok(slant.ok,slant.why);
 const map=projectRaisedWalls(new Map(),slant.state);
 assert.deepEqual([...map].map(([k,t])=>[k,!!t.raised?.north,!!t.raised?.west]),['8,3','7,4','6,5','5,6'].map(k=>[k,true,true]));
 // Both cross a corner of its steps.
 assert.equal(checkCreatureLine({...wood,x:6,y:4},{...foe,x:7,y:5},map).blocked,true);
 assert.equal(checkCreatureLine({...wood,x:6,y:4},{...foe,x:6,y:3},map).blocked,false);
 assert.equal(footprintStepFits({...foe,x:7,y:5},{...foe,x:6,y:4},field,map),false);
 assert.deepEqual(raisedWall(slant.of(wood.id),WOODEN_PALISADE)?.hp,[30,30]);
}
{ // Fliers hover just above a raised wall: they cross it freely, and see and are seen across it by the line's height.
 const wood=kineticist('Wood',6,'Wooden Palisade'),raised=play([wood],wood,WOODEN_PALISADE,{mode:'7,0',picks:['West side, going south','30 feet']});assert.ok(raised.ok,raised.why);
 const map=projectRaisedWalls(new Map(),raised.state),hall={...field,gridHeight:6};
 const bird=other(wood,'bird',9,5,{conditions:[{name:'Flying'}],speedFt:25}),walker=other(wood,'walker',9,5,{speedFt:25});
 const cells=(who:Combatant,mode:'stride'|'fly'='stride',tiles:Tiles=map,fly=65)=>computeReachableCells(who,hall,tiles,[wood,who],mode,mode==='fly'?fly:undefined);
 assert.deepEqual([cells(bird).get('7,5')?.cost,cells(bird).get('6,5')?.cost],[10,15]);
 // A walker who Flies once and lands climbs 20 feet, which is difficult, and comes down at twice the speed: 50 feet more.
 assert.deepEqual([cells(walker,'fly').get('6,5')?.cost,cells(walker,'fly',map,60).has('6,5'),cells(walker).has('6,5')],[65,false,false]);
 const authored:Tiles=new Map([...map].map(([k,t])=>[k,{x:t.x,y:t.y,terrain:'wall'}]));
 assert.deepEqual([cells(bird,'stride',authored).has('7,5'),cells(walker,'fly',authored).get('6,5')?.cost===15],[false,false],'a wall of the map reaches the ceiling');
 // The whole move plays on the board.
 const flown=dispatchCombatAction(initialCombatantSnapshot([...raised.state,{...walker,alternateSpeeds:{fly:65}}]),moveRequest('over','walker','fly',6,5),0,at('walker',map),{next:()=>.5}).snapshot;
 assert.deepEqual([flown.receipts.at(-1)?.status,spot(flown.state.find(c=>c.id==='walker')!)],['completed','6,5']);
 // Beside the wall it sees over it. the wall hides whoever is low and far from its edge.
 const sees=(a:Combatant,b:Combatant)=>!checkCreatureLine(a,b,map).blocked,put=(c:Combatant,x:number)=>({...c,x});
 assert.deepEqual([sees(put(walker,2),put(bird,7)),sees(put(bird,6),put(walker,12))],[true,true]);
 assert.deepEqual([sees(put(bird,9),put(walker,1)),sees(put(bird,9),put(walker,5)),sees(put(bird,12),put(walker,6))],[false,false,false]);
 assert.equal(sees(put(bird,12),put(bird,2)),true);
 assert.ok(getBurstCells(6,5,10,field,map).has('6,5'));
 assert.ok(!getBurstCells(6,5,10,field,map).has('7,5'),'and nothing on the far side');
}
{ // A bow can chip at a wall, spending its arrow and taking range penalties; runes add their dice, and runes that need a creature do not.
 const wood=kineticist('Wood',6,'Wooden Palisade'),bow={id:'bow',name:'Longbow',attackBonus:9,damageDice:2,damageDie:8,damageBonus:0,damageType:'piercing',traits:[],isRanged:true,rangeIncrementFt:20,weaponCategory:'martial',group:'bow',propertyRunes:[{name:'Flaming'}],reachFt:5,reload:0,equipmentSourceId:'equipment:longbow'} as unknown as Combatant['weapons'][number];
 const archer=(over:Partial<Combatant>={},w:Partial<typeof bow>={})=>({...other(wood,'archer',1,5,{side:'pc',weapons:[{...bow,...w}],heldWeaponHands:{bow:2},actionsRemaining:3,attacksThisTurn:0}),...over}) as Combatant;
 const wall=play([wood],wood,WOODEN_PALISADE,{mode:'10,3',picks:['West side, going south','30 feet']}).state;
 const shoot=(who:Combatant,face=.5)=>{const state=[...wall,who],tiles=projectRaisedWalls(new Map(),state),sent=dispatchCombatAction(initialCombatantSnapshot(state),strikeWallRequest('shot:'+(++n),'archer',10,5,1,'bow'),0,at('archer',tiles),{next:()=>face}).snapshot;
  return {ok:sent.receipts.at(-1)?.status==='completed',said:JSON.stringify(sent.receipts.at(-1)?.events??[]),hp:raisedWall(sent.state.find(c=>c.id===wood.id)!,WOODEN_PALISADE)?.hp,archer:sent.state.find(c=>c.id==='archer')!};};
 const far=shoot(archer()),close=shoot(archer({x:6}));
 assert.ok(far.ok&&close.ok);
 const total=(said:string)=>Number(/Longbow (\d+) vs/.exec(said)?.[1]);
 assert.equal(total(close.said)-total(far.said),2,'40 feet is the second increment');
 // 2d8 and the rune's d6 at .5: 5+5+4 is 14, 4 past the Hardness.
 assert.deepEqual(close.hp,[20,16,20]);
 assert.equal(shoot(archer({},{propertyRunes:[]})).hp?.[1],20,'10 does not get past the Hardness');
 // So can an enemy, and a thrown weapon and its bombs.
 assert.deepEqual([shoot(archer({side:'enemy'})).ok,shoot(archer({x:6},{traits:['thrown 20'],group:'spear'})).ok,shoot(archer({x:6,side:'enemy'},{group:'bomb'})).ok],[true,true,true]);
 assert.equal(shoot(archer({},{reload:1,loaded:false} as never)).ok,false);
 assert.equal(shoot(archer({},{reload:1,loaded:true} as never)).archer.weapons[0].loaded,false);
}
{ // Ground an impulse makes difficult slows whoever walks there, fog included, but not in the air.
 const water=kineticist('Water',8,'Impenetrable Fog'),fog=play([water],water,IMPENETRABLE_FOG,{mode:'8,5'});assert.ok(fog.ok,fog.why);
 assert.ok(temporaryTerrainMovementKeys(fog.state,field,new Map())?.has('8,5'));
 assert.equal(temporaryTerrainMovementKeys(fog.state,field,new Map(),true)?.size??0,0);
 const walker=other(water,'walker',11,5,{speedFt:25}),costs=(state:readonly Combatant[])=>computeReachableCells(walker,field,new Map(),[...state],'stride').get('9,5')?.cost;
 assert.deepEqual([costs([water,walker]),costs([...fog.state,walker])],[10,15]);
}
{ // Jagged Berms: solid mounds with cover, Hit Points of their own, and stakes on the chosen sides.
 const kin=kineticist('Earth',8,'Jagged Berms'),axe={id:'axe',name:'Greataxe',attackBonus:20,damageDice:4,damageDie:12,damageBonus:30,damageType:'slashing',traits:[],isRanged:false,weaponCategory:'martial',group:'axe',propertyRunes:[],reachFt:5,reload:0} as unknown as Combatant['weapons'][number];
 const foe=other(kin,'foe',8,5,{weapons:[axe],heldWeaponHands:{axe:2},actionsRemaining:3,attacksThisTurn:0,speedFt:25});
 const raised=play([kin,foe],kin,JAGGED_BERMS,{mode:'6,4',picks:['South, up to','3 mounds','Stakes: east and west']});assert.ok(raised.ok,raised.why);
 const map=projectRaisedWalls(new Map(),raised.state);
 assert.deepEqual([...map].map(([k,t])=>[k,t.terrain,t.mound?.hp]),['6,4','6,5','6,6'].map(k=>[k,'cover',30]));
 const zone=(state:readonly Combatant[],difficult:boolean)=>combatTerrainRoster(state,field).filter(z=>z.sourceId===JAGGED_BERMS&&z.difficult===difficult).flatMap(z=>z.cells.map(c=>c.x+','+c.y)).sort();
 assert.deepEqual([zone(raised.state,false),zone(raised.state,true)],[['5,4','5,5','5,6','7,4','7,5','7,6'],[]]);
 assert.deepEqual(checkCreatureLine({...kin,x:4},foe,map),{blocked:false,coverBonus:2});
 const cells=(who:Combatant)=>computeReachableCells(who,field,map,[...raised.state.filter(c=>c.id!=='foe'),who],'stride');
 assert.deepEqual([cells(foe).has('6,5'),cells(foe).has('7,5'),cells({...foe,conditions:[{name:'Flying'}]}).has('6,5')],[false,true,true]);
 const near=raised.state.map(c=>c.id==='foe'?{...c,x:7}:c),sent=dispatchCombatAction(initialCombatantSnapshot(near),strikeWallRequest('dig','foe',6,5,2,'axe'),0,at('foe',map),{next:()=>.6}).snapshot;
 assert.equal(sent.receipts.at(-1)?.status,'completed');
 const after=projectRaisedWalls(map,sent.state);
 assert.deepEqual([[...after.keys()],zone(sent.state,false),zone(sent.state,true)],[['6,4','6,6'],['5,4','5,6','7,4','7,6'],['6,5']],'its stakes go with it, and it leaves difficult ground');
 reload(sent,'foe');
}
{ // The map's own walls: what they are made of, what they let through, and how they come down.
 const kin=kineticist('Wood',6),maul=(over:object={})=>({id:'maul',name:'Maul',attackBonus:20,damageDice:3,damageDie:12,damageBonus:10,damageType:'bludgeoning',traits:[],isRanged:false,weaponCategory:'martial',group:'hammer',propertyRunes:[],reachFt:5,reload:0,...over}) as unknown as Combatant['weapons'][number];
 const column=(label:string,rows=6):GridTile[]=>Array.from({length:rows},(_,y)=>({x:7,y,terrain:'wall',blocksLight:true,label})),room=(tiles:GridTile[]):CombatEncounterData=>({...field,gridHeight:6,terrainTiles:tiles});
 const geometry=(enc:CombatEncounterData,s:ReturnType<typeof initialCombatantSnapshot>)=>{const tileMap=projectBattlefieldTiles(enc,s.receipts,s.state),base=at('brute',tileMap);return {...base,encounter:enc,strike:{...base.strike!,encounter:enc}} as GroundGeometry;};
 const brute=other(kin,'brute',8,3,{weapons:[maul()],heldWeaponHands:{maul:2},actionsRemaining:3,attacksThisTurn:0,speedFt:25}),hero={...kin,x:3,y:3};
 const map=(tiles:GridTile[])=>new Map(tiles.map(t=>[t.x+','+t.y,t])),bird={...brute,conditions:[{name:'Flying'}]} as Combatant;
 const sees=(label:string,a:Combatant,b:Combatant)=>{const r=checkCreatureLine(a,b,map(column(label)));return r.blocked?'blocked':r.coverBonus;};
 // A fence hides nobody and gives cover; a courtyard wall hides whoever stands low; indoors nobody sees over.
 assert.deepEqual([sees('Wrought-Iron Estate Fence',hero,brute),sees('Lodge Courtyard Wall',hero,brute),sees('Lodge Courtyard Wall',{...hero,x:1},{...bird,x:8}),sees('Vault Stone Wall',hero,bird)],[2,'blocked',0,'blocked']);
 const over=(label:string,who:Combatant)=>{const enc=room(column(label)),cells=computeReachableCells(who,enc,map(enc.terrainTiles!),[hero,who],'stride');return [cells.has('7,3'),cells.has('6,3')];};
 assert.deepEqual([over('Lodge Courtyard Wall',bird),over('Vault Stone Wall',bird),over('Wrought-Iron Estate Fence',brute)],[[true,true],[false,false],[false,false]]);
 // Two walls that touch at a corner leave no gap to look through.
 assert.equal(checkCreatureLine({...hero,x:6,y:2},{...brute,x:7,y:3},map([{x:7,y:2,terrain:'wall',label:'Vault Stone Wall'},{x:6,y:3,terrain:'wall',label:'Vault Stone Wall'}])).blocked,true);
 // Shut out, the enemy breaks a timber partition: Hardness 10, 40 Hit Points. Then it walks through the rubble.
 const enc=room(column('Interior Timber Partition'));let s=initialCombatantSnapshot([hero,brute]);
 const decide=()=>{const g=geometry(enc,s);return decideEnemyAction(s.state.find(c=>c.id==='brute')!,s.state as Combatant[],enc,g.tileMap,1,[],[],g,()=>.5);};
 const blow=()=>{const d=decide();assert.deepEqual([d.type,d.wallSide,d.destX,d.destY],['strike-wall',3,7,3]);const g=geometry(enc,s);s=dispatchCombatAction(s,nativeEnemyDecisionRequest('blow:'+(++n),s.state.find(c=>c.id==='brute')!,d)!,s.revision,g,{next:()=>.6}).snapshot;assert.equal(s.receipts.at(-1)?.status,'completed');return geometry(enc,s).tileMap.get('7,3')!;};
 // Three 12-sided dice showing 8, and 10: 34, doubled on a critical hit, 58 past the Hardness.
 const down=blow();assert.deepEqual([down.terrain,down.label,down.blocksLight],['difficult','Rubble',false]);
 assert.equal(decide().type,'move');
 assert.ok(decodeEncounterCheckpoint(JSON.stringify({version:1,identity:'impulses',snapshot:s,ownerId:'brute',round:2,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'}),'impulses',undefined,undefined,undefined,undefined,undefined,undefined,enc));
 // A weaker blow leaves it standing with what is left.
 const chip=dispatchCombatAction(initialCombatantSnapshot([hero,{...brute,weapons:[maul({attackBonus:2,damageDice:1})]}]),strikeWallRequest('chip','brute',7,3,3,'maul'),0,geometry(enc,initialCombatantSnapshot([hero,brute])),{next:()=>.6}).snapshot;
 assert.deepEqual([geometry(enc,chip).tileMap.get('7,3')?.wallHp,mapWall(geometry(enc,chip).tileMap.get('7,3'))?.maxHp],[32,40]);
 // Not with a way around, not through rock, not with blows the stone shrugs off, and not with an attack that spares lives.
 const act=(tiles:GridTile[],w=maul())=>{const e=room(tiles),state=[hero,{...brute,weapons:[w]}],g=geometry(e,initialCombatantSnapshot(state));return decideEnemyAction(state[1],state,e,g.tileMap,1,[],[],g,()=>.5).type;};
 assert.notEqual(act(column('Interior Timber Partition',5)),'strike-wall');
 assert.deepEqual([act(column('Cavern Back Wall')),act(column('Vault Stone Wall'),maul({damageDice:1,damageBonus:0})),act(column('Vault Stone Wall'),maul({traits:['nonlethal']})),act(column('Vault Stone Wall'))].map(t=>t==='strike-wall'),[false,false,false,true]);
 const listed=mapWallChoices({...brute,side:'pc'},[hero,brute],geometry(enc,initialCombatantSnapshot([hero,brute])).strike!);
 assert.deepEqual(listed.map(p=>p.x+','+p.y).sort(),['7,2','7,3','7,4'],'in reach of a maul');
}
{ // A bomb in hand bursts on a wall: its damage and splash strike the wall, and whoever stands beside the struck place on the thrower's side is splashed.
 const wood=kineticist('Wood',6,'Wooden Palisade'),fire={id:'fire',name:"Alchemist's Fire",category:'bomb',quantity:2,usedThisSession:0,damageFormula:'4d8',damageType:'fire',splashDamage:3,rangeIncrementFt:20,infused:true,traits:['alchemical','bomb','fire','splash']} as unknown as NonNullable<Combatant['consumables']>[number];
 const raised=play([wood],wood,WOODEN_PALISADE,{mode:'10,3',picks:['West side, going south','30 feet']}).state;
 const bomber=other(wood,'bomber',7,5,{side:'pc',level:6,consumables:[fire],weapons:[],actionsRemaining:3,attacksThisTurn:0}),near=other(wood,'near',9,5),far=other(wood,'far',10,5),off=other(wood,'off',8,5);
 const state=[...raised,bomber,near,far,off],tiles=projectRaisedWalls(new Map(),state),g=at('bomber',tiles);
 assert.deepEqual([...new Set(strikeWallChoices(bomber,state,g.strike!).map(c=>c.weapon))],["Alchemist's Fire"]);
 const toss=(face:number,b=bomber)=>dispatchCombatAction(initialCombatantSnapshot(state.map(c=>c.id==='bomber'?b:c)),strikeWallRequest('toss:'+(++n),'bomber',10,5,1,'bomb-fire'),0,g,{next:()=>face}).snapshot;
 const hit=toss(.5),lost=(s:typeof hit)=>['near','far','off'].map(id=>100-s.state.find(c=>c.id===id)!.currentHp),hp=(s:typeof hit)=>raisedWall(s.state.find(c=>c.id===wood.id)!,WOODEN_PALISADE)?.hp;
 // Four 8-sided dice showing 5, and 3 splash: 23, 13 past the Hardness.
 assert.deepEqual([hit.receipts.at(-1)?.status,hp(hit),lost(hit)],['completed',[20,7,20],[3,0,0]]);
 assert.deepEqual([hit.state.find(c=>c.id==='bomber')!.consumables![0].usedThisSession,hit.state.find(c=>c.id==='bomber')!.attacksThisTurn],[1,1]);
 assert.deepEqual([hp(toss(0)),lost(toss(0))],[[20,20,20],[3,0,0]],'a miss still splashes');
 assert.equal(toss(.5,{...bomber,consumables:[{...fire,damageType:'poison'}]}).receipts.at(-1)?.status??'rejected','rejected','poison does nothing to wood');
 reload(hit,'bomber');
 // On a wall of the map the splash stays on the thrower's side as well, and a critical hit doubles the damage.
 const column=Array.from({length:12},(_,y):GridTile=>({x:9,y,terrain:'wall',label:'Interior Timber Partition'})),enc={...field,terrainTiles:column},snap=initialCombatantSnapshot([wood,{...bomber,ac:15},{...near,x:8,y:4},far,{...off,x:7,y:4}]),map=projectBattlefieldTiles(enc,[],snap.state),b=at('bomber',map);
 const burst=dispatchCombatAction(snap,strikeWallRequest('burst','bomber',9,5,3,'bomb-fire'),0,{...b,encounter:enc,strike:{...b.strike!,encounter:enc}} as GroundGeometry,{next:()=>.95}).snapshot;
 assert.deepEqual([burst.receipts.at(-1)?.status,projectBattlefieldTiles(enc,burst.receipts,burst.state).get('9,5')?.label,lost(burst)],['completed','Rubble',[3,0,0]]);
}
{ // Mounds go wherever they are put, each with its own stakes, and whoever climbs one stands 5 feet up.
 const kin=kineticist('Earth',8,'Jagged Berms'),raised=play([kin],kin,JAGGED_BERMS,{mode:'6,4',picks:['Place mounds','Add a mound to 9, 8','Add a mound to 8, 5','No more mounds','Stakes: choose','Mound 1 (7, 5): no stakes','Mound 2 (9, 8): north and east','Mound 3 (8, 5): east']});
 assert.ok(raised.ok,raised.why);
 const map=projectRaisedWalls(new Map(),raised.state);
 assert.deepEqual([...map].map(([k,t])=>[k,t.elevationFt]),[['6,4',5],['8,7',5],['7,4',5]]);
 assert.deepEqual(combatTerrainRoster(raised.state,field).filter(z=>z.sourceId===JAGGED_BERMS).flatMap(z=>z.cells.map(c=>c.x+','+c.y)).sort(),['8,4','8,6','9,7']);
 const walker=other(kin,'walker',5,4,{side:'pc',speedFt:25,actionsRemaining:3,skills:{athletics:30}}),state=[...raised.state,walker];
 const reach=(who:Combatant,mode:'stride'|'climb'|'step')=>computeReachableCells(who,field,map,state.map(c=>c.id==='walker'?who:c),mode);
 assert.deepEqual([reach(walker,'stride').has('6,4'),reach(walker,'step').has('6,4'),reach(walker,'climb').get('6,4')?.cost],[false,false,5]);
 const go=(s:ReturnType<typeof initialCombatantSnapshot>,mode:'climb'|'stride',x:number,y:number,path:string[])=>dispatchCombatAction(s,moveRequest('mound:'+(++n),'walker',mode,x,y,path),s.revision,at('walker',map),{next:()=>.6}).snapshot;
 const up=go(initialCombatantSnapshot(state),'climb',6,4,['5,4','6,4']),top=up.state.find(c=>c.id==='walker')!;
 assert.deepEqual([up.receipts.at(-1)?.status,top.x,top.zFt],['completed',6,5]);
 assert.equal(checkCreatureLine(top,{...kin,x:9,y:4},map).blocked,false);
 // From the top one walks on to the next mound and steps down unharmed, but is not pushed up from below.
 const on=go(up,'stride',7,4,['6,4','7,4']),off=go(on,'stride',7,3,['7,4','7,3']),who=(s:typeof on)=>s.state.find(c=>c.id==='walker')!;
 assert.deepEqual([[who(on).x,who(on).zFt],[who(off).y,who(off).zFt,who(off).currentHp]],[[7,5],[3,0,100]]);
 assert.deepEqual([footprintStepFits(walker,{...walker,x:6,zFt:5},field,map),footprintStepFits(top,{...top,x:7},field,map)],[false,true]);
 const bird={...walker,conditions:[{name:'Flying'}]} as Combatant;assert.ok(reach(bird,'stride').has('8,4'));
 // A mound that breaks sets down whoever stood on it.
 const axe={id:'axe',name:'Greataxe',attackBonus:20,damageDice:4,damageDie:12,damageBonus:30,damageType:'slashing',traits:[],isRanged:false,weaponCategory:'martial',group:'axe',propertyRunes:[],reachFt:5,reload:0} as unknown as Combatant['weapons'][number];
 const digger=other(kin,'digger',5,5,{weapons:[axe],heldWeaponHands:{axe:2},actionsRemaining:3,attacksThisTurn:0}),dug=dispatchCombatAction(initialCombatantSnapshot([...up.state,digger]),strikeWallRequest('under','digger',6,4,2,'axe'),0,at('digger',map),{next:()=>.6}).snapshot;
 assert.deepEqual([dug.receipts.at(-1)?.status,who(dug).zFt,who(dug).currentHp],['completed',0,100]);
}
{ // Ledges run along one side of a palisade, 16 feet up, and ladders lead to them.
 const wood=kineticist('Wood',6,'Wooden Palisade'),raised=play([wood],wood,WOODEN_PALISADE,{mode:'7,3',picks:['West side, going south','30 feet','Ledges and ladders on the west']});assert.ok(raised.ok,raised.why);
 const climber=other(wood,'climber',6,4,{side:'pc',speedFt:25,actionsRemaining:3,skills:{athletics:30}}),foe=other(wood,'foe',12,4),state=[...raised.state,climber,foe],map=projectRaisedWalls(new Map(),state);
 assert.deepEqual([map.get('7,4')?.raised?.west?.ledge,raisedWall(raised.of(wood.id),WOODEN_PALISADE)?.ledges?.[1]],['far',[6,4]]);
 const ways=(s:readonly Combatant[],id='climber')=>ladderChoices(s.find(c=>c.id===id)!,s,at(id,map).strike!).map(c=>c.way+' '+c.x+','+c.y);
 assert.deepEqual([ways(state),ways(state.map(c=>c.id==='climber'?{...c,x:7}:c))],[['up 6,4'],[]],'only on the side with ladders');
 const act=(s:ReturnType<typeof initialCombatantSnapshot>,way:'up'|'down'|'along'|'jump'|'over',x=6,y=4,face=.5)=>{const next=dispatchCombatAction(s,ladderRequest('ladder:'+(++n),'climber',{way,x,y}),s.revision,at('climber',map),{next:()=>face}).snapshot;assert.equal(next.receipts.at(-1)?.status,'completed',way);return next;},who=(s:{state:readonly Combatant[]})=>s.state.find(c=>c.id==='climber')!;
 // Speed 25 climbs 10 feet on a critical success.
 const first=act(initialCombatantSnapshot(state),'up');assert.deepEqual([perchOf(who(first))?.feet,who(first).zFt,who(first).actionsRemaining],[10,10,2]);
 const top=act(first,'up');assert.deepEqual([perchOf(who(top))?.feet,who(top).zFt],[16,16]);reload(top,'climber');
 // Up there one looks over the wall with cover, and the foe below looks back. From the ground nobody does.
 assert.deepEqual([checkCreatureLine(who(top),foe,map),checkCreatureLine(foe,who(top),map),checkCreatureLine(climber,foe,map).blocked],[{blocked:false,coverBonus:2},{blocked:false,coverBonus:2},true]);
 assert.equal(computeReachableCells(who(top),field,map,[...top.state]).size,0,'no walking off into the air');
 // A push along the ledge leaves one on it. A push off it, whoever pushes, is a fall: 16 feet, half of it damage, and prone.
 const ledgeGrid={gridWidth:20,gridHeight:20},pushed=(ox:number,oy:number,feet:number,extra:Partial<Combatant>={},from=top.state)=>{const s=[...from.map(c=>c.id==='climber'?{...c,...extra}:c),other(wood,'wind',ox,oy)],r=settleRadialForcedMovement(s,'wind','climber',{direction:'away',feet},ledgeGrid,map);return {r,c:r.state.find(c=>c.id==='climber')!};};
 const down16=(c:Combatant)=>[c.x,c.y,c.zFt,c.currentHp,c.conditions.some(k=>k.name==='Prone'),perchOf(c),c.lastFall];
 const kept=pushed(6,3,10);assert.deepEqual([kept.r.status,kept.c.y,kept.c.zFt,perchOf(kept.c)?.y,kept.c.currentHp],['moved',6,16,6,100]);
 const off=pushed(7,4,10);assert.deepEqual([off.r.distanceFt,...down16(off.c)],[5,5,4,0,92,true,undefined,{feet:16,damage:8,count:1}],'the fall ends the push');
 assert.deepEqual(down16(pushed(7,4,5,{hasCatFall:true}).c),[5,4,0,97,true,undefined,{feet:16,damage:3,count:1}],'Cat Fall takes 10 feet off');
 assert.equal(pushed(7,4,5,{hasCatFall:true,skillRanks:{acrobatics:4}} as never).c.currentHp,100);
 assert.deepEqual(down16(pushed(7,4,5,{},first.state).c),[5,4,0,95,true,undefined,{feet:10,damage:5,count:1}],'and off a ladder, from as high as one was');
 assert.equal(pushed(5,4,10).r.status,'blocked','the wall holds');
 assert.deepEqual(down16(applyForcedMovementPlacement(top.state,'climber',{x:5,y:5,zFt:16}).find(c=>c.id==='climber')!),[5,5,0,92,true,undefined,{feet:16,damage:8,count:1}]);
 // With a reaction left it tries to hold on (Reflex or Acrobatics, DC 15; 10 on a ladder), and lies at the edge if it does. With no hand free only a critical success will do.
 const sure={fortitude:0,reflex:40,will:0},hold=(extra:object,from=top.state)=>pushed(7,4,10,{reactionAvailable:true,freeHands:1,heldWeaponHands:undefined,skills:{acrobatics:-20},saves:{fortitude:0,reflex:-20,will:0},...extra} as Partial<Combatant>,from);
 const held=hold({saves:sure});assert.deepEqual([held.r.status,held.r.distanceFt,held.c.x,held.c.zFt,held.c.currentHp,held.c.conditions.some(k=>k.name==='Prone'),held.c.reactionAvailable,held.c.lastFall?.saved],['moved',0,6,16,100,true,false,'edge']);
 assert.deepEqual(hold({saves:sure}).c,held.c,'worked out again, it comes out the same');
 const mantel=hold({level:6,masterCombatantId:undefined,skills:{acrobatics:-20,athletics:40},feats:[{id:'rm',publishedFeatSourceId:'feats:FJK7JTLSgugRIlvS',name:'Rapid Mantel',level:2,category:'Skill',summary:'',ruleStatus:'resolved'}]});
 assert.deepEqual([mantel.c.lastFall?.saved,mantel.c.lastFall?.check?.statistic,mantel.c.conditions.some(k=>k.name==='Prone')],['edge','Athletics',false],'Rapid Mantel holds on with Athletics and stands');
 const slips=hold({});assert.deepEqual([slips.c.x,slips.c.zFt,slips.c.currentHp,slips.c.reactionAvailable,slips.c.lastFall?.check?.dc],[5,0,92,false,15]);
 const rung=hold({saves:sure},first.state);assert.deepEqual([perchOf(rung.c)?.feet,rung.c.conditions.length,rung.c.lastFall?.check?.dc],[10,0,10]);
 // Whoever can Fly may slow the fall instead, whatever made it fall.
 const arrested=hurtByFall([{...climber,reactionAvailable:true,saves:sure,alternateSpeeds:{fly:30}} as Combatant],'climber',40)[0];
 assert.deepEqual([arrested.currentHp,arrested.reactionAvailable,arrested.lastFall?.saved,arrested.conditions.length],[100,false,'arrest',0]);
 // Any edge is the same: 20 feet down is 10 damage, whatever does the pushing.
 const cliff=new Map([['3,2',{x:3,y:2,terrain:'open' as const,elevationFt:-20}]]),edge=settleRadialForcedMovement([other(wood,'wind',1,2),other(wood,'falls',2,2)],'wind','falls',{direction:'away',feet:10},ledgeGrid,cliff);
 assert.deepEqual(down16(edge.state[1]),[3,2,-20,90,true,undefined,{feet:20,damage:10,count:1}]);
 const along=act(top,'along',6,6);assert.deepEqual([who(along).y,who(along).zFt,who(along).currentHp],[6,16,100]);
 assert.equal(perchOf(applyNonTraversalPlacement(along.state,'climber',{x:2,y:2,zFt:0}).find(c=>c.id==='climber')!),undefined);
 // Over the top and down the far side: 20 feet for most, and a climb for whoever has the Speed for it.
 const fresh=(s:typeof top,extra:Partial<Combatant>={})=>({...s,state:s.state.map(c=>c.id==='climber'?{...c,actionsRemaining:3,...extra}:c)});
 assert.deepEqual(ways(top.state).filter(w=>w.startsWith('over')),['over 7,4']);
 const over=act(fresh(top),'over',7,4);assert.deepEqual(down16({...who(over)}),[7,4,0,90,true,undefined,undefined]);reload(over,'climber');
 const spider=act(fresh(top,{alternateSpeeds:{climb:25}} as never),'over',7,4);assert.deepEqual([who(spider).x,who(spider).zFt,who(spider).currentHp],[7,0,100]);
 // Enemies take a ladder to whoever is on a ledge, and over a wall there is no way around. One with a climb Speed takes it wherever it is quicker.
 const claw={id:'claw',name:'Claw',attackBonus:20,damageDice:1,damageDie:6,damageBonus:4,damageType:'slashing',traits:[],propertyRunes:[],weaponCategory:'unarmed',group:'brawling',isRanged:false,reachFt:5,reload:0} as unknown as Combatant['weapons'][number];
 const raider=(x:number,y:number,extra:Partial<Combatant>={})=>other(wood,'climber',x,y,{speedFt:25,actionsRemaining:3,attacksThisTurn:0,skills:{athletics:30},weapons:[claw],...extra});
 const plays=(start:Combatant[],limit=8,ground=new Map() as typeof map)=>{let snap=initialCombatantSnapshot(start);const did:string[]=[];for(let i=0;i<limit;i++){
  snap={...snap,state:snap.state.map(c=>c.id==='climber'?{...c,actionsRemaining:3}:c)};
  const me=snap.state.find(c=>c.id==='climber')!,tiles=projectRaisedWalls(ground,snap.state),g=at('climber',tiles),d=decideEnemyAction(me,[...snap.state],field,tiles,1,[],[],g as never,()=>.5);
  did.push(d.type==='ladder'?d.ladder!.way:d.type);
  if(!['ladder','move','stand'].includes(d.type))break;
  const request=d.type==='move'?moveRequest('raid:'+(++n),me.id,d.moveMode==='climb'?'climb':'stride',d.destX!,d.destY!):nativeEnemyDecisionRequest('raid:'+(++n),me,d)!;snap=dispatchCombatAction(snap,request,snap.revision,g,{next:()=>.5}).snapshot;assert.equal(snap.receipts.at(-1)?.status,'completed',d.type);
 }return {did,snap};};
 const party=raised.state.map(c=>c.id===wood.id?{...c,x:18,y:18}:c),lookout=(x:number)=>setPerch(other(wood,'lookout',x,8,{side:'pc'}),{ownerId:wood.id,x,y:8,feet:16,groundFt:0},field.id);
 const up=plays([...party.map(c=>({...c,defeated:c.id!==wood.id})),lookout(6),raider(2,4)]);
 assert.deepEqual([up.did.includes('up'),up.did.at(-1)],[true,'strike'],up.did.join());assert.ok(perchOf(who(up.snap)),'and fights from up there');
 // Something Large takes the ladder and the wall as well, in a space of its own size.
 for(const away of [9,10,12]){const huge=plays([...party.map(c=>({...c,defeated:true})),other(wood,'prey',away,6,{side:'pc'}),raider(5,6,{size:'Large',spaceSquares:2} as never)],12,new Map([0,1,2,9,10,11].map(y=>['7,'+y,{x:7,y,terrain:'wall' as const}])) as never);
 assert.deepEqual([huge.did.includes('up'),huge.did.includes('over'),who(huge.snap).x>=7],[true,true,true],away+huge.did.join());}
 // Mounds across the only way are climbed.
 {
  const digger=kineticist('Earth',8,'Jagged Berms'),dug=play([digger],digger,JAGGED_BERMS,{mode:'8,4',picks:['South, up to','3 mounds','Stakes: no stakes']});assert.ok(dug.ok,dug.why);
  const gap=new Map([0,1,2,3,7,8,9,10,11].map(y=>['8,'+y,{x:8,y,terrain:'wall' as const}])),across=plays([...dug.state.map(c=>c.id===digger.id?{...c,x:1,y:1,defeated:true}:c),other(wood,'prey',11,5,{side:'pc'}),raider(6,5)],10,gap as never);
  assert.ok(who(across.snap).x>8,across.did.join()+' '+who(across.snap).x);
 }
 // Whatever an enemy decides, the board plays: a decision nobody carries out would end its turn.
 const decided=readFileSync('src/lib/rules/combat/enemyAI.ts','utf8').match(/^  type: ('.*);$/m)![1].match(/'[a-z-]+'/g)!,board=readFileSync('src/components/executeLegacyEnemyTurn.ts','utf8');
 assert.deepEqual([decided.length>40,decided.filter(type=>!board.includes('decision.type==='+type)&&!board.includes('decision.type === '+type))],[true,[]]);
 // Climbing leaves a square, so a foe beside the ladder may answer it. The climb goes on.
 const lurker=other(wood,'lurker',5,5,{side:'enemy',weapons:[claw],heldWeaponHands:undefined,sourceCharacterId:undefined,hasReactiveStrike:true,reactionAvailable:true,attacksThisTurn:0,actionsRemaining:0}),lurked=(()=>{const g=at('climber',map),windowed={...g,strike:{...g.strike!,defensiveWindows:true}};
  const open=dispatchCombatAction(initialCombatantSnapshot([...raised.state,climber,lurker]),ladderRequest('lurked','climber',{way:'up',x:6,y:4}),0,windowed,{next:()=>.5}).snapshot;assert.ok(open.pending,'the foe is asked');
  let done=resumeCombatAction(open,{id:'lurk',transactionId:'lurked',windowId:open.pending.windowId,choiceId:open.pending.choices[0].id},open.revision,windowed,{next:()=>.5}).snapshot;
  for(let i=0;done.pending&&i<6;i++)done=resumeCombatAction(done,{id:'lurk'+i,transactionId:'lurked',windowId:done.pending.windowId,choiceId:null},done.revision,windowed,{next:()=>.5}).snapshot;
  return who(done);})();
 assert.deepEqual([(perchOf(lurked)?.feet??0)>0,lurked.currentHp<100],[true,true]);
 // Its way around the wall is short, so it walks, unless it climbs and that is quicker still.
 const prey=other(wood,'prey',7,6,{side:'pc'}),nobody=party.map(c=>({...c,defeated:true}));
 const longer=new Map([1,2,9,10,11].map(y=>['7,'+y,{x:7,y,terrain:'wall' as const}]));
 const round=plays([...nobody,prey,raider(6,6)]),scales=plays([...nobody,prey,raider(6,6,{alternateSpeeds:{climb:25}} as never)],8,longer as never);
 const reached=(r:typeof round)=>creatureDistanceFt(who(r.snap),r.snap.state.find(c=>c.id==='prey')!)<=5;
 assert.deepEqual([round.did.includes('up'),reached(round),scales.did.slice(0,3),reached(scales)],[false,true,['move','up','over'],true],round.did.join());assert.equal(who(scales.snap).currentHp,100);
 // No way around: rock closes the ends, so everybody takes the ladder, and the fall.
 const rock=[...Array(12)].flatMap((_,y)=>map.get('7,'+y)?.raised?.west?[]:[{x:7,y,terrain:'wall' as const},{x:6,y,terrain:'wall' as const}]),shut=new Map(rock.map(t=>[t.x+','+t.y,t]));
 const boxed=plays([...nobody,{...prey,x:9},raider(3,6)],12,shut as never);
 assert.deepEqual([boxed.did.includes('over'),reached(boxed)],[true,true],boxed.did.join());assert.equal(who(boxed.snap).currentHp,90);
 // Down by the ladder, or straight down: 16 feet is 8 damage, and prone.
 const down=act({...top,state:top.state.map(c=>c.id==='climber'?{...c,actionsRemaining:3}:c)},'down');assert.deepEqual([who(down).zFt,who(down).currentHp],[6,100]);
 const jumped=act({...top,state:top.state.map(c=>c.id==='climber'?{...c,actionsRemaining:3}:c)},'jump');
 const fallen=(c:Combatant)=>[c.zFt,c.currentHp,c.conditions.some(k=>k.name==='Prone'),perchOf(c)];
 assert.deepEqual(fallen(who(jumped)),[0,92,true,undefined]);
 // The section under one breaks, or the wall's time is up: the same fall.
 const axe={id:'axe',name:'Greataxe',attackBonus:20,damageDice:4,damageDie:12,damageBonus:30,damageType:'slashing',traits:[],isRanged:false,weaponCategory:'martial',group:'axe',propertyRunes:[],reachFt:5,reload:0} as unknown as Combatant['weapons'][number];
 const hewer=other(wood,'hewer',7,4,{weapons:[axe],heldWeaponHands:{axe:2},actionsRemaining:3,attacksThisTurn:0}),hewn=dispatchCombatAction(initialCombatantSnapshot([...top.state,hewer]),strikeWallRequest('hew','hewer',7,4,1,'axe'),0,at('hewer',map),{next:()=>.6}).snapshot;
 assert.equal(hewn.receipts.at(-1)?.status,'completed');assert.deepEqual(fallen(who(hewn)),[0,92,true,undefined]);
 let later=[...top.state] as Combatant[];
 for(const round of [1,2])later=executeEndTurn(initialCombatantSnapshot(later),endTurnRequest('fade:'+(++n),wood.id),{turnOwnerId:wood.id,round,encounterId:field.id,encounterStartSeconds:0,initiativeOrder:[wood.id,'climber'],sizeGeometry:{encounter:field,tileMap:projectRaisedWalls(new Map(),later)}} as never,0,{next:()=>.5}).snapshot.state as Combatant[];
 assert.equal(raisedWall(later.find(c=>c.id===wood.id)!,WOODEN_PALISADE),undefined);assert.deepEqual(fallen(who({state:later})),[0,92,true,undefined]);
 const elsewhere=dispatchCombatAction(initialCombatantSnapshot([...top.state,hewer]),strikeWallRequest('hew2','hewer',7,6,1,'axe'),0,at('hewer',map),{next:()=>.6}).snapshot;
 assert.equal(perchOf(who(elsewhere))?.feet,16);
}
console.log('Raised walls block, break, collapse and expire.');
