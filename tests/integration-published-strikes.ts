// Actual builder -> encounter -> Strike transaction. Expected range and
// frightened/off-guard arithmetic is independently reviewed from Player Core.
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {initialCombatantSnapshot,dispatchCombatAction,previewBasicAction,strikeRequest,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {decodeFixtureCheckpoint} from './integration-checkpoint-authority';
import type {CombatEncounterData,CharacterSheet} from '../src/types/pf2e';

const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');
assert.ok(wolf);
assert.equal(lookupCompendiumFeat('Far Shot')?.sourceId,'feats:r6dvGxru3FWNLVE2');
assert.equal(lookupCompendiumFeat('Dread Striker')?.sourceId,'feats:9SYnbjFgyucjhN5e');
const noRoll={next:()=>{throw Error('Unavailable or replayed action must not roll');}};
function fixture(cls:'Ranger'|'Rogue',level:number,feat:string|undefined,weaponId:string,targetX:number,frightened=0,offGuard=false){
 const draft={...createRecommendedDraft(cls,level),primaryWeaponId:weaponId,secondaryWeaponId:'',shieldId:'none',attachCompanion:false,selectedFeats:feat?[feat]:[]};
 const built=buildCharacterSheetFromDraft(draft);
 // A valid previously spent hero point avoids opening an optional decision
 // window; no attack statistics, equipment, or enemy defenses are altered.
 // Select ordinary Scout exploration before initialization. Rogue's default
 // Avoid Notice creates Hidden/Undetected and requires a separate route.
 const sheet=JSON.parse(JSON.stringify({...built,heroPoints:0,explorationActivity:'Scout'})) as CharacterSheet;
 assert.equal(sheet.feats.some(f=>f.name===feat),!!feat&&level>=4);
 const encounter:CombatEncounterData={id:'g-strike-'+cls+'-'+level+'-'+targetX,title:'Published Strike verification',subtitle:'Verification only',description:'Builder acquisition and native Strike',severity:'Low',xpReward:0,gridWidth:90,gridHeight:6,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[instantiateCreature({compendiumId:wolf!.id,id:'strike-wolf',spawnX:targetX,spawnY:1})]};
 const actors=initializeCombatants([sheet],encounter,[]);
 // Round two fixture: no surprise-attack or first-turn benefits. Frightened
 // and Off-Guard are explicit pre-existing encounter conditions, not a
 // claimed verification of the action that originally caused them.
 const state=actors.map(a=>({...a,firstRoundActive:false,firstTurnStarted:true,
  ...(a.side==='enemy'?{conditions:[...a.conditions,...(frightened?[{name:'Frightened' as const,value:frightened}]:[]),...(offGuard?[{name:'Off-Guard' as const}]:[])]}:{})}));
 const hero=state.find(a=>a.side==='pc')!,enemy=state.find(a=>a.side==='enemy')!;
 const weapon=hero.weapons.find(w=>w.id==='wpn-b-'+weaponId);
 assert.ok(weapon,'Missing builder weapon '+weaponId);
 assert.ok(hero.heldWeaponHands?.[weapon.id],'Primary equipment must be held');
 assert.equal(enemy.ac,wolf!.ac);
 const geometry={encounter,tileMap:new Map(),strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:2,turnOwnerId:hero.id}};
 return {sheet,encounter,hero,enemy,weapon,geometry,snapshot:initialCombatantSnapshot(state)};
}
type Fixture=ReturnType<typeof fixture>;
function attack(f:Fixture,id:string){
 const req=strikeRequest(id,f.hero.id,f.enemy.id,f.weapon.id);
 const initial=JSON.stringify(f.snapshot);
 const p=previewBasicAction(f.snapshot,req,f.geometry);
 assert.ok(p.route==='resolver'&&p.result.allowed,id+' '+JSON.stringify(p));
 assert.equal(JSON.stringify(f.snapshot),initial);
 // Natural 1 selects a miss for this low-level cohort. No damage roll is
 // needed; the native check receipt still exposes range and effective AC.
 let rolls=0;
 const result=dispatchCombatAction(f.snapshot,req,0,f.geometry,{next:()=>{assert.equal(++rolls,1,'Miss must not roll damage');return 0;}});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(rolls,1);
 const receipt=result.snapshot.receipts[0],actor=result.snapshot.state.find(a=>a.id===f.hero.id)!;
 const event=receipt.events.find(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.ok(event,'Missing actual Strike check event');
 assert.equal(actor.actionsRemaining,2);
 assert.equal(actor.attacksThisTurn,1);
 assert.equal(result.snapshot.state.find(a=>a.id===f.enemy.id)!.currentHp,f.enemy.currentHp);
 assert.equal(JSON.stringify(f.snapshot),initial);
 const identity=encounterCheckpointIdentity('worker-g','strike','none',[f.sheet],[]);
 const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:result.snapshot,ownerId:f.hero.id,round:2,sequence:1,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const restored=decodeFixtureCheckpoint(JSON.stringify(checkpoint),identity,[f.sheet],f.encounter,[]);
 assert.deepEqual(restored.snapshot,JSON.parse(JSON.stringify(result.snapshot)));
 const replay=dispatchCombatAction(restored.snapshot,req,0,f.geometry,noRoll);
 assert.deepEqual(replay.snapshot,restored.snapshot);
 return event.data;
}
function rejected(f:Fixture,id:string){
 const r=strikeRequest(id,f.hero.id,f.enemy.id,f.weapon.id);
 const result=dispatchCombatAction(f.snapshot,r,f.snapshot.revision,f.geometry,noRoll);
 assert.deepEqual(result.snapshot,f.snapshot);
}

// Shortbow published increment 60 feet. At 65 feet the ordinary attacker
// takes -2; Far Shot doubles the increment and removes that penalty.
let longbowBlocked=false;
for(const weaponId of ['shortbow','longbow']){
 const increment=weaponId==='shortbow'?60:100;
 const x=1+increment/5+1;
 const base=fixture('Ranger',4,undefined,weaponId,x);
 const trained=fixture('Ranger',4,'Far Shot',weaponId,x);
 assert.equal(base.weapon.rangeIncrementFt,increment);
 assert.equal(trained.weapon.rangeIncrementFt,increment,'Derived property must not bake twice');
 // The native pilot currently rejects the builder's exact "Volley 30 ft"
 // trait spelling. Keep this route gap visible and require atomic rejection;
 // do not edit a weapon's traits to manufacture an executable fixture.
 if(weaponId==='longbow'){
  const p=previewBasicAction(trained.snapshot,strikeRequest('longbow-guard',trained.hero.id,trained.enemy.id,trained.weapon.id),trained.geometry);
  if(p.route==='resolver'&&!p.result.allowed){
   assert.ok(trained.weapon.traits.includes('Volley 30 ft'));
   assert.ok(p.result.issues.some(x=>x.message==='Unsupported weapon trait'),JSON.stringify(p));
   const q=previewBasicAction(base.snapshot,strikeRequest('longbow-guard-base',base.hero.id,base.enemy.id,base.weapon.id),base.geometry);
   assert.ok(q.route==='resolver'&&!q.result.allowed&&q.result.issues.some(x=>x.message==='Unsupported weapon trait'),JSON.stringify(q));
   rejected(base,'longbow-rejected-base');rejected(trained,'longbow-rejected-trained');
   longbowBlocked=true;continue;
  }
 }
 const ordinary=attack(base,'ordinary-'+weaponId);
 const doubled=attack(trained,'doubled-'+weaponId);
 assert.equal(ordinary.bonus,base.weapon.attackBonus-2);
 assert.equal(doubled.bonus,trained.weapon.attackBonus);
 assert.equal(ordinary.ac,doubled.ac);
}
// 365 feet is beyond a normal shortbow's six increments but inside Far Shot.
const ordinaryFar=fixture('Ranger',4,undefined,'shortbow',74);
const doubledFar=fixture('Ranger',4,'Far Shot','shortbow',74);
rejected(ordinaryFar,'normal-max-range');
assert.equal(attack(doubledFar,'far-shot-max-range').bonus,doubledFar.weapon.attackBonus-6);

// Dread Striker: frightened applies its status penalty to everyone; the
// additional off-guard circumstance penalty applies only to the owner.
for(const weaponId of ['shortsword','shortbow']){
 const x=weaponId==='shortsword'?2:3;
 const normal=fixture('Rogue',4,undefined,weaponId,x,2);
 const trained=fixture('Rogue',4,'Dread Striker',weaponId,x,2);
 const unafraid=fixture('Rogue',4,'Dread Striker',weaponId,x,0);
 assert.equal(attack(normal,'normal-frightened-'+weaponId).ac,wolf.ac-2);
 assert.equal(attack(trained,'dread-frightened-'+weaponId).ac,wolf.ac-4);
 assert.equal(attack(unafraid,'dread-unafraid-'+weaponId).ac,wolf.ac);
 const already=fixture('Rogue',4,'Dread Striker',weaponId,x,2,true);
 assert.equal(attack(already,'dread-already-offguard-'+weaponId).ac,wolf.ac-4);
}

// Exact held equipment authority, not simply possession of a weapon record.
// Stow then attempt Strike (rejected without cost/RNG), redraw and Strike.
const equipped=fixture('Ranger',4,'Far Shot','shortbow',14);
const stow=equipmentRequest('g-stow',equipped.hero.id,'basic:stow',{kind:'weapon',weaponId:equipped.weapon.id});
const stowed=dispatchCombatAction(equipped.snapshot,stow,0,equipped.geometry,noRoll).snapshot;
const stowedHero=stowed.state.find(a=>a.id===equipped.hero.id)!;
assert.equal(stowedHero.actionsRemaining,2);
assert.ok(stowedHero.weapons.some(w=>w.id===equipped.weapon.id));
assert.equal(stowedHero.heldWeaponHands?.[equipped.weapon.id],undefined);
rejected({...equipped,snapshot:stowed},'g-stowed-strike');
const foreign=equipmentRequest('g-foreign-draw',equipped.hero.id,'basic:draw',{kind:'weapon',weaponId:'not-owned'});
assert.deepEqual(dispatchCombatAction(stowed,foreign,stowed.revision,equipped.geometry,noRoll).snapshot,stowed);
const draw=equipmentRequest('g-redraw',equipped.hero.id,'basic:draw',{kind:'weapon',weaponId:equipped.weapon.id});
const drawn=dispatchCombatAction(stowed,draw,stowed.revision,equipped.geometry,noRoll).snapshot;
const drawnHero=drawn.state.find(a=>a.id===equipped.hero.id)!;
assert.equal(drawnHero.actionsRemaining,1);
assert.ok(drawnHero.heldWeaponHands?.[equipped.weapon.id]);
const done=dispatchCombatAction(drawn,strikeRequest('g-redrawn-strike',equipped.hero.id,equipped.enemy.id,equipped.weapon.id),drawn.revision,equipped.geometry,{next:()=>0}).snapshot;
assert.equal(done.state.find(a=>a.id===equipped.hero.id)!.actionsRemaining,0);
assert.equal(done.state.find(a=>a.id===equipped.hero.id)!.attacksThisTurn,1);
assert.equal(done.receipts.at(-1)?.events.find(e=>e.type==='check.before'&&e.data.kind==='attack')?.data.bonus,equipped.weapon.attackBonus);
console.log('Published Far Shot / Dread Striker native Strike and equipment ownership journeys; bounded mechanical evidence only.');


const farShot={id:'feats:r6dvGxru3FWNLVE2',sourceFile:'feats/class/ranger/level-4/far-shot.json',test:'tests/integration-published-strikes.ts'};
const dread={id:'feats:9SYnbjFgyucjhN5e',sourceFile:'feats/class/rogue/level-4/dread-striker.json',test:'tests/integration-published-strikes.ts'};
export const publishedStrikeChecks=[
 {...farShot,scope:'native-strike-shortbow-range-and-held-ownership'},
 {...dread,scope:'native-strike-frightened-target-ac-melee-and-ranged'},
 ...(!longbowBlocked?[{...farShot,scope:'native-strike-longbow-range'}]:[])
];
export const publishedStrikeBlockers=longbowBlocked?[{...farShot,scope:'native-strike-longbow-range',reason:'published-volley-trait-spelling-rejected-by-native-strike'}]:[];
