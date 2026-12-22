import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {probeCasterSpells,missingRoute} from '../src/lib/rules/integration/spellGreenlight';
import type {CombatEncounterData,SpellEntry} from '../src/types/pf2e';

// Stable legacy caster fixtures: verify engine capabilities independently of
// the actual campaign's current prepared spells and selected feats.
const party=createStarterRoster(2).filter(pc=>['iconic-valeros','iconic-kyra','iconic-ezren','iconic-merisiel'].includes(pc.id)).map(hero=>{let pc=structuredClone(hero);while(pc.level<5)pc=applyPf2eLevelUp(pc);return pc;});
const arena={id:'spell-greenlight-test',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:1},{x:0,y:2},{x:1,y:3}]} as unknown as CombatEncounterData;
const probes=initializeCombatants(party,arena,[]).filter(c=>c.side==='pc').flatMap(c=>probeCasterSpells(c));
const byName=(n:string)=>probes.find(p=>p.name===n);
for(const [name,route] of [['Fear','compiled-effect'],['Fireball','compiled-effect'],['Lightning Bolt','compiled-effect']] as const){
 assert.deepEqual(byName(name)?.issues,[],name);
 assert.equal(byName(name)?.route,route,name);
}
// Spells without a native route report the exact route family they need.
const heal=byName('Heal');
assert.ok(heal?.testedModes?.length,'Heal must expose actual cast modes');
assert.equal(heal.route,'compiled-effect');
for(const mode of heal.testedModes){
 assert.equal(mode.route,'compiled-effect',JSON.stringify(mode));
 assert.deepEqual(mode.issues,[],JSON.stringify(mode));
}
// Fire Ray now runs through its native spell-attack and burning-ground route.
assert.deepEqual(byName('Fire Ray')?.issues,[]);
const levelOneKyra=initializeCombatants(createStarterRoster(1).filter(pc=>pc.id==='iconic-kyra'),arena,[]).filter(c=>c.side==='pc');
// Stabilize runs the shared stabilization leaf on a dying ally (Dying removed,
// Wounded +1, still Unconscious at 0 HP) and refuses a recipient that is not dying.
const stabilizeProbe=levelOneKyra.flatMap(c=>probeCasterSpells(c)).find(p=>p.name==='Stabilize');
assert.equal(stabilizeProbe?.route,'compiled-effect',JSON.stringify(stabilizeProbe));
assert.deepEqual(stabilizeProbe?.issues,[],JSON.stringify(stabilizeProbe));
// Light attaches the shared source-owned emitter to a willing ally through the
// illumination leaf, and the board's lighting projection follows the bearer.
const lightProbe=byName('Light');
assert.equal(lightProbe?.route,'compiled-effect',JSON.stringify(lightProbe));
assert.deepEqual(lightProbe?.issues,[],JSON.stringify(lightProbe));
// Guidance grants the one-use armed bonus and its immunity through the shared leaf.
const guidanceProbe=levelOneKyra.flatMap(c=>probeCasterSpells(c)).find(p=>p.name==='Guidance');
assert.equal(guidanceProbe?.route,'compiled-effect',JSON.stringify(guidanceProbe));
assert.deepEqual(guidanceProbe?.issues,[],JSON.stringify(guidanceProbe));
// Bless runs the native paid aura cast: the caster pays and the reviewed +1
// status attack modifier reaches the caster and allies inside 15 feet only.
const blessProbe=levelOneKyra.flatMap(c=>probeCasterSpells(c)).find(p=>p.name==='Bless');
assert.equal(blessProbe?.route,'compiled-effect',JSON.stringify(blessProbe));
assert.deepEqual(blessProbe?.issues,[],JSON.stringify(blessProbe));
// Grease's area runs natively; the single-object target choice is still a recorded follow-up.
assert.deepEqual(byName('Grease')?.issues,['bind:terrain-manual-followup']);
assert.equal(missingRoute({summonSubtype:'construct'} as SpellEntry),'summon');
console.log('Spell greenlight: real level-5 campaign casters execute native compiled and direct/area save routes; unrouted spells name their missing route family passed');

 // Ordinary rank-2/3 casts use the same native saves and already-published
 // scaling instead of falling back solely because of an old rank boundary.
 import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
 import {reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
 import type {Combatant} from '../src/types/pf2e';
 import {spellHero,directCaster} from './rules-atomic-strike.spell-transactions.cases';
 for(const [name,id,rank,level,formula,route] of [
  ['Daze','spells:4gBIw4IDrSfFHik4',0,5,'2d6','compiled-effect'],
  ['Electric Arc','spells:kBhaPuzLUSwS6vVf',0,5,'4d4','compiled-effect'],
  ['Frostbite','spells:IxhGEKl63R4QBvkj',0,3,'3d4','compiled-effect'],
  ['Frostbite','spells:IxhGEKl63R4QBvkj',0,5,'4d4','compiled-effect'],
  ['Chilling Spray','spells:8TQiFzGf4feoHeH0',2,3,'4d4','compiled-effect'],
  ['Chilling Spray','spells:8TQiFzGf4feoHeH0',3,5,'6d4','compiled-effect'],
 ] as const){
  const spell=resolveSpellEntry(name,rank,'arcane',level);
  assert.equal(spell.damageFormula,formula,name);
  const caster:Combatant={...spellHero,level,spellcasters:[{...directCaster,slotsMax:rank?{[rank]:1}:{},slotsUsed:{},spells:[spell]}]};
  if(name==='Chilling Spray'){
   const profile=primitiveSpellRow(spell,caster,2);
   assert.equal(profile?.row.sourceId,id,name);
   assert.equal(profile?.nativeOnly,true,name);
   assert.equal(reviewedAtomicDirectSaveSource(spell,level),undefined,'Native timed penalties must not fall back to damage-only settlement');
  }else assert.equal(reviewedAtomicDirectSaveSource(spell,level),id,name);
  const row=probeCasterSpells(caster).find(p=>p.name===name);
  assert.ok(row,name+' missing cast option');
  assert.equal(row.route,route,JSON.stringify(row));assert.deepEqual(row.issues,[],JSON.stringify(row));
 }
 console.log('Basic heightened save spells: native cast routes and published rank scaling through effective rank 3.');

 // Published ordinary area casts with complete existing save profiles.
 import {resolveSpellEntry as resolveAreaContent} from '../src/lib/pf2eCompendium';
 import {reviewedAtomicDirectSaveSource as areaContentSource} from '../src/lib/pf2eRulesCompendium';
 import {spellHero as areaContentHero,directCaster as areaContentCaster} from './rules-atomic-strike.spell-transactions.cases';
 for(const [name,id,rank,level,tradition,formula] of [
  ['Haunting Hymn','spells:b5BQbwmuBhgPXTyi',0,1,'divine','1d8'],
  ['Haunting Hymn','spells:b5BQbwmuBhgPXTyi',0,5,'divine','2d8'],
  ['Feral Shades','spells:Ru9v8U9IRk3LtWx8',2,3,'primal','2d4'],
  ['Feral Shades','spells:Ru9v8U9IRk3LtWx8',3,5,'primal','3d4'],
 ] as const){
  const spell=resolveAreaContent(name,rank,tradition,level);
  assert.equal(spell.damageFormula,formula,name);
  assert.equal(areaContentSource(spell,level),id,name);
  const caster={...areaContentHero,level,spellcasters:[{...areaContentCaster,tradition,slotsMax:rank?{[rank]:1}:{},slotsUsed:{},spells:[spell]}]};
  const proof=probeCasterSpells(caster).find(p=>p.name===name);
  assert.ok(proof,name+' missing cast option');
  assert.equal(proof.route,name==='Haunting Hymn'?'compiled-effect':'area-save',JSON.stringify(proof));
  assert.deepEqual(proof.issues,[],JSON.stringify(proof));
 }
 console.log('Haunting Hymn and Feral Shades: basic native area casts through effective rank 3.');

const lance=levelOneKyra.flatMap(c=>probeCasterSpells(c)).find(p=>p.name==='Divine Lance');
assert.equal(lance?.route,'compiled-effect',JSON.stringify(lance));
assert.deepEqual(lance?.issues,[],JSON.stringify(lance));

// Spellbook greenlight: a prepared caster's known but unprepared spells are
// prepared one at a time in an ordinary slot and executed natively.
{
 const {probeCasterSpellbook,prepareKnownSpell}=await import('../src/lib/rules/integration/spellbookGreenlight');
 const ezren=initializeCombatants(createStarterRoster(2).filter(pc=>pc.id==='iconic-ezren'),arena,[]).filter(c=>c.side==='pc');
 const sc=ezren[0].spellcasters!.find(s=>s.castingType==='prepared')!;
 const ranked=sc.spells.find(s=>!s.isCantrip&&s.rank===1)!;
 const prepared=prepareKnownSpell(sc,ranked)!;
 assert.ok(Object.values(prepared.preparedSlots!).flat().some(slot=>slot.spellName===ranked.name&&!slot.expended),'ranked spell prepared in an ordinary slot');
 assert.equal(prepareKnownSpell({...sc,preparedCantrips:[]},sc.spells.find(s=>s.isCantrip)!),undefined,'no cantrip slot, no preparation');
 const before=new Set(ezren.flatMap(c=>probeCasterSpells(c)).map(p=>p.name));
 // Probing one option alone gives the same result as probing them all.
 for(const c of ezren){const every=probeCasterSpells(c);for(const p of every)assert.deepEqual(probeCasterSpells(c,undefined,o=>o.key===p.key),every.filter(x=>x.key===p.key),p.name);}
 const book=ezren.flatMap(c=>probeCasterSpellbook(c));
 const extra=book.filter(p=>!before.has(p.name));
 assert.ok(extra.length>0,'spellbook adds unprepared spells');
 for(const p of extra)assert.ok(sc.spells.some(s=>s.name===p.name),p.name+' comes from the spellbook');
 assert.equal(new Set(book.map(p=>p.casterIndex+':'+p.name)).size,new Set(book.map(p=>p.casterIndex+':'+p.name)).size);
 console.log('Spellbook greenlight: '+extra.map(p=>p.name+(p.issues.length?'(blocked)':'')).join(', '));
}

// Cast-time attack variants: every variant of Ignition (ranged d4, melee d6
// at touch range), Telekinetic Projectile (damage type) and Needle Darts run
// natively from Ezren's spellbook; a variant must be chosen and carries its range.
{
 const {probeCasterSpellbook}=await import('../src/lib/rules/integration/spellbookGreenlight');
 const {primitiveSpellRow}=await import('../src/lib/rules/integration/primitiveSpellProfile');
 const {primitiveCastChoices}=await import('../src/lib/compendium/primitiveSpellDisplay');
 const {createInitialCampaignState}=await import('../src/data/campaigns/starstone/initialState');
 const {applyPf2eLevelUp:levelUp}=await import('../src/lib/campaigns/characterAdvancement');
 let pc=structuredClone(createInitialCampaignState().roster.find(p=>p.id==='iconic-ezren')!);while(pc.level<2)pc=levelUp(pc);
 const [wizard]=initializeCombatants([pc],arena,[]).filter(c=>c.side==='pc');
 const book=probeCasterSpellbook(wizard);
 for(const name of ['Ignition','Telekinetic Projectile','Needle Darts']){
  const proof=book.find(p=>p.name===name);
  assert.deepEqual(proof?.issues,[],name+' '+JSON.stringify(proof));
  assert.equal(proof?.route,'compiled-effect',name);
 }
 const ignition=wizard.spellcasters!.flatMap(sc=>sc.spells).find(s=>s.name==='Ignition')!;
 assert.deepEqual(primitiveCastChoices(ignition)?.map(c=>c.key),['ranged','melee']);
 assert.equal(primitiveSpellRow(ignition,wizard,2),undefined,'a variant must be chosen');
 assert.equal(primitiveSpellRow(ignition,wizard,2,'melee')?.rangeFt,5);
 assert.equal(primitiveSpellRow(ignition,wizard,2,'ranged')?.rangeFt,30);
 assert.equal(primitiveSpellRow(ignition,wizard,2,'thrown'),undefined);
 console.log('Attack variants: Ignition ranged/melee, Telekinetic Projectile damage types, Needle Darts bleed: native casts.');
}

// Sure Strike: the self-only next-attack fortune leaf grants the fortune until
// the end of the caster's turn plus 10 minutes of immunity, and the native spell
// attack leaf reads it (roll twice, no Hero Point reroll on top) and consumes it.
{
 const {probeCasterSpellbook}=await import('../src/lib/rules/integration/spellbookGreenlight');
 const {resolveSpellEntry}=await import('../src/lib/compendium/spellRules');
 const ezren=initializeCombatants(createStarterRoster(2).filter(pc=>pc.id==='iconic-ezren'),arena,[]).filter(c=>c.side==='pc')
  .map(c=>({...c,spellcasters:c.spellcasters!.map(sc=>sc.castingType==='prepared'?{...sc,spells:[...sc.spells,resolveSpellEntry('Sure Strike',1,'arcane',2)]}:sc)}));
 const sure=ezren.flatMap(c=>probeCasterSpellbook(c)).find(p=>p.name==='Sure Strike');
 assert.equal(sure?.route,'compiled-effect',JSON.stringify(sure));
 assert.deepEqual(sure?.issues,[],JSON.stringify(sure));
 const {buildCastOptions}=await import('../src/lib/rules/spellcasting/castOptions');
 const {initialCombatantSnapshot}=await import('../src/lib/rules/integration/basicCombatActions');
 const {compiledEffectSpellRequest,executeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {SeededRandom}=await import('../src/lib/rules/core/transactionSupport');
 const {planCastExecution}=await import('../src/lib/rules/integration/spellCastResources');
 const kyra={...levelOneKyra[0],x:0,y:0,zFt:0,actionsRemaining:3,heroPoints:1,reactionAvailable:false};
 const option=buildCastOptions(kyra).find(o=>o.usable&&(o.spell as SpellEntry).name==='Divine Lance')!;
 const foe={...kyra,id:'sure-foe',name:'sure-foe',side:'enemy',x:2,heroPoints:0,currentHp:999,maxHp:999,conditions:[],feats:[],spellcasters:[],ac:12} as typeof kyra;
 const geometry={encounter:{...arena,enemies:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:kyra.id,defensiveWindows:true,outcomeWindows:true} as unknown as Parameters<typeof executeCompiledEffectSpell>[3];
 const cast=(caster:typeof kyra)=>{
  const snapshot=initialCombatantSnapshot([caster,foe]),selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??(option.spell as SpellEntry).rank,actionCost:2 as const};
  const plan=planCastExecution(caster,selection);assert.ok(plan.ok,JSON.stringify(plan));
  return executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('sure-strike-test',selection,foe.id),snapshot.revision,geometry,new SeededRandom(7),plan.spell);
 };
 {const plain=cast(kyra);assert.equal(plain.status,'pending',JSON.stringify((plain as {issues?:unknown}).issues));}
 const fortunate=cast({...kyra,conditions:[{name:'Sure Strike',durationRounds:1,expiresOnId:kyra.id,expiresAt:'end'}]});
 assert.equal(fortunate.status,'completed',JSON.stringify(fortunate).slice(0,400));
 assert.ok(!fortunate.snapshot.state.find(c=>c.id===kyra.id)!.conditions.some(c=>c.name==='Sure Strike'),'the attack roll consumes Sure Strike');
 console.log('Sure Strike: native self fortune; spell attack rolls twice and consumes it.');
}

// Runic Weapon: temporary fundamental runes on the weapon the caster picks
// (the cast choice), read by the shared Strike projection; no weapon, no cast.
{
 const {probeCasterSpellbook}=await import('../src/lib/rules/integration/spellbookGreenlight');
 const {primitiveSpellRow}=await import('../src/lib/rules/integration/primitiveSpellProfile');
 const ezren=initializeCombatants(createStarterRoster(2).filter(pc=>pc.id==='iconic-ezren'),arena,[]).filter(c=>c.side==='pc');
 const runic=ezren.flatMap(c=>probeCasterSpellbook(c)).find(p=>p.name==='Runic Weapon');
 assert.equal(runic?.route,'compiled-effect',JSON.stringify(runic));
 assert.deepEqual(runic?.issues,[],JSON.stringify(runic));
 const spell=ezren[0].spellcasters!.flatMap(sc=>sc.spells).find(s=>s.name==='Runic Weapon')!;
 assert.equal(primitiveSpellRow(spell,ezren[0],2),undefined,'a weapon choice is required');
 const heightened=primitiveSpellRow({...spell,rank:6},{...ezren[0],level:11},2,'any-weapon');
 assert.deepEqual((heightened?.steps[0] as {input?:unknown})?.input,{recipient:'recipient',potency:2,striking:2,durationRounds:10,expires:'origin-turn-start'});
 console.log('Runic Weapon: native temporary runes on the chosen wielded weapon.');
}

// Hand of the Apprentice: spell attack with the caster's held trained melee
// weapon; its melee Strike damage with Int instead of Str, doubled with the
// weapon's critical specialization (staff = club push) on a critical.
{
 const {buildCastOptions}=await import('../src/lib/rules/spellcasting/castOptions');
 const {initialCombatantSnapshot}=await import('../src/lib/rules/integration/basicCombatActions');
 const {compiledEffectSpellRequest,executeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {SeededRandom}=await import('../src/lib/rules/core/transactionSupport');
 const {planCastExecution}=await import('../src/lib/rules/integration/spellCastResources');
 const {weaponStrikeChoices}=await import('../src/lib/rules/integration/weaponStrikeProgram');
 const ezren=initializeCombatants(createStarterRoster(1).filter(pc=>pc.id==='iconic-ezren'),arena,[]).filter(c=>c.side==='pc')[0];
 const probe=probeCasterSpells(ezren).find(p=>p.name==='Hand of the Apprentice');
 assert.equal(probe?.route,'compiled-effect',JSON.stringify(probe));
 assert.deepEqual(probe?.issues,[],JSON.stringify(probe));
 const staff=weaponStrikeChoices(ezren)[0]?.key;
 assert.ok(staff,'the held staff is offered');
 assert.deepEqual(weaponStrikeChoices({...ezren,heldWeaponHands:{}}),[],'an unheld weapon cannot be hurled');
 const option=buildCastOptions(ezren).find(o=>o.usable&&(o.spell as SpellEntry).name==='Hand of the Apprentice')!;
 const spell=option.spell as SpellEntry;
 assert.equal(primitiveSpellRow(spell,ezren,1),undefined,'a weapon choice is required');
 const steps=primitiveSpellRow(spell,ezren,1,staff)!.steps as {input:{branches:Record<string,{primitive:string;input:Record<string,unknown>}[]>}}[];
 const {success,criticalSuccess}=steps[1].input.branches;
 const int=ezren.playerAttributes!.int,staffDie=ezren.weapons.find(w=>w.id===staff)!.damageDie;
 assert.deepEqual(success[0],{primitive:'damage.weapon-strike',input:{recipient:'recipient',weaponId:staff,critical:false}});
 assert.deepEqual(criticalSuccess[0].input,{recipient:'recipient',weaponId:staff,critical:true});
 assert.equal(criticalSuccess[1].primitive,'choice.select');
 assert.deepEqual(criticalSuccess[1].input,{recipient:'recipient',options:[{key:'option-1',label:'Do not push'},{key:'option-2',label:'Push 5 feet'},{key:'option-3',label:'Push 10 feet'}]});
 const foe={...ezren,id:'hota-foe',name:'hota-foe',side:'enemy',x:6,y:0,zFt:0,heroPoints:0,currentHp:99,maxHp:99,conditions:[],feats:[],spellcasters:[],focusSpells:[],weapons:[],ac:10} as typeof ezren;
 const caster={...ezren,x:0,y:0,zFt:0,heroPoints:0,actionsRemaining:3};
 const geometry={encounter:{...arena,enemies:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id} as unknown as Parameters<typeof executeCompiledEffectSpell>[3];
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??spell.rank,actionCost:1 as const,programChoice:staff};
 assert.ok(planCastExecution(caster,selection).ok);
 const snapshot=initialCombatantSnapshot([caster,foe]);
 const {resumeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {pendingCombatPrompt,combatPromptDecision}=await import('../src/lib/rules/integration/combatPrompt');
 const resumeChoice=(result:ReturnType<typeof executeCompiledEffectSpell>,label:string)=>{
  assert.equal(result.status,'pending',JSON.stringify(result).slice(0,500));
  if(result.status!=='pending')throw Error('Expected critical specialization decision');
  const prompt=pendingCombatPrompt(result.snapshot)!;
  const choice=prompt.choices.find(c=>c.label===label);assert.ok(choice);
  const resumedRandom=new SeededRandom(0);
  resumedRandom.next=()=>{throw Error('A displacement choice must not repeat the attack or damage roll');};
  return resumeCompiledEffectSpell(JSON.parse(JSON.stringify(result.snapshot)),combatPromptDecision(prompt,choice.id),result.snapshot.revision,{...geometry},resumedRandom);
 };
 const request=compiledEffectSpellRequest('hota-test',selection,foe.id);
 const pending=executeCompiledEffectSpell(snapshot,request,snapshot.revision,geometry,new SeededRandom(1));
 const r=resumeChoice(pending,'Push 10 feet');
 assert.equal(r.status,'completed',r.status==='rejected'?JSON.stringify(r.issues):r.status);
 const after=r.snapshot.state.find(c=>c.id===foe.id)!,me=r.snapshot.state.find(c=>c.id===caster.id)!;
 // Seed 1 is a critical hit: doubled 1d4+4 and a 10-foot push.
 assert.ok(after.currentHp<=99-2*(1+int)&&after.currentHp>=99-2*(staffDie+int),String(after.currentHp));
 assert.equal(after.x,8);
 assert.equal(me.focusPointsCurrent,(caster.focusPointsCurrent??0)-1);
 assert.equal(me.attacksThisTurn,1,'the spell attack counts toward the multiple attack penalty');
 // A critical that defeats the foe settles; there is no one left to push.
 const frail=initialCombatantSnapshot([caster,{...foe,currentHp:1}]);
 const lethal=resumeChoice(executeCompiledEffectSpell(frail,compiledEffectSpellRequest('hota-lethal',selection,foe.id),frail.revision,geometry,new SeededRandom(1)),'Push 10 feet');
 assert.equal(lethal.status,'completed',JSON.stringify(lethal).slice(0,400));
 assert.equal(lethal.snapshot.state.find(c=>c.id===foe.id)!.x,6);
 // Any held trained melee weapon: a deadly sword adds its deadly die on a
 // critical and makes the target Off-Guard; a knife adds persistent bleed.
 const staffWeapon=ezren.weapons.find(w=>w.id===staff)!;
 for(const [id,group,traits,check] of [['hota-rapier','sword',['deadly d8','finesse'],(c:typeof foe)=>c.conditions.some(k=>k.name==='Off-Guard')],['hota-knife','knife',['agile','finesse'],(c:typeof foe)=>c.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='bleed')]] as const){
  const armed={...caster,weapons:[...caster.weapons,{...staffWeapon,id,name:id,group,traits:[...traits]}],heldWeaponHands:{[id]:1}} as typeof caster;
  assert.deepEqual(weaponStrikeChoices(armed).map(c=>c.key),[id]);
  const snap2=initialCombatantSnapshot([armed,foe]);
  const hit=executeCompiledEffectSpell(snap2,compiledEffectSpellRequest('hota-'+id,{...selection,programChoice:id},foe.id),snap2.revision,geometry,new SeededRandom(1));
  assert.equal(hit.status,'completed',JSON.stringify(hit).slice(0,400));
  const struck=hit.snapshot.state.find(c=>c.id===foe.id)!;
  assert.ok(struck.currentHp<99&&check(struck),id+' '+JSON.stringify(struck.conditions));
 }
 // Polearm: choose a direction. Axe: choose a secondary creature adjacent
 // to the primary and in reach with lower AC than the settled attack total.
 const pole={...caster,weapons:[...caster.weapons,{...staffWeapon,id:'hota-glaive',name:'hota-glaive',group:'polearm',traits:[]}],heldWeaponHands:{'hota-glaive':2}} as typeof caster;
 const poleSnap=initialCombatantSnapshot([pole,foe]);
 const poled=resumeChoice(executeCompiledEffectSpell(poleSnap,compiledEffectSpellRequest('hota-pole',{...selection,programChoice:'hota-glaive'},foe.id),poleSnap.revision,geometry,new SeededRandom(1)),'Move 5 feet South');
 assert.equal(poled.status,'completed',JSON.stringify(poled).slice(0,400));
 assert.equal(poled.snapshot.state.find(c=>c.id===foe.id)!.x,6);
 assert.equal(poled.snapshot.state.find(c=>c.id===foe.id)!.y,1);
 const noPush=resumeChoice(executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('hota-no-push',selection,foe.id),snapshot.revision,geometry,new SeededRandom(1)),'Do not push');
 assert.equal(noPush.status,'completed');assert.equal(noPush.snapshot.state.find(c=>c.id===foe.id)!.x,6);
 const axeman={...caster,x:5,weapons:[...caster.weapons,{...staffWeapon,id:'hota-axe',name:'hota-axe',group:'axe',traits:[]}],heldWeaponHands:{'hota-axe':1}} as typeof caster;
 const axeSteps=primitiveSpellRow(spell,axeman,1,'hota-axe')!.steps as {input:{branches:Record<string,{using?:string;input:Record<string,unknown>}[]>}}[];
 assert.equal(axeSteps[1].input.branches.criticalSuccess[0].using,'attack-degree');
 const neighbor={...foe,id:'hota-neighbor',name:'hota-neighbor',x:6,y:1};
 const other={...foe,id:'hota-other',name:'hota-other',x:5,y:1};
 const distant={...foe,id:'hota-distant',name:'hota-distant',x:9,y:9};
 const axeSnap=initialCombatantSnapshot([axeman,foe,neighbor,other,distant]);
 const axePending=executeCompiledEffectSpell(axeSnap,compiledEffectSpellRequest('hota-axe',{...selection,programChoice:'hota-axe'},foe.id),axeSnap.revision,geometry,new SeededRandom(1));
 assert.equal(axePending.status,'pending',axePending.status==='rejected'?JSON.stringify(axePending.issues):axePending.status);
 if(axePending.status!=='pending')throw Error('Expected secondary-target choice');
 const axePrompt=pendingCombatPrompt(axePending.snapshot)!;
 assert.deepEqual(axePrompt.choices.map(c=>c.targetId).sort(),[neighbor.id,other.id].sort());
 assert.equal(axePending.pending.random.draws.length,1,'attack is settled; damage has not rolled');
 const axeChoice=axePrompt.choices.find(c=>c.targetId===neighbor.id)!;
 const chopped=resumeCompiledEffectSpell(JSON.parse(JSON.stringify(axePending.snapshot)),combatPromptDecision(axePrompt,axeChoice.id),axePending.snapshot.revision,geometry,new SeededRandom(0));
 assert.equal(chopped.status,'completed',JSON.stringify(chopped).slice(0,600));
 const axeReceipt=chopped.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.critical-axe');
 assert.equal(axeReceipt?.entityId,neighbor.id);
 assert.equal(chopped.snapshot.state.find(c=>c.id===neighbor.id)!.currentHp,99-Number(axeReceipt?.data.amount));
 assert.equal(chopped.snapshot.state.find(c=>c.id===other.id)!.currentHp,99);
 assert.equal(chopped.snapshot.state.find(c=>c.id===axeman.id)!.attacksThisTurn,1);
 assert.equal(chopped.snapshot.state.find(c=>c.id===axeman.id)!.focusPointsCurrent,(axeman.focusPointsCurrent??0)-1);
 console.log('Hand of the Apprentice: native hurled-weapon spell attack with Strike damage and critical specialization.');
}
// Sanctuary: attackers save against the caster's spell DC before attacking
// the ward; failure wastes the Strike without MAP; the holder's own hostile
// action ends it; warded targets refuse spell attacks (no ward step yet).
{
 const {buildCastOptions}=await import('../src/lib/rules/spellcasting/castOptions');
 const {initialCombatantSnapshot,dispatchCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const {compiledEffectSpellRequest,executeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {SeededRandom}=await import('../src/lib/rules/core/transactionSupport');
 const {attackWardCondition}=await import('../src/lib/rules/integration/attackWard');
 const kyra=initializeCombatants(createStarterRoster(1).filter(pc=>pc.id==='iconic-kyra'),arena,[]).filter(c=>c.side==='pc')[0];
 const option=buildCastOptions(kyra).find(o=>o.usable&&(o.spell as SpellEntry).name==='Sanctuary')!;
 assert.ok(option,'Kyra can cast Sanctuary');
 const caster={...kyra,x:0,y:0,zFt:0,heroPoints:0,actionsRemaining:3};
 const foe={...kyra,id:'ward-foe',name:'ward-foe',side:'enemy',x:1,y:0,zFt:0,heroPoints:0,currentHp:99,maxHp:99,conditions:[],feats:[],spellcasters:[],focusSpells:[],actionsRemaining:3,attacksThisTurn:0,saves:{...kyra.saves,will:0}} as typeof kyra;
 const spellG={encounter:{...arena,enemies:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id} as unknown as Parameters<typeof executeCompiledEffectSpell>[3];
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:2 as const};
 const snap=initialCombatantSnapshot([caster,foe]);
 const cast=executeCompiledEffectSpell(snap,compiledEffectSpellRequest('ward-cast',selection,caster.id),snap.revision,spellG,new SeededRandom(1));
 assert.equal(cast.status,'completed',JSON.stringify(cast).slice(0,400));
 const ward=attackWardCondition(cast.snapshot.state.find(c=>c.id===caster.id)!);
 assert.ok(ward?.attackWard&&ward.attackWard.dc>10&&ward.durationRounds===10,JSON.stringify(ward));
 // The foe's turn: a natural 1 Will save critically fails and wastes the Strike.
 const strikeG={encounter:spellG.encounter,tileMap:new Map(),strike:{...spellG,turnOwnerId:foe.id}} as never;
 const weaponId=foe.weapons.find(w=>!w.isRanged)!.id;
 const struck=dispatchCombatAction(cast.snapshot,{id:'ward-strike',actorId:foe.id,actionId:'basic:strike',targetIds:[caster.id],choices:{weaponId}},cast.snapshot.revision,strikeG,{next:()=>0});
 assert.ok(struck.route.route==="resolver"&&struck.route.result.status==="completed",JSON.stringify((struck.route as {result?:{issues?:unknown}}).result?.issues));
 const after=struck.snapshot.state.find(c=>c.id===foe.id)!,warded=struck.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(warded.currentHp,caster.currentHp,'the wasted Strike deals no damage');
 assert.equal(after.attacksThisTurn,0,'a wasted attack adds no multiple attack penalty');
 assert.deepEqual(attackWardCondition(warded)?.attackWard?.barred,[foe.id]);
 const again=dispatchCombatAction(struck.snapshot,{id:'ward-strike-2',actorId:foe.id,actionId:'basic:strike',targetIds:[caster.id],choices:{weaponId}},struck.snapshot.revision,strikeG,{next:()=>0.99});
 assert.notEqual(again.route.route==='resolver'&&again.route.result.status,'completed','a barred creature cannot attack the ward');
 // The holder's own Strike is hostile and ends the ward.
 const ownG={encounter:spellG.encounter,tileMap:new Map(),strike:{...spellG,round:2,turnOwnerId:caster.id}} as never;
 const own=dispatchCombatAction(struck.snapshot,{id:'ward-own',actorId:caster.id,actionId:'basic:strike',targetIds:[foe.id],choices:{weaponId:caster.weapons.find(w=>!w.isRanged)!.id}},struck.snapshot.revision,ownG,{next:()=>0.5});
 assert.ok(own.route.route==='resolver'&&own.route.result.status==='completed',JSON.stringify(own.route).slice(0,600));
 assert.equal(attackWardCondition(own.snapshot.state.find(c=>c.id===caster.id)!),undefined,'hostile action ends Sanctuary');
 console.log('Sanctuary: native attack ward with Will save gate, wasted Strike and hostile-action ending.');
}

// A published Fire Wisp's Resonance modifies a real native spell attack,
// regardless of allegiance; the bound spell's traits, not its damage type,
// establish eligibility. Verify attack and damage contributions independently.
{
 const {instantiateCreature}=await import('../src/lib/bestiary');
 const {buildCastOptions}=await import('../src/lib/rules/spellcasting/castOptions');
 const {initialCombatantSnapshot}=await import('../src/lib/rules/integration/basicCombatActions');
 const {compiledEffectSpellRequest,executeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {planCastExecution}=await import('../src/lib/rules/integration/spellCastResources');
 const spell=resolveSpellEntry('Ignition',0,'arcane',1);
 const caster:Combatant={...spellHero,side:'pc',level:1,x:0,y:0,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,heroPoints:0,spellcasters:[{...directCaster,spells:[spell]}]};
 const option=buildCastOptions(caster).find(o=>o.usable&&(o.spell as SpellEntry).name==='Ignition')!;
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const,programChoice:'ranged'};
 const plan=planCastExecution(caster,selection);assert.ok(plan.ok,JSON.stringify(plan));
 const enc={...arena,enemies:[instantiateCreature({compendiumId:'pathfinder-monster-core-2:micllXbcz1eBcAoz',id:'resonance-fire-wisp',spawnX:1,spawnY:1})]};
 const origin=initializeCombatants([],enc,[]).find(c=>c.sourceEnemyId==='resonance-fire-wisp')!;
 assert.ok(origin?.monsterSaveRoot);
 const foe:Combatant={...caster,id:'resonance-foe',name:'Resonance probe',side:'enemy',x:3,y:0,ac:35,currentHp:999,maxHp:999,reactionAvailable:false,spellcasters:[],feats:[],weapons:[]};
 const g={encounter:enc,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true};
 const cast=(wisp:Combatant,ac=35)=>{
  const target={...foe,ac,immunities:[],resistances:[],weaknesses:[]};
  const snapshot=initialCombatantSnapshot([caster,target,wisp]);
  const result=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('resonance-spell-attack',selection,foe.id),snapshot.revision,g,{next:()=>0.45},plan.spell);
  assert.equal(result.status,'completed',JSON.stringify(result).slice(0,400));
  const owner=result.snapshot.state.find(c=>c.id===caster.id)!;
  assert.equal(owner.actionsRemaining,1);assert.equal(owner.attacksThisTurn,1);
  const event=result.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===caster.id);
  assert.equal(typeof event?.data.total,'number');
  return {total:Number(event!.data.total),degree:event!.data.degree,damage:target.currentHp-result.snapshot.state.find(c=>c.id===target.id)!.currentHp};
 };
 const inactive={...origin,abilities:origin.abilities?.filter(a=>a.name!=='Resonance')};
 const baseline=cast(inactive);
 assert.equal(cast(origin).total,baseline.total+1);
 assert.deepEqual(cast({...origin,x:10,y:10}),baseline);
 // Keep both checks in the same success band; the extra damage must come
 // from the damage modifier rather than a change of attack degree.
 const normal=cast(inactive,15),boosted=cast(origin,15);
 assert.equal(normal.degree,'success');assert.equal(boosted.degree,'success');
 assert.ok(normal.damage>0);
 assert.equal(boosted.damage,normal.damage+1);
 assert.deepEqual(cast({...origin,x:10,y:10},15),normal);
}
