import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {publishedEnemyStrikeAttachment} from '../src/lib/rules/integration/lowLevelMonsterPassives';
import {constantGhostTouch} from '../src/lib/rules/imports/creatureConstants';
import {strikeWeaponEffectIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {buildTileMap} from '../src/lib/combatEngine';
import {defenseActor,defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {ownedStrikeSaveRider} from '../src/lib/rules/integration/strikeSaveRider';
import {parseStrikeSaveRider} from '../src/lib/rules/integration/strikeSaveRiderGrammar';
import {bottleGeometry} from './monster-rules.wisp-and-dockhand.cases';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';

// Reviewed source rider rows outside the default-on catalog (Monster Core).
const tiles=buildTileMap([]);
const plan=(a:Combatant,t:Combatant,weaponName:string,critical=false)=>{
 const w=a.weapons.find(v=>v.name===weaponName)!;
 return planStrikeDamage(a,t,w,[a,t],1,critical,false,false,{tileMap:tiles},()=>1).extraPackets;
};
const living={...guardTarget,traits:['humanoid'],conditions:[]} as Combatant;
const undead={...living,traits:['undead']} as Combatant,construct={...living,traits:['construct']} as Combatant;

// Greater Herexen: Heretic's Smite adds 2d6 spirit to holy creatures only.
const herexen=defenseActor('Greater Herexen'),dagger=herexen.weapons.find(w=>w.name==='Dagger')!;
assert.ok(herexen.monsterSaveRoot);
assert.equal(publishedEnemyStrikeAttachment(herexen,dagger),true);
assert.equal(strikeWeaponEffectIssue(herexen,dagger),undefined);
assert.equal(plan(herexen,living,'Dagger').some(p=>p.type==='spirit'),false);
assert.equal(plan(herexen,{...living,traits:['holy']} as Combatant,'Dagger').find(p=>p.type==='spirit')?.amount,2);
assert.equal(plan(herexen,{...living,traits:['holy']} as Combatant,'Dagger',true).find(p=>p.type==='spirit')?.amount,4);

// Shepherd's Touch: void to living, vitality to undead, nothing to neither; ghost touch.
for(const [name,weapons,dice] of [['Morrigna',['Bo Staff'],4],['Yamaraj',['Claw','Tail'],3]] as const){
 const a=defenseActor(name);
 assert.ok(a.monsterSaveRoot,name);
 for(const weaponName of weapons){
  const w=a.weapons.find(v=>v.name===weaponName)!;
  assert.equal(strikeWeaponEffectIssue(a,w),undefined,name+' '+weaponName);
  assert.equal(constantGhostTouch(a),true);
  assert.equal(strikeDamageSource(a,w)?.ghostTouch,true);
  assert.deepEqual(plan(a,living,weaponName).filter(p=>p.type==='void'||p.type==='vitality'),[{type:'void',amount:dice}]);
  assert.deepEqual(plan(a,undead,weaponName).filter(p=>p.type==='void'||p.type==='vitality'),[{type:'vitality',amount:dice}]);
  assert.deepEqual(plan(a,construct,weaponName).filter(p=>p.type==='void'||p.type==='vitality'),[]);
 }
 // Every compound rider needs its own owner: Web Wrappings now has a
 // compiled Grab, whereas the three-effect Jaws still lack venom coverage.
 for(const w of a.weapons.filter(v=>!(weapons as readonly string[]).includes(v.name)&&v.attackEffects?.includes('spirit-touch'))){
  if(w.attackEffects?.length===2){
   assert.equal(strikeWeaponEffectIssue(a,w),undefined);
   assert.ok(strikeWeaponEffectIssue({...a,abilities:a.abilities?.filter(v=>v.ruleSlug!=='spirit-touch')},w));
  }else assert.ok(strikeWeaponEffectIssue(a,w),name+' '+w.name+' stays refused');
 }
 assert.equal(constantGhostTouch({...a,monsterSaveRoot:undefined}),false);
}

// Save riders on hit: Blinding Sulfur (incapacitation) and Vitality Drain.
const strikeWith=(name:string,weaponName:string,target:Combatant,saveRoll:number)=>{
 const encounter=defenseEncounter(name),a={...defenseActor(name),x:3,y:0,zFt:0},w=a.weapons.find(v=>v.name===weaponName)!;
 if(!['Morrigna','Yamaraj'].includes(name))assert.ok(ownedStrikeSaveRider(a,w),name);
 assert.equal(strikeWeaponEffectIssue(a,w),undefined,name);
 const g={encounter,tileMap:tiles,strike:{...bottleGeometry.strike,encounter,tileMap:tiles,round:1,nowSeconds:120,turnOwnerId:a.id}};
 let n=0;
 const r=dispatchCombatAction(initialCombatantSnapshot([a,target]),strikeRequest('rider-'+name,a.id,target.id,w.id),0,g,{next:()=>n++===0?0.99:saveRoll});
 assert.ok(r.route.route==="resolver"&&r.route.result.status==="completed",JSON.stringify((r.route as {result?:{issues?:unknown}}).result?.issues));
 return r.snapshot.state.find(c=>c.id===target.id)!;
};
const victim={...living,x:4,y:0,zFt:0,level:5,heroPoints:0,reactionAvailable:false,currentHp:300,maxHp:300} as Combatant;
const blinded=strikeWith('Sulfur Zombie','Fist',victim,0);
assert.equal(blinded.conditions.find(c=>c.name==='Blinded')?.durationRounds,10,'critical failure blinds for 1 minute');
assert.equal(strikeWith('Sulfur Zombie','Fist',victim,0.99).conditions.some(c=>c.name==='Blinded'),false,'critical success');
const drained=strikeWith('Skulltaker','Claw',{...victim,level:18},0);
assert.equal(drained.conditions.find(c=>c.name==='Drained')?.value,2);
assert.equal(drained.conditions.find(c=>c.name==='Doomed')?.value,1);
// Read from text: the four printed degrees, and a duration for its own group only.
const sinful=(roll:number)=>strikeWith('Envyspawn','Jaws',{...victim,level:2,saves:{fortitude:8,reflex:8,will:8}},roll).conditions.map(c=>[c.name,c.value,c.durationRounds]);
assert.deepEqual(sinful(0),[['Sickened',2,undefined],['Enfeebled',2,10]]);
assert.deepEqual(sinful(0.3),[['Sickened',2,undefined]]);
assert.deepEqual(sinful(0.5),[['Sickened',1,undefined]]);
assert.deepEqual(sinful(0.99),[]);
// "Damaged by" needs damage; "a living creature" needs one.
assert.equal(strikeWith('Draugr','Fist',victim,0).conditions.find(c=>c.name==='Sickened')?.value,2);
assert.equal(strikeWith('Draugr','Fist',{...victim,resistances:[{type:'physical',value:99}]} as Combatant,0).conditions.length,0);
assert.equal(strikeWith('Rhu-Chalik','Tendril',victim,0).conditions.find(c=>c.name==='Sickened')?.value,1);
assert.equal(strikeWith('Rhu-Chalik','Tendril',{...victim,traits:['construct']} as Combatant,0).conditions.length,0);
// Wording the grammar does not read stays closed.
for(const text of [
 "A creature hit by the beast's jaws must succeed at a @Check[fortitude|dc:20] save or become Slowed 1. Further failed saves increase the value.",
 "A creature hit by the beast's jaws must succeed at a @Check[fortitude|dc:20] save or become Drained 1 for 24 hours.",
 "A creature hit by the beast's jaws while grabbed must succeed at a @Check[fortitude|dc:20] save or become Drained 1.",
 "The target takes 5 damage. A creature hit by the beast's jaws must succeed at a @Check[fortitude|dc:20] save or become Drained 1."])
 assert.equal(parseStrikeSaveRider(text),undefined,text);
assert.ok(parseStrikeSaveRider("A creature hit by the beast's jaws must succeed at a @Check[fortitude|dc:20] save or become Drained 1."));
// Magical Strikes keep one damage source with the rider packet (native dispatch).
for(const [name,weaponName] of [['Yamaraj','Claw'],['Yamaraj','Tail']] as const)assert.ok(strikeWith(name,weaponName,victim,0.5).currentHp<victim.currentHp,name);
console.log('Reviewed enemy Strike riders (Heretic\'s Smite, Shepherd\'s Touch, Blinding Sulfur, Vitality Drain) passed.');

import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {settledEncounterVitality} from '../src/lib/rules/integration/sessionVitality';
import {combatConditionCandidates,skillPenaltyTag} from '../src/lib/rules/integration/combatConditionModifiers';
import {campaignAfflictionDue,planCampaignAfflictionAdvance} from '../src/lib/campaigns/campaignAfflictions';
import type {CharacterSheet} from '../src/types/pf2e';

{
 const bite=(target:Combatant,roll=0)=>strikeWith('Abrikandilu','Jaws',target,roll);
 const value=(actor:Combatant)=>actor.conditions.find(c=>c.name==='Loathsome Bite')?.value;
 assert.equal(value(bite(victim,0.99)),undefined);
 assert.equal(value(bite({...victim,immunities:['mental']})),undefined);
 let target=victim;
 for(const expected of [1,2,3,3]){
  target=bite({...target,currentHp:300});
  assert.equal(value(target),expected);
 }
 for(const skill of ['deception','diplomacy','intimidation','performance'] as const)assert.equal(combatConditionCandidates(target,skillPenaltyTag(skill)).find(c=>c.source==='loathsome-bite')?.value,-3);
 assert.ok(!combatConditionCandidates(target,skillPenaltyTag('medicine')).some(c=>c.source==='loathsome-bite'));
 const candidates=combatConditionCandidates(target,'attack-spell','cha');
 assert.equal(candidates.find(c=>c.source==='loathsome-bite')?.value,-3);
 assert.ok(!combatConditionCandidates(target,'spell-dc','cha').some(c=>c.source==='loathsome-bite'));
 assert.ok(!combatConditionCandidates(target,'attack-spell','wis').some(c=>c.source==='loathsome-bite'));
 const rows=settledEncounterVitality(target).conditions;
 for(const days of [0,1,2,3]){
  const live=advanceElapsedConditions(rows,120+days*86400);
  assert.equal(value({...target,conditions:live}),days===3?undefined:3-days);
 }
 assert.equal(campaignAfflictionDue({pc:rows},86519),false);
 assert.ok(campaignAfflictionDue({pc:rows},86520));
 const result=planCampaignAfflictionAdvance({completedSessions:[],activeSessionId:'test'},
  {sessionId:'test',clock:{totalMinutes:1442}},0,[{id:'pc'} as CharacterSheet],{pc:300},{pc:rows},()=>{throw Error('No daily roll');});
 assert.equal(result?.conditions.pc.find(c=>c.name==='Loathsome Bite')?.value,2);
}

import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {enemyTurnIssues} from '../src/lib/rules/integration/enemyGreenlight';
{
 const actor={...defenseActor('Abrikandilu'),x:0,y:0,zFt:0};
 const encounter={...defenseEncounter('Abrikandilu'),ambientLight:'bright' as const,pcSpawns:[{x:1,y:0}],terrainTiles:[]};
 const jaws=actor.weapons.find(w=>w.name==='Jaws')!;
 assert.ok(ownedStrikeSaveRider(actor,jaws)?.failurePenalty);
 assert.deepEqual(strikeGreenlightIssues(actor,jaws.id,encounter),[],'Daily curse uses authoritative probe clock');
 const result=enemyTurnIssues(actor,encounter);
 assert.ok(!result.ai.some(i=>i.includes('Missing published penalty placement or clock')),JSON.stringify(result));
}
console.log('Abrikandilu clock-dependent Jaws greenlight and tactical turn regression.');

// Condition-specific defenses must consume the reviewed rider branches in
// the actual Strike, not merely work in a standalone save check.
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import type {ImportedFeat} from '../src/types/pf2e';
{
 const origin=defenseActor('Skulltaker');
 const w=origin.weapons.find(v=>v.name==='Claw')!;
 const row=ownedStrikeSaveRider(origin,w)!;
 const feat={id:'feats:FqrfyUtoBWJNnSi6',name:'Pain Tolerance',category:'Class',level:6,publishedFeatSourceId:'feats:FqrfyUtoBWJNnSi6'} as ImportedFeat;
 const plain:Combatant={...victim,className:'Fighter',level:18,feats:[],saves:{...victim.saves,fortitude:28}};
 const baseline=resolveRolledEffectSave(plain,row.save,11,row.dc,row.traits,[],origin.traits).rollTotal;
 const borderline={...plain,saves:{...plain.saves,fortitude:plain.saves.fortitude+row.dc-1-baseline}};
 const failed=strikeWith('Skulltaker','Claw',borderline,.51);
 assert.ok(failed.conditions.some(c=>c.name==='Drained'),'unprotected target fails by one');
 const protectedTarget=strikeWith('Skulltaker','Claw',{...borderline,feats:[feat]},.51);
 assert.equal(protectedTarget.conditions.some(c=>c.name==='Drained'||c.name==='Doomed'),false,'owned condition defense changes the rider outcome');
 const wrongSource=strikeWith('Skulltaker','Claw',{...borderline,feats:[{...feat,id:'fixture:wrong',publishedFeatSourceId:'feats:wrong'}]},.51);
 assert.ok(wrongSource.conditions.some(c=>c.name==='Drained'),'unowned defense must not apply');
}

// Published magical riders must reach the existing magical-save defense.
// Monster Warden was already consumed by the attack against AC; do not
// mistakenly apply its one-use bonus to the subsequent save as well.
import {classStanceState} from '../src/lib/earlyClassFeatures';
{
 const origin=defenseActor('Abrikandilu');
 const row=ownedStrikeSaveRider(origin,origin.weapons.find(w=>w.name==='Jaws')!)!;
 const plain:Combatant={...victim,className:'Magus',playerSubclass:'Sparkling Targe',stanceState:classStanceState('Arcane Cascade'),shield:undefined,shieldHeld:false,conditions:[],saves:{...victim.saves,will:9}};
 const baseline=resolveRolledEffectSave(plain,row.save,11,row.dc,row.traits,[],origin.traits,{magical:true}).rollTotal;
 const target={...plain,saves:{...plain.saves,will:plain.saves.will+row.dc-1-baseline}};
 const reward={name:'Monster Warden' as const,vsId:origin.id};
 const other={...reward,vsId:'different-creature'};
 const failed=strikeWith('Abrikandilu','Jaws',target,.51);
 assert.ok(failed.conditions.some(c=>c.name==='Loathsome Bite'));
 const defended:Combatant={...target,conditions:[{name:'Magic Shield'}]};
 assert.equal(resolveRolledEffectSave(defended,row.save,11,row.dc,row.traits,[],origin.traits,{magical:true}).rollTotal,row.dc);
 assert.ok(!strikeWith('Abrikandilu','Jaws',defended,.51).conditions.some(c=>c.name==='Loathsome Bite'));
 const afterAttack=strikeWith('Abrikandilu','Jaws',{...target,conditions:[reward,other]},.51);
 assert.ok(afterAttack.conditions.some(c=>c.name==='Loathsome Bite'));
 assert.ok(!afterAttack.conditions.some(c=>c.name==='Monster Warden'&&c.vsId===origin.id));
 assert.ok(afterAttack.conditions.some(c=>c.name==='Monster Warden'&&c.vsId===other.vsId));
}

// The actual hit and its replay must both use the authoritative elapsed
// clock, even when the rider itself does not apply a daily penalty.
import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const origin=defenseActor('Skulltaker');
 const row=ownedStrikeSaveRider(origin,origin.weapons.find(w=>w.name==='Claw')!)!;
 const plain:Combatant={...victim,level:18,saves:{...victim.saves,fortitude:28}};
 const baseline=resolveRolledEffectSave(plain,row.save,11,row.dc,row.traits,[],origin.traits,{magical:true}).rollTotal;
 const target={...plain,saves:{...plain.saves,fortitude:plain.saves.fortitude+row.dc-1-baseline}};
 const def:CompiledEffectDefinition={source:{id:'spell-effects:stride-save-clock-fixture',kind:'spell',name:'Timed save defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:stride-save-clock-fixture/rule:0',selectors:['fortitude'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const defend=(start:number):Combatant=>({...target,compiledEffects:activateCompiledEffect(emptyCompiledEffects(),def,{id:'rider-clock-defense',originId:target.id,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:start}})});
 assert.ok(strikeWith('Skulltaker','Claw',target,.51).conditions.some(c=>c.name==='Drained'));
 assert.ok(!strikeWith('Skulltaker','Claw',defend(61),.51).conditions.some(c=>c.name==='Drained'));
 assert.ok(strikeWith('Skulltaker','Claw',defend(60),.51).conditions.some(c=>c.name==='Drained'));
}

// A ranged printed sanctification trait applies to the same direct damage
// event, without claiming the ammunition's magic, materials, or runes.
import {publishedRangedDamageContext} from '../src/lib/rules/integration/strikeTraitAdmission';
import {strikeWeaponNativeIssues} from '../src/lib/rules/integration/strikeWeaponCapability';
{
 const actor={...defenseActor('Abrikandilu'),x:0,y:0,zFt:0,actionsRemaining:3};
 const encounter={...defenseEncounter('Abrikandilu'),ambientLight:'bright' as const,gridWidth:12,gridHeight:8,pcSpawns:[{x:5,y:0}],terrainTiles:[]};
 const w=actor.weapons.find(w=>w.name==='Hurled Debris')!;
 assert.ok(publishedRangedDamageContext(actor,w,encounter));
 assert.deepEqual(strikeWeaponNativeIssues(actor,w,encounter),[]);
 assert.equal(publishedRangedDamageContext(actor,{...w,traits:['holy']},encounter),false);
 const target={...victim,x:4,y:0,weaknesses:[{type:'unholy',value:5}],currentHp:300,maxHp:300};
 const g={encounter,tileMap:tiles,strike:{...bottleGeometry.strike,encounter,tileMap:tiles,turnOwnerId:actor.id,nowSeconds:120,round:1}};
 const shot=dispatchCombatAction(initialCombatantSnapshot([actor,target]),strikeRequest('unholy-debris',actor.id,target.id,w.id),0,g,{next:()=>0.99});
 assert.ok(shot.route.route==='resolver'&&shot.route.result.status==='completed',JSON.stringify(shot.route));
 const damage=shot.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='combat.damage'||c.type==='strike.damage');
 assert.ok(damage,JSON.stringify(shot.snapshot.receipts.at(-1)?.changes));
 assert.equal((damage.data.damageSource as {sanctification?:string})?.sanctification,'unholy');
 assert.ok(shot.snapshot.state[1].currentHp<300);
}
console.log('Abrikandilu native ranged sanctification with exact source and damage receipt passed.');

// Drain Life: the named Strike starts the drain, then every Strike of the spirit deepens it, up to 4.
{
 const drain=(target:Combatant,weapon:string,roll=0)=>strikeWith('Nemhaith',weapon,{...target,currentHp:target.maxHp},roll);
 const value=(actor:Combatant)=>actor.conditions.find(c=>c.name==='Drained')?.value;
 const healthy={...victim,level:15,currentHp:900,maxHp:900} as Combatant;
 assert.equal(value(drain(healthy,'Spirit Dart')),undefined,'a dart cannot start the drain');
 assert.equal(value(drain(healthy,'Spirit Tendril',0.99)),undefined);
 assert.equal(value(drain({...healthy,traits:['construct']},'Spirit Tendril')),undefined);
 let target=healthy;
 for(const [weapon,expected] of [['Spirit Tendril',2],['Spirit Dart',3],['Spirit Tendril',4],['Spirit Dart',4]] as const){
  target=drain(target,weapon);
  assert.equal(value(target),expected,weapon);
 }
 assert.equal(value(drain({...healthy,conditions:[{name:'Drained',value:1}]},'Spirit Dart')),1,'another source is not this drain');
}

// Riders the text grammar cannot read, on a reaction as on the creature's own turn: each is settled with the hit.
{
 const {anchorAgainstPush}=await import('../src/lib/rules/integration/bladeBrake');
 const {beginCastRequest}=await import('../src/lib/rules/integration/beginCast');
 const {resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const struck=(name:string,weapon:string,face=.6,over:Partial<Combatant>={})=>{
  const a=defenseActor(name),w=a.weapons.find(v=>v.name===weapon)!;assert.ok(w,name+' '+weapon);
  const foe={...a,x:1,y:1,zFt:0,reactionAvailable:true,hasReactiveStrike:true,weapons:[w],heldWeaponHands:undefined,conditions:[]} as Combatant;
  const hero={...guardTarget,id:'struck',x:2,y:1,zFt:0,ac:10,currentHp:900,maxHp:900,tempHp:0,heroPoints:0,conditions:[],immunities:[],resistances:[],weaknesses:[],traits:['human'],saves:{fortitude:-20,reflex:-20,will:-20},...over} as Combatant;
  const encounter={...defenseEncounter(name),gridWidth:8,gridHeight:8},g={encounter,tileMap:new Map(),movementConsequences:{encounterLevel:1,hazardsDisabled:true,turnOwnerId:hero.id},strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:hero.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true}};
  let s=dispatchCombatAction(initialCombatantSnapshot([foe,hero]),beginCastRequest('begin',hero.id),0,g as never,{next:()=>face}).snapshot;assert.ok(s.pending,name);
  for(let i=0;s.pending&&i<9;i++)s=resumeCombatAction(s,{id:'r'+i,transactionId:'begin',windowId:s.pending.windowId,choiceId:s.pending.choices.find(c=>c.reactorId===foe.id)?.id??null},s.revision,g as never,{next:()=>face}).snapshot;
  return s.state.find(c=>c.id===hero.id)!;
 };
 const has=(c:Combatant)=>c.conditions.map(k=>k.name+(k.value===undefined?'':' '+k.value)).sort();
 assert.deepEqual(has(struck('Warsworn','Corpse Wave')),['Doomed 1','Drained 2']);
 const immune=struck('Warsworn','Corpse Wave',.6,{saves:{fortitude:60,reflex:0,will:0}} as never);assert.deepEqual([has(immune),immune.sourceScopedEffects?.length],[[],1]);
 const shadowed=struck('Shadow Giant','Fist');assert.deepEqual(has(shadowed),['Dimmed Sight 1','Drained 1']);
 const caught=struck('Abendego Jailer','Mancatcher').conditions[0];assert.deepEqual([caught.name,caught.spellDC,caught.escapeFailureDamage?.formula],['Grabbed',27,'2d6']);
 assert.deepEqual([has(struck('Marut','Fist')),has(struck('Marut','Fist',.6,{conditions:[{name:'Blinded'}]}))],[['Blinded'],['Blinded','Deafened']]);
 const bled=struck('Vilderavn','Jaws').conditions[0];assert.deepEqual([bled.name,bled.damageFormula,bled.counteractTarget?.dc],['Persistent Damage','2d6',35]);
 const warped=[.01,.2,.3,.45,.6,.7,.8,.95].map(f=>struck('Keketar','Claw',f,{ac:-60}));
 assert.deepEqual(new Set(warped.flatMap(has).map(x=>x.split(' ')[0])).size,8,JSON.stringify(warped.map(has)));
 assert.ok(warped.some(c=>c.tempHp>0&&c.conditions[0].name==='Confused'));
 const hunt=(conditions:Combatant['conditions'])=>900-struck('Shianshi Waymaker','Greatsword',.6,{conditions,ac:30}).currentHp;assert.ok(hunt([{name:'Frightened',value:1}])>hunt([]));
 assert.equal(strikeWeaponEffectIssue(defenseActor('Dullahan'),defenseActor('Dullahan').weapons.find(w=>w.name==='Keen Longsword')!),undefined);
 assert.ok(has(struck('Urveth','Stinger')).includes('Affliction'));assert.ok(has(struck('Giant Viper','Fangs')).includes('Affliction'));
 // Blade Brake is a manipulate action: a foe beside the fighter may answer it, and a critical hit stops it.
 const claw={id:'claw',name:'Claw',attackBonus:20,damageDice:1,damageDie:6,damageBonus:4,damageType:'slashing',traits:[],isRanged:false,reachFt:5,reload:0,propertyRunes:[],weaponCategory:'unarmed',group:'brawling'} as unknown as Combatant['weapons'][number];
 const fighter={...guardTarget,id:'fighter',x:2,y:1,zFt:0,ac:28,currentHp:200,maxHp:200,heroPoints:0,conditions:[],reactionAvailable:true} as Combatant,brute={...fighter,id:'brute',side:'enemy',x:1,weapons:[claw],heldWeaponHands:undefined,sourceCharacterId:undefined,hasReactiveStrike:true} as Combatant;
 const field={encounter:bottleGeometry.encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:brute.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true} as never;
 const brake=(face:number)=>{const met=anchorAgainstPush([brute,fighter],'fighter',{id:'push',rootId:'push'},field,{next:()=>face});return [met.anchored,met.state.find(c=>c.id==='brute')!.reactionAvailable,met.changes[0].type==='strike.reaction'&&met.changes[0].entityId==='fighter'];};
 assert.deepEqual([brake(.5),brake(.99)],[[true,false,false],[false,false,true]]);
}
console.log('Reviewed on-hit riders settle on reaction Strikes; Blade Brake is answered.');

// Shared source-owned save outcomes can coexist with a subsequent maneuver,
// but an omitted or substituted rider cannot grant the weapon permission.
{
 const a=defenseActor('Hyaenodon'),w=a.weapons.find(v=>v.name==='Jaws')!;
 assert.equal(strikeWeaponEffectIssue(a,w),undefined);
 for(const effect of w.attackEffects??[]){
  const altered={...w,attackEffects:w.attackEffects!.filter(x=>x!==effect)};
  assert.equal(ownedStrikeSaveRider({...a,weapons:[altered]},altered),undefined);
 }
 const targeted={...victim,saves:{fortitude:0,reflex:0,will:0}};
 assert.equal(strikeWith('Hyaenodon','Jaws',targeted,0).conditions.find(c=>c.name==='Wounded')?.value,1);
 // A ranged carrier uses its actual source, with the same explicit outcomes.
 const leaf=strikeWith('Leaf Leshy','Seedpod',targeted,0);
 assert.equal(leaf.conditions.find(c=>c.name==='Deafened')?.durationRounds,10);
 // Any attempted save can grant immunity, including on failure; it must not
 // suppress that failure's condition or permit a second roll while immune.
 const first=strikeWith('Irnakurse','Tentacle',targeted,0);
 assert.equal(first.conditions.find(c=>c.name==='Stunned')?.value,4);
 assert.ok(first.sourceScopedEffects?.some(e=>e.sourceId.includes('/rider:')));
 const withoutStun={...first,conditions:[],currentHp:300};
 assert.equal(strikeWith('Irnakurse','Tentacle',withoutStun,0).conditions.some(c=>c.name==='Stunned'),false);
 // Two different named melee carriers can deepen the same condition.
 const one=strikeWith('Thanadaemon','Bo Staff',targeted,0);
 assert.equal(one.conditions.find(c=>c.name==='Drained')?.value,1);
 const two=strikeWith('Thanadaemon','Claw',{...one,currentHp:300},0);
 assert.equal(two.conditions.find(c=>c.name==='Drained')?.value,2);
 // Critical hit changes the failed-save condition severity independently
 // of the save degree. Existing conditions from other sources also count.
 assert.equal(strikeWith('Voidworm','Tail',{...targeted,x:3},0).conditions.find(c=>c.name==='Stupefied')?.value,2);
 const otherSickened={...targeted,conditions:[{name:'Sickened' as const,value:3,sourceId:'another'}]};
 const sickened=strikeWith('Globster','Tendril',otherSickened,0);
 assert.equal(Math.max(...sickened.conditions.filter(c=>c.name==='Sickened').map(c=>c.value??0)),4);
 const otherStupefied={...targeted,conditions:[{name:'Stupefied' as const,value:2,sourceId:'another'}]};
 const warped=strikeWith('Vrolikai','Stinger',otherStupefied,0);
 assert.equal(Math.max(...warped.conditions.filter(c=>c.name==='Stupefied').map(c=>c.value??0)),3);
 assert.equal(warped.conditions.find(c=>c.name==='Confused')?.durationRounds,10);
 // Long effects follow elapsed campaign seconds, survive encounter settlement,
 // and do not silently expire merely because the combat ends.
 const hour=strikeWith('Formian Mageslayer','Claw',targeted,0);
 const stupefied=settledEncounterVitality(hour).conditions.find(c=>c.name==='Stupefied');
 assert.equal(stupefied?.expiresAtSeconds,3720);
 assert.equal(advanceElapsedConditions([stupefied!],3719).length,1);
 assert.equal(advanceElapsedConditions([stupefied!],3720).length,0);
}
console.log('Source-owned compound, ranged, temporary immunity, repeated-hit and elapsed Strike saves passed.');
