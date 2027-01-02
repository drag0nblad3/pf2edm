import {createDamageWindows,NativeDamageWindow} from '../src/lib/rules/integration/nativeDamageWindows';
import {createBoardCheckActions} from '../src/lib/rules/integration/boardCheckActions';
import type {PendingHeroReroll} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import './level5-ancestry.cases';
import './level9-ancestry.cases';
import './shared-ancestry-rules.cases';
import './item-reactions.cases';
import './answering-feats.cases';
import type {CharacterSheet,CombatEncounterData,Combatant,DarknessZone,WeaponAttack} from '../src/types/pf2e';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {createLevelAdvancementDraft,levelAdvancementRequirements} from '../src/lib/campaigns/levelAdvancementDraft';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,standRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {applyHappenedBefore,chosenInitiativeCircumstance,initiativeActionsFor} from '../src/lib/rules/integration/initiativeFreeActions';
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import type {ActionRequest} from '../src/lib/rules/core/contracts';
import {SAVOR_THE_HUNT,markRecall,openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {settleCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {ancestryWeaponAttackModifiers,avengeInGloryDamageModifiers} from '../src/lib/ancestryCombatPassives';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planSpellCastDebit} from '../src/lib/rules/integration/spellCastDebit';
import {targetScopedRollModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {rollDyingRecovery} from '../src/lib/rules/integration/chanceDeath';
import {endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {conditionInteractChoices,conditionInteractRequest} from '../src/lib/rules/integration/conditionInteractRecovery';
import {combatLightsForState} from '../src/lib/rules/integration/wispAbilities';
import {planSocialCheck} from '../src/lib/rules/integration/nativeSocialChecks';
import {guidanceBonus} from '../src/lib/playerRules';
import {resolveEffectiveSave,resolveSeekPerception} from '../src/lib/rules/combat/statistics';
import {ancestryMagicSaveReactions,applyAncestryMagicSaveReaction} from '../src/lib/ancestryReactions';
import {believesUnafraid,foolObservers} from '../src/lib/rules/integration/keptAppearances';
import {publishedReactionIds} from '../src/lib/rules/integration/publishedReactions';
import {SAVE_REROLLS} from '../src/lib/rules/integration/nativeSaveResponses';
import {hasOwnControl} from '../src/components/buildTacticalActionList';
import {L4_CLASS_FEAT_ACTION_SPECS} from '../src/lib/rules/integration/l4ClassFeatActionSpecs';
import {promptedReactionNote} from '../src/lib/rules/integration/promptedReactions';
import {sourceImmunityBlocks} from '../src/lib/rules/integration/combatSourceImmunity';

const w=(patch:Partial<WeaponAttack>)=>({id:'w',name:'Weapon',attackBonus:20,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[],weaponCategory:'martial',group:'sword',...patch}) as unknown as WeaponAttack;
const sword=w({}),bow=w({id:'b',group:'bow',isRanged:true,rangeIncrementFt:60,damageType:'piercing'}),ray=w({id:'r',isRanged:true,rangeIncrementFt:60,damageType:'fire'});
const pc={id:'pc',name:'Pat',side:'pc',x:0,y:0,zFt:0,level:14,actionsRemaining:3,currentHp:300,maxHp:300,tempHp:0,conditions:[],weapons:[sword],heldWeaponHands:{w:1},freeHands:1,attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:34,speedFt:25,vision:'normal',initiative:5,traits:[],feats:[]} as unknown as Combatant;
const foe={...pc,id:'foe',name:'Foe',side:'enemy',x:1,weapons:[sword,bow,ray],initiative:20} as Combatant;
const tileMap=new Map(),encounter={id:'enc',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const zones:DarknessZone[]=[];
const geo=(turnOwnerId:string,nowSeconds?:number,round=1)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:zones,round,turnOwnerId,defensiveWindows:true,outcomeWindows:true,...(nowSeconds===undefined?{}:{nowSeconds})}});
const owner=(name:string,patch:Partial<Combatant>={},category:'Class'|'Archetype'|'Ancestry'='Class')=>
 ({...pc,feats:[{...classifyImportedFeat(name,category,lookupCompendiumFeat(name)!.l),slot:'Test'}],...patch}) as Combatant;
let n=0;
/** Every prompt the foe's Strike opens, answering with `pick` when offered. */
function struck(d:Combatant,weaponId:string,pick:string|undefined,seed=42,attacker=foe,now?:number,round=1){
 const g=geo('foe',now,round),offered:string[]=[];
 let run=dispatchCombatAction(initialCombatantSnapshot([d,attacker]),strikeRequest('s'+(++n),'foe','pc',weaponId),0,g,new SeededRandom(seed));
 for(let i=0;i<8&&run.snapshot.pending;i++){
  const prompt=pendingCombatPrompt(run.snapshot)!;
  offered.push(...prompt.choices.map(c=>c.label));
  const choice=prompt.choices.find(c=>pick&&c.label.startsWith(pick));
  run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,choice?.id??null),run.snapshot.revision,g,new SeededRandom(seed+1)) as typeof run;
 }
 assert.ok(!run.snapshot.pending);
 assert.equal(run.snapshot.revision>0,true,JSON.stringify((run.route as {result?:{issues?:unknown}}).result?.issues??run.route).slice(0,500));
 return {offered,d:run.snapshot.state.find(c=>c.id==='pc')!,foe:run.snapshot.state.find(c=>c.id==='foe')!,receipt:run.snapshot.receipts.at(-1)!};
}
const has=(r:{offered:string[]},name:string)=>r.offered.some(l=>l.startsWith(name));
const paid=(r:ReturnType<typeof struck>)=>r.receipt.changes.find(c=>c.type==='strike.published-reaction')?.data.value;

// Cut From the Air: physical ranged Strikes only, with a free hand or a melee weapon.
{
 const a=owner('Cut From the Air',{className:'Fighter'}),r=struck(a,'b','Cut From the Air');
 assert.ok(has(r,'Cut From the Air'),r.offered.join());
 assert.equal(paid(r),4);
 assert.equal(r.d.reactionAvailable,false);
 assert.ok(!has(struck(a,'w',undefined),'Cut'),'not a melee Strike');
 assert.ok(!has(struck(a,'r',undefined),'Cut'),'not a fire ray');
 assert.ok(has(struck({...a,freeHands:0},'b',undefined),'Cut'),'a melee weapon is enough');
 assert.ok(!has(struck({...a,freeHands:0,weapons:[bow],heldWeaponHands:{b:2}},'b',undefined),'Cut'),'neither hand nor melee weapon');
 assert.ok(!has(struck({...a,conditions:[{name:'Off-Guard'}]},'b',undefined),'Cut'),'not while off-guard');
 assert.ok(!has(struck({...a,reactionAvailable:false},'b',undefined),'Cut'));
 // +4 turns some hits into misses and never the reverse.
 let saved=0;
 for(let s=1;s<=40;s++){const plain=struck(a,'b',undefined,s).d.currentHp,cut=struck(a,'b','Cut',s).d.currentHp;if(cut>plain)saved++;assert.ok(cut>=plain);}
 assert.ok(saved>0,'the bonus reaches the attack roll');
}
// Deflecting Jewel: once per hour.
{
 const a=owner('Deflecting Jewel',{playerAncestry:'Sarangay',playerHeritage:'Skilled'},'Ancestry'),r=struck(a,'b','Deflecting Jewel',42,foe,1000);
 assert.equal(paid(r),2,r.offered.join());
 const later=(now:number,round:number)=>has(struck({...r.d,reactionAvailable:true,currentHp:300},'b',undefined,42,foe,now,round),'Deflecting Jewel');
 assert.deepEqual([later(1006,2),later(4594,600),later(4600,601)],[false,false,true]);
}
{
 const a=owner('Verbose Distraction',{className:'Bard'},'Archetype');
 assert.equal(paid(struck(a,'w','Verbose Distraction')),2);
 assert.ok(!has(struck(a,'b',undefined),'Verbose'),'melee only');
 assert.ok(!has(struck(a,'w',undefined,42,{...foe,conditions:[{name:'Deafened'}]}),'Verbose'),'it must be heard');
}
// Think Twice: a frightened attacker, once a day each.
{
 const a=owner('Think Twice',{className:'Fighter'}),scared={...foe,conditions:[{name:'Frightened',value:1}]} as Combatant,r=struck(a,'w','Think Twice',42,scared);
 assert.equal(paid(r),4,r.offered.join());
 assert.ok(!has(struck(a,'w',undefined),'Think'),'the attacker must be frightened');
 assert.ok(sourceImmunityBlocks(r.foe,'feats:MpnYABI76mi1DlmQ','pc',{encounterId:'enc'}));
 assert.ok(!has(struck({...r.d,reactionAvailable:true,currentHp:300},'w',undefined,42,{...r.foe,actionsRemaining:3}),'Think'),'not the same creature again');
 assert.ok(!has(struck(a,'w',undefined,42,{...scared,traits:['mindless']}),'Think'),'a mindless creature cannot be threatened');
}
const crit={...foe,weapons:[{...sword,attackBonus:60,damageDice:8}]} as Combatant;
// Planar Sidestep: resistance 25 to everything the melee hit deals, once a day.
{
 const a=owner('Planar Sidestep',{playerAncestry:'Human',playerHeritage:'Suli'},'Ancestry');
 const plain=struck(a,'w',undefined,42,crit),r=struck(a,'w','Planar Sidestep',42,crit);
 assert.ok(has(plain,'Planar Sidestep'),plain.offered.join());
 assert.equal(r.d.currentHp-plain.d.currentHp,25);
 assert.ok(!has(struck({...r.d,reactionAvailable:true,currentHp:300},'w',undefined,42,crit),'Planar Sidestep'));
 assert.ok(!has(struck(a,'b',undefined,42,{...crit,weapons:[{...bow,attackBonus:60}]}),'Planar Sidestep'),'melee only');
}
// Hardening Necrosis: resistance by level against a physical critical hit, then slowed.
for(const [level,value] of [[9,6],[13,8],[17,10]]){
 const a=owner('Hardening Necrosis',{level,playerAncestry:'Bugbear',playerHeritage:'Koblak Bugbear'},'Ancestry');
 const plain=struck(a,'w',undefined,42,crit),r=struck(a,'w','Hardening Necrosis',42,crit);
 assert.ok(has(plain,'Hardening Necrosis'),plain.offered.join());
 assert.equal(r.d.currentHp-plain.d.currentHp,value);
 assert.deepEqual(r.d.conditions.filter(c=>c.name==='Slowed').map(c=>[c.value,c.expiresAt]),[[1,'end']]);
 assert.ok(!has(struck(a,'w',undefined,42,{...foe,weapons:[{...sword,attackBonus:60,damageType:'fire'}]}),'Hardening'),'physical damage only');
}

// Hunter's Defense: a beast's attack rolls against Nature instead of AC, once per hour.
{
 const wolf={...foe,traits:['animal']} as Combatant,a=owner("Hunter's Defense",{playerAncestry:'Tripkee',playerHeritage:'Other',ac:5,skills:{nature:60}},'Ancestry');
 const plain=struck(a,'w',undefined,42,wolf,1000),r=struck(a,'w',"Hunter's Defense",42,wolf,1000);
 assert.ok(plain.offered.includes("Hunter's Defense (the attack rolls against your Nature DC of 70 instead of your AC)"),plain.offered.join());
 assert.ok(plain.d.currentHp<300&&r.d.currentHp===300,'the Nature DC turns the hit into a miss');
 assert.equal(r.d.reactionAvailable,false);
 assert.equal(struck({...a,ac:99,skills:{nature:-60}},'w',"Hunter's Defense",42,wolf,1000).d.currentHp<300,true,'a worse DC is used too');
 const later=(now:number,round:number)=>has(struck({...r.d,reactionAvailable:true},'w',undefined,42,{...wolf,actionsRemaining:3},now,round),"Hunter's");
 assert.deepEqual([later(1006,2),later(4600,601)],[false,true]);
 assert.ok(!has(struck(a,'w',undefined),"Hunter's"),'not against other creatures');
 assert.ok(!has(struck({...a,conditions:[{name:'Blinded'}]},'w',undefined,42,wolf),"Hunter's"),'you must see it');
}
// Shadow Blending: the flat check for dim light is DC 7, not 5.
{
 const a=owner('Shadow Blending',{playerAncestry:'Fetchling',playerHeritage:'Other'},'Ancestry'),flat=(r:ReturnType<typeof struck>)=>r.receipt.events.find(e=>e.data.kind==='flat')?.data;
 assert.ok(!has(struck(a,'w',undefined),'Shadow'),'not in bright light');
 encounter.ambientLight='dim';
 let turned=0;
 for(let s=1;s<=60;s++){
  const plain=struck(a,'w',undefined,s),r=struck(a,'w','Shadow Blending',s);
  assert.ok(has(plain,'Shadow Blending (the flat check to target you is 2 harder)'),plain.offered.join());
  assert.equal(r.d.reactionAvailable,false);
  const missed=flat(r);if(missed){assert.equal(missed.dc,7);if(!flat(plain))turned++;}
 }
 assert.ok(turned>0,'a 5 or 6 now misses');
 assert.ok(!has(struck(a,'w',undefined,42,{...foe,vision:'darkvision'} as Combatant),'Shadow'),'no flat check, no reaction');
 encounter.ambientLight='bright';
 assert.ok(!has(struck({...a,conditions:[{name:'Concealed'}]},'w',undefined),'Shadow'),'only light counts');
}
// Spray Ink: a melee hit leaves the attacker dazzled until it spends an Interact action.
{
 const a=owner('Spray Ink',{playerAncestry:'Merfolk',playerHeritage:'Cecaelia Merfolk'},'Ancestry'),r=struck(a,'w','Spray Ink',42,crit),plain=struck(a,'w',undefined,42,crit);
 assert.ok(has(plain,'Spray Ink'),plain.offered.join());
 assert.equal(r.d.currentHp,plain.d.currentHp,'the hit still lands');
 assert.equal(r.d.reactionAvailable,false);
 const [ink]=conditionInteractChoices(r.foe);
 assert.deepEqual([ink?.name,ink?.durationRounds],['Dazzled',undefined]);
 const wiped=dispatchCombatAction(initialCombatantSnapshot([r.d,r.foe]),conditionInteractRequest('wipe','foe',ink.applicationId!),0,geo('foe'),new SeededRandom(1)).snapshot.state.find(c=>c.id==='foe')!;
 assert.deepEqual([wiped.conditions.some(c=>c.name==='Dazzled'),wiped.actionsRemaining],[false,r.foe.actionsRemaining-1]);
 assert.ok(!has(struck(a,'b',undefined,42,{...crit,weapons:[{...bow,attackBonus:60}]}),'Spray'),'melee only');
}
// Each reaction needs its own feat, not just any feat from the table.
{
 const wolf={...foe,traits:['animal']} as Combatant;
 assert.ok(!has(struck(owner('Spray Ink',{playerAncestry:'Merfolk',playerHeritage:'Cecaelia Merfolk'},'Ancestry'),'w',undefined,42,wolf),"Hunter's"));
}
/** Runs seeds until each answer of a reaction's roll has been seen. */
const kinOf=(feat:string,playerAncestry:string,playerHeritage='Other',patch:Partial<Combatant>={})=>owner(feat,{playerAncestry,playerHeritage,sourceCharacterId:'sheet',...patch},'Ancestry');
const answerData=(r:ReturnType<typeof struck>)=>r.receipt.changes.find(c=>c.type==='strike.published-reaction')?.data??{};
function byDegree(d:Combatant,pick:string,attacker:Combatant,now=1000){
 const out:Record<string,ReturnType<typeof struck>>={};
 for(let s=1;s<=60;s++){const r=struck(d,'w',pick,s,attacker,now),g=answerData(r).degree;if(typeof g==='string'&&!out[g])out[g]=r;}
 return out;
}
// Mirror-Risen: a failed DC 11 flat check makes the hit one degree worse, once a day.
{
 const a=kinOf('Mirror-Risen','Human','Reflection'),r=byDegree(a,'Mirror-Risen',foe),big=byDegree(a,'Mirror-Risen',crit);
 assert.deepEqual(Object.keys(r).sort(),['failure','success']);
 assert.equal(r.failure.d.currentHp,300,'the duplicate is hit instead');
 assert.ok(r.success.d.currentHp<300);
 assert.ok(big.failure.d.currentHp<300&&300-big.failure.d.currentHp<300-big.success.d.currentHp,'a critical hit becomes a hit');
 assert.equal(r.failure.d.reactionAvailable,false);
 assert.ok(!has(struck({...r.failure.d,reactionAvailable:true},'w',undefined,42,crit),'Mirror'),'once a day');
 assert.ok(!has(struck({...a,ac:99},'w',undefined,42),'Mirror'),'only when it would hit');
 assert.ok(r.failure.receipt.events.some(e=>/Flat check \d+ vs DC 11/.test(String(e.data.detail))));
}
// Collapse: a critical hit deals a hit's damage; collapsed, only Stand is possible.
{
 const a=kinOf('Collapse','Skeleton'),plain=struck(a,'w',undefined,42,crit),r=struck(a,'w','Collapse',42,crit,1000);
 assert.ok(has(plain,'Collapse'),plain.offered.join());
 const full=300-plain.d.currentHp,half=300-r.d.currentHp;
 assert.ok(half>0&&half*2<=full+1&&half*2>=full-1,JSON.stringify([full,half]));
 assert.deepEqual(r.d.conditions.map(c=>c.name).sort(),['Collapsed','Prone']);
 assert.ok(!has(struck(a,'w',undefined,42,{...foe,weapons:[{...sword,attackBonus:18}]}),'Collapse'),'critical hits only');
 const mine=(request:ActionRequest)=>dispatchCombatAction(initialCombatantSnapshot([{...r.d,actionsRemaining:3},{...r.foe,ac:10}]),request,0,geo('pc'),new SeededRandom(3)).snapshot;
 assert.equal(mine(strikeRequest('no','pc','foe','w')).revision,0,'no Strikes while collapsed');
 const up=mine(standRequest('up','pc')).state.find(c=>c.id==='pc')!;
 assert.deepEqual([up.conditions.length,up.actionsRemaining],[0,2]);
 const again=(now:number,round:number)=>has(struck({...up,reactionAvailable:true},'w',undefined,42,crit,now,round),'Collapse');
 assert.deepEqual([again(1300,51),again(1600,101)],[false,true],'once per 10 minutes');
}
// Reflective Defense: the attacker is dazzled before it rolls.
{
 const a=kinOf('Reflective Defense','Human','Talos',{classDC:30}),dim={...foe,saves:{fortitude:0,reflex:5,will:0}} as Combatant,r=byDegree(a,'Reflective Defense',dim);
 const dazzled=(x:ReturnType<typeof struck>)=>x.foe.conditions.filter(c=>c.name==='Dazzled').map(c=>[c.expiresOnId,c.expiresAt]);
 assert.deepEqual(dazzled(r.criticalFailure??r.failure),[['pc','end']]);
 assert.ok(Array.from({length:60},(_,s)=>struck(a,'w','Reflective Defense',s+1,dim,1000)).some(x=>x.receipt.events.some(e=>e.data.kind==='flat')),'its own attack already needs the flat check');
 assert.deepEqual(dazzled(byDegree({...a,classDC:10},'Reflective Defense',dim).success),[]);
 encounter.ambientLight='dark';
 assert.ok(!has(struck({...a,vision:'darkvision'} as Combatant,'w',undefined,42,{...dim,vision:'darkvision'} as Combatant),'Reflective'),'not in darkness');
 encounter.ambientLight='bright';
}
// Empathetic Plea: Diplomacy can stop the blow or soften it, until you act against the attacker.
{
 const a=kinOf('Empathetic Plea','Gnome','Other',{skills:{diplomacy:12,intimidation:12},skillRanks:{diplomacy:4,intimidation:2}}),mark={...foe,saves:{fortitude:0,reflex:0,will:12}} as Combatant,r=byDegree(a,'Empathetic Plea',mark);
 assert.deepEqual(Object.keys(r).sort(),['criticalFailure','criticalSuccess','failure','success']);
 assert.equal(r.criticalSuccess.d.currentHp,300);
 assert.ok(!r.criticalSuccess.receipt.events.some(e=>e.data.kind==='attack'),'the attack is never rolled');
 assert.deepEqual(r.criticalSuccess.foe.conditions.map(c=>[c.name,c.sourceId,c.expiresOnId,c.expiresAt]),[['Charmed','pc','foe','start']]);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([r.criticalSuccess.d,r.criticalSuccess.foe]),strikeRequest('again','foe','pc','w'),0,geo('foe'),new SeededRandom(1)).snapshot.revision,0,'nor may it try again this turn');
 const dealt=(bonus:readonly {value:number}[])=>bonus.map(m=>m.value);
 assert.deepEqual([dealt(targetScopedRollModifiers(r.success.foe,'damage','pc')),dealt(targetScopedRollModifiers(r.success.foe,'damage','other'))],[[-4],[]],'an expert takes 4 from its damage against you alone');
 for(let s=1;s<=60;s++){const x=struck(a,'w','Empathetic Plea',s,mark,1000);if(answerData(x).degree!=='success'||x.d.currentHp===300)continue;const base=struck({...a,reactionAvailable:false},'w',undefined,s,mark,1000);assert.ok(x.d.currentHp<300&&base.d.currentHp<=300);break;}
 assert.ok(!has(struck({...r.failure.d,reactionAvailable:true},'w',undefined,42,r.failure.foe,1006,2),'Empathetic'),'immune after a failure');
 assert.ok(has(struck({...r.success.d,reactionAvailable:true},'w',undefined,42,r.success.foe,1006,2),'Empathetic'),'but not after a success');
 const swung=dispatchCombatAction(initialCombatantSnapshot([a,{...mark,ac:99}]),strikeRequest('first','pc','foe','w'),0,geo('pc'),new SeededRandom(2)).snapshot;
 assert.ok(swung.revision>0&&!has(struck(swung.state.find(c=>c.id==='pc')!,'w',undefined,42,mark),'Empathetic'),'a missed Strike is still hostile');
 const shouted=dispatchCombatAction(initialCombatantSnapshot([a,mark]),{id:'shout',actorId:'pc',actionId:'basic:demoralize',targetIds:['foe']},0,geo('pc'),new SeededRandom(2)).snapshot;
 assert.ok(shouted.revision>0&&!has(struck(shouted.state.find(c=>c.id==='pc')!,'w',undefined,42,mark),'Empathetic'),'and so is Demoralize');
 assert.ok(!has(struck(a,'w',undefined,42,{...mark,traits:['mindless']}),'Empathetic'));
}
// Smoke Blending and Mist Blending: the flat check for a cloud is DC 7, not 5.
{
 const cloud=(patch:object)=>{zones.splice(0,zones.length,{id:'fog',x:0,y:0,radiusFt:0,level:'dim',concealCells:['0,0'],...patch} as DarknessZone);};
 for(const [feat,heritage] of [['Smokesoul','Sylph'],['Mistsoul','Undine']] as const){
  const a=kinOf(feat,'Human',heritage),flat=(r:ReturnType<typeof struck>)=>r.receipt.events.find(e=>e.data.kind==='flat')?.data;
  assert.ok(!has(struck(a,'w',undefined),feat),'nothing hides you');
  cloud({});let missed=false;
  for(let s=1;s<=60&&!missed;s++){const r=struck(a,'w',feat,s),f=flat(r);assert.ok(has(r,feat),r.offered.join());if(f){assert.equal(f.dc,7);missed=true;}}
  assert.ok(missed);
  cloud({dust:true});assert.ok(!has(struck(a,'w',undefined),feat),'sand is neither fog nor smoke');
  zones.length=0;
 }
}
// Salt Wound: a wounded creature with blood saves or takes persistent acid and is sickened.
{
 const a=kinOf('Brinesoul','Human','Undine',{classDC:20,spellcasters:[{name:'C',tradition:'primal',castingType:'prepared',ability:'wis',attackBonus:20,spellDC:30,slotsMax:{},slotsUsed:{},spells:[]}] as Combatant['spellcasters']}),hurt={...crit,currentHp:200,saves:{fortitude:15,reflex:0,will:0}} as Combatant,r=byDegree(a,'Brinesoul',hurt);
 const left=(x:ReturnType<typeof struck>)=>x.foe.conditions.map(c=>[c.name,c.damageFormula??c.value]);
 assert.deepEqual(left(r.failure),[['Persistent Damage','1d6'],['Sickened',1]]);
 assert.deepEqual(left(r.criticalFailure),[['Persistent Damage','2d6'],['Sickened',2]]);
 assert.deepEqual(left(r.success),[]);
 assert.ok(r.failure.receipt.events.some(e=>/vs DC 30/.test(String(e.data.detail))),'the higher of class DC and spell DC');
 for(const other of [{...hurt,currentHp:300},{...hurt,traits:['undead']},{...hurt,immunities:['bleed']}])assert.ok(!has(struck(a,'w',undefined,42,other as Combatant),'Brinesoul'));
 assert.ok(!has(struck(a,'b',undefined,42,{...hurt,weapons:[{...bow,attackBonus:60}]} as Combatant),'Brinesoul'),'melee only');
}
/** The foe's Strike against `pc` with others around, answering with `pick` when offered. */
function brawl(state:readonly Combatant[],pick:string|undefined,seed=42){
 const g=geo('foe',1000),offered:string[]=[];
 let run=dispatchCombatAction(initialCombatantSnapshot([...state]),strikeRequest('brawl'+(++n),'foe','pc','w'),0,g,new SeededRandom(seed));
 for(let i=0;i<8&&run.snapshot.pending;i++){const prompt=pendingCombatPrompt(run.snapshot)!;offered.push(...prompt.choices.map(c=>c.label));
  run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,prompt.choices.find(c=>pick&&c.label.startsWith(pick))?.id??null),run.snapshot.revision,g,new SeededRandom(seed+1)) as typeof run;}
 assert.ok(run.snapshot.revision>0&&!run.snapshot.pending,JSON.stringify((run.route as {result?:{issues?:unknown}}).result?.issues??run.route).slice(0,500));
 const at=(id:string)=>run.snapshot.state.find(c=>c.id===id)!;
 return {offered,pc:at('pc'),foe:at('foe'),at,receipt:run.snapshot.receipts.at(-1)!};
}
const dying=(c:Combatant)=>c.conditions.find(k=>k.name==='Dying')?.value??0;
// Willing Death: an ally within 30 feet takes 1 + level of the damage that would drop you, whatever its resistances.
{
 const killer={...foe,weapons:[{...sword,attackBonus:30,damageDie:4,damageBonus:9}]} as Combatant,victim={...pc,currentHp:10} as Combatant;
 const friend={...kinOf('Willing Death','Human','Duskwalker',{level:3,x:2,currentHp:40,maxHp:40,resistances:[{type:'all-damage',value:50}]} as Partial<Combatant>),id:'friend',name:'Friend',sourceCharacterId:'friend'} as Combatant;
 const plain=brawl([victim,killer,friend],undefined),r=brawl([victim,killer,friend],'Willing Death');
 assert.ok(plain.offered.some(l=>l.startsWith('Willing Death')),plain.offered.join());
 assert.deepEqual([plain.pc.currentHp,dying(plain.pc)],[0,1]);
 assert.equal(r.at('friend').currentHp,36,'4 damage, past every resistance');
 assert.deepEqual([r.pc.currentHp>0,dying(r.pc),r.at('friend').reactionAvailable],[true,0,false]);
 const offers=(f:Combatant,v=victim)=>brawl([v,killer,f],undefined).offered.some(l=>l.startsWith('Willing'));
 assert.deepEqual([offers({...r.at('friend'),reactionAvailable:true}),offers({...friend,x:7,y:7}),offers(friend,{...victim,currentHp:100})],[false,false,false],'once a day, within 30 feet, only a blow that drops you');
}
// Noble Bloom: the ally stays at 1 Hit Point and nobody takes the rest; both are Wounded.
{
 const killer=(damageBonus:number,o:Partial<Combatant>={})=>({...foe,weapons:[{...sword,attackBonus:30,damageDie:4,damageBonus}],...o}) as Combatant,victim={...pc,currentHp:10,maxHp:60,tempHp:3} as Combatant;
 const leshy={...kinOf('Noble Bloom','Leshy','Chrysanthemum Leshy',{level:5,x:2,currentHp:40,maxHp:40} as Partial<Combatant>),id:'comb-pc-sheet',name:'Mum'} as Combatant;
 const wounded=(c:Combatant)=>c.conditions.find(k=>k.name==='Wounded')?.value??0;
 const r=brawl([victim,killer(20),leshy],'Noble Bloom'),mum=r.at(leshy.id);
 assert.ok(r.offered.some(l=>l.startsWith('Noble Bloom')),r.offered.join());
 assert.deepEqual([r.pc.currentHp,r.pc.tempHp,dying(r.pc),wounded(r.pc)],[1,0,0,1]);
 assert.deepEqual([mum.currentHp,wounded(mum),mum.reactionAvailable],[40,1,false]);
 const offers=(l:Combatant,v=victim,k=killer(20))=>brawl([v,k,l],undefined).offered.some(x=>x.startsWith('Noble'));
 assert.deepEqual([offers({...mum,reactionAvailable:true}),offers({...leshy,x:7,y:7}),offers(leshy,{...victim,currentHp:100,maxHp:100})],[false,false,false],'once a day, within 30 feet, only a blow that drops them');
 assert.deepEqual([offers(leshy,{...victim,conditions:[{name:'Wounded',value:3}]}),offers(leshy,victim,killer(200))],[false,false],'not when the blow kills outright');
 // The same offer when a spell or a breath deals the damage; never against a death effect.
 const request={id:'breath',actionId:'breath',actorId:'foe',targetIds:['pc']},blast=(death:boolean,answers:{windowId:string;choiceId:string|null}[]=[])=>createDamageWindows(request,answers).protect([victim,killer(0),leshy],'pc',false,[{type:'fire',amount:30}],'Breath',()=>1,30,{death});
 let window:NativeDamageWindow|undefined;
 try{blast(false);}catch(e){if(!(e instanceof NativeDamageWindow))throw e;window=e;}
 assert.equal(window?.choice.actionId,'feats:B7VfoCspflTNfmde');
 assert.deepEqual(blast(false,[{windowId:window!.event.id,choiceId:window!.choice.id}]).sacrifice,{casterId:leshy.id,amount:18,prevented:true},'13 to 1');
 assert.equal(blast(true).sacrifice,undefined);
}
// Deliberate Death: Strike the attacker, then fall.
{
 const killer={...foe,ac:10,weapons:[{...sword,attackBonus:30,damageBonus:30}]} as Combatant,doomed=kinOf('Deliberate Death','Human','Duskwalker',{currentHp:10});
 const plain=brawl([doomed,killer],undefined),r=brawl([doomed,killer],'Deliberate Death');
 assert.ok(plain.offered.some(l=>l.startsWith('Deliberate Death')),plain.offered.join());
 assert.deepEqual([r.pc.currentHp,dying(r.pc),r.pc.daily?.classFeatureDailyUses?.length],[0,1,1]);
 assert.ok(r.foe.currentHp<300&&plain.foe.currentHp===300,'the last blow lands first');
 const offers=(d:Combatant,k=killer)=>brawl([d,k],undefined).offered.some(l=>l.startsWith('Deliberate'));
 assert.deepEqual([offers({...doomed,currentHp:200}),offers({...doomed,weapons:[bow],heldWeaponHands:{b:2}}),offers({...doomed,daily:r.pc.daily})],[false,false,false]);
}
// Chance Death: a fatal recovery check is rolled again, once a day.
{
 const last=kinOf('Chance Death','Human','Duskwalker',{currentHp:0,conditions:[{name:'Dying',value:3},{name:'Unconscious'}]}),tape=(...dice:number[])=>()=>dice.shift()!;
 const saved=rollDyingRecovery(last,13,tape(5,15)),lost=rollDyingRecovery(last,13,tape(5,4));
 assert.deepEqual([saved.actor.defeated===true,dying(saved.actor),saved.fatal,saved.natural],[false,2,5,15]);
 assert.deepEqual([lost.actor.defeated,lost.fatal],[true,5],'the new result stands');
 assert.equal(rollDyingRecovery(last,13,tape(15)).fatal,undefined,'only a fatal check');
 assert.equal(rollDyingRecovery({...last,daily:saved.actor.daily},13,tape(5)).actor.defeated,true,'once a day');
 assert.equal(rollDyingRecovery({...last,feats:[]},13,tape(5)).actor.defeated,true);
 const turn=dispatchCombatAction(initialCombatantSnapshot([last,foe]),endTurnRequest('end','pc','check'),0,geo('pc'),{next:tape(.2,.7)});
 assert.equal(turn.snapshot.state.find(c=>c.id==='pc')!.defeated===true,false,JSON.stringify(turn.route).slice(0,300));
}
// Answers to something that just happened: the settlement marks who can answer, and the answer is an action.
{
 const kin=(feat:string,ancestry:string,patch:Partial<Combatant>={})=>owner(feat,{playerAncestry:ancestry,playerHeritage:'Other',skills:{intimidation:30,performance:30},skillRanks:{intimidation:4,performance:4},...patch},'Ancestry');
 const weak={...foe,saves:{fortitude:0,reflex:0,will:0},vision:'darkvision'} as Combatant,get=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id)!;
 const act=(state:readonly Combatant[],request:ActionRequest,roll:number,turn='pc',now?:number,round=1,pick?:string)=>{
  const g=geo(turn,now,round),random={next:()=>(roll-.5)/20};
  let run=dispatchCombatAction(initialCombatantSnapshot([...state]),request,0,g,random);
  for(let i=0;i<4&&run.snapshot.pending;i++){
   const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices.find(c=>pick!==undefined&&c.label.startsWith(pick));
   run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,choice?.id??null),run.snapshot.revision,g,random) as typeof run;
  }
  return {state:run.snapshot.state,ok:run.snapshot.revision>0,detail:JSON.stringify((run.route as {result?:{issues?:unknown}}).result?.issues??run.route).slice(0,400)};
 };
 const open=(s:readonly Combatant[],now?:number,round=1)=>openConditionResponses(s,{encounterId:'enc',round,...(now===undefined?{}:{nowSeconds:now})});
 const answer=(s:readonly Combatant[],mode:string,roll=10,turn='pc',now?:number,round=1,pick?:string)=>{const [o]=open(s,now,round);assert.ok(o,'nothing to answer');return act(s,l4ClassFeatRequest('answer'+(++n),o.actorId,o.actionId,[],{mode}),roll,turn,now,round,pick);};
 const scare=(a:Combatant,now?:number,round=1,roll=15)=>{const r=act([a,weak],{id:'scare'+(++n),actorId:'pc',actionId:'basic:demoralize',targetIds:['foe']},roll,'pc',now,round);assert.ok(r.ok,r.detail);return r.state;};

 // Savor the Hunt, from a real Demoralize: half your level until your next turn, once per hour.
 const hunter=kin('Savor the Hunt','Bugbear'),scared=scare(hunter,1000);
 assert.equal(get(scared,'foe').conditions.some(c=>c.name==='Frightened'),true);
 assert.deepEqual(open(scared,1000).map(o=>[o.name,o.uses.length]),[['Savor the Hunt',1]]);
 const fed=answer(scared,'use',10,'pc',1000).state,kept=answer(scared,'skip',10,'pc',1000).state;
 assert.deepEqual([get(fed,'pc').tempHp,get(fed,'pc').temporaryHpTurnDuration?.remaining,get(fed,'pc').reactionAvailable,open(fed,1000).length],[7,1,false,0]);
 assert.deepEqual([get(kept,'pc').tempHp,get(kept,'pc').reactionAvailable,open(kept,1000).length],[0,true,0]);
 const rested={...get(fed,'pc'),reactionAvailable:true,tempHp:0,demoralizedTargetIds:[],actionsRemaining:3} as Combatant;
 assert.deepEqual([open(scare(rested,1006,2),1006,2).length,open(scare(rested,4600,601),4600,601).length],[0,1],'once per hour');
 assert.equal(open(scare({...hunter,skills:{intimidation:-30}},1000),1000).length,0,'only when it works');
 assert.equal(open(scare({...hunter,tempHp:20},1000),1000).length,0,'nothing to gain');
 assert.equal(open(settleCombatConditionGrants([hunter,{...weak,id:'other'} as Combatant,weak],'foe',[{name:'Frightened',value:1}],{sourceId:'other',applicationId:'x'})).length,0,'someone else did it');
 assert.ok(!act([hunter,weak],l4ClassFeatRequest('early','pc',SAVOR_THE_HUNT,[],{mode:'use'}),10).ok,'not without its trigger');

 // Razzle-Dazzle: a free action that adds a round to your own dazzle.
 const gnome=kin('Razzle-Dazzle','Gnome',{reactionAvailable:false}),dazzle=(durationRounds?:number)=>settleCombatConditionGrants([gnome,weak],'foe',[{name:'Dazzled',...(durationRounds?{durationRounds,expiresOnId:'pc',expiresAt:'start' as const}:{})}],{sourceId:'pc',applicationId:'flash'});
 assert.equal(get(answer(dazzle(1),'use').state,'foe').conditions.find(c=>c.name==='Dazzled')?.durationRounds,2);
 assert.equal(get(answer(dazzle(1),'skip').state,'foe').conditions.find(c=>c.name==='Dazzled')?.durationRounds,1);
 assert.equal(open(dazzle()).length,0,'no duration to extend');

 // Polymorphic Escape: DC 16 flat check, then an optional Step.
 const shifter=kin('Polymorphic Escape','Yaoguai',{x:3,y:3}),grab=settleCombatConditionGrants([shifter,{...weak,x:4,y:3}],'pc',[{name:'Grabbed',sourceId:'foe',spellDC:20}]);
 const free=answer(grab,'use',16,'foe',undefined,1,'Step west').state,stay=answer(grab,'use',16,'foe',undefined,1,"Don't move").state,held=answer(grab,'use',15,'foe').state;
 assert.deepEqual([get(free,'pc').conditions.length,get(free,'pc').x,get(free,'pc').reactionAvailable],[0,2,false]);
 assert.equal(get(stay,'pc').conditions.length,0);
 assert.deepEqual([get(held,'pc').conditions.map(c=>c.name),get(held,'pc').reactionAvailable],[['Grabbed'],false]);
 assert.equal(open(settleCombatConditionGrants([shifter,weak],'pc',[{name:'Frightened',value:1}])).length,0);

 // Keep the Party Going: an ally drops, and a Performance check helps you or an ally within 30 feet.
 const faun=kin('Keep the Party Going','Faun'),ally={...pc,id:'ally',name:'Ally',x:2,currentHp:5} as Combatant,far={...pc,id:'far',name:'Far',x:7,y:7} as Combatant;
 const drop=(who:string)=>applyCombatDamage([faun,ally,far,weak],{targetId:who,rawDamage:6,damageType:'slashing',isCrit:false},'foe',()=>10).state,down=drop('ally');
 assert.deepEqual(open(down).map(o=>o.uses.map(u=>u.mode)),[['pc','ally']],'the far ally is out of range');
 assert.equal(open(drop('far')).length,0,'still standing');
 assert.deepEqual([answer(down,'pc',15,'foe'),answer(down,'pc',5,'foe')].map(r=>get(r.state,'pc').tempHp),[28,14]);
 assert.equal(get(answer(down.map(c=>c.id==='pc'?{...c,skills:{performance:0}}:c),'pc',10,'foe').state,'pc').tempHp,0);

 // Avenge in Glory: only a dying ally within 30 feet, once a day; the bonuses last as long as the Hit Points.
 const dwarf=kin('Avenge in Glory','Dwarf'),mourn=(who:string,owner=dwarf)=>applyCombatDamage([owner,ally,{...far,currentHp:5},weak],{targetId:who,rawDamage:6,damageType:'slashing',isCrit:false},'foe',()=>10).state;
 const angry=get(answer(mourn('ally'),'use',10,'foe').state,'pc'),bonus=(c:Combatant)=>[ancestryWeaponAttackModifiers(c,'w'),avengeInGloryDamageModifiers(c)].map(m=>m[0]?.value);
 assert.deepEqual([angry.tempHp,angry.temporaryHpTurnDuration?.remaining,angry.reactionAvailable,...bonus(angry)],[14,10,false,1,1]);
 assert.deepEqual(bonus({...angry,temporaryHpSource:'else'}),[undefined,undefined],'other temporary Hit Points give nothing');
 assert.equal(open(mourn('far')).length,0,'35 feet away');
 assert.equal(open(mourn('ally',{...angry,reactionAvailable:true,tempHp:0} as Combatant)).length,0,'once a day');

 // Reassuring Presence: an ally within 30 feet, who is then immune for an hour.
 const anadi=kin('Reassuring Presence','Anadi',{sourceCharacterId:'pc-sheet'}),fear=(state:readonly Combatant[],id:string)=>settleCombatConditionGrants(state,id,[{name:'Frightened',value:2,sourceId:'foe'}]),frightened=(s:readonly Combatant[],id='ally')=>get(s,id).conditions.find(c=>c.name==='Frightened')?.value;
 const calmed=answer(fear([anadi,ally,far,weak],'ally'),'use',10,'foe',1000).state;
 assert.deepEqual([frightened(calmed),get(calmed,'pc').reactionAvailable],[1,false]);
 assert.deepEqual([frightened(answer(fear([anadi,ally,weak],'ally'),'skip',10,'foe',1000).state),open(fear([anadi,ally,far,weak],'far')).length,open(fear([anadi,weak],'pc')).length],[2,0,0]);
 const scaredAgain=fear(calmed.map(c=>c.id==='pc'?{...c,reactionAvailable:true}:c.id==='ally'?{...c,conditions:[]}:c),'ally');
 assert.deepEqual([open(scaredAgain,1006,2).length,open(scaredAgain,4600,601).length],[0,1],'immune for an hour');

 // Life-Giving Magic and Maiden's Mending: temporary Hit Points after the right kind of cast, once a minute.
 const magic=(name:string,tradition:'primal'|'occult',spell:string,rank:number,castingType:'innate'|'spontaneous')=>({name,tradition,castingType,ability:'cha',attackBonus:20,spellDC:30,slotsMax:{1:2},slotsUsed:{},spells:[resolveSpellEntry(spell,rank,tradition,14,false,castingType==='innate')]}) as NonNullable<Combatant['spellcasters']>[number];
 const cast=(a:Combatant,caster:ReturnType<typeof magic>)=>{const actor={...a,spellcasters:[caster]} as Combatant,option=buildCastOptions(actor)[0],r=planSpellCastDebit([actor,weak],{actorId:'pc',optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:option.spell.actions===1?1:2});assert.ok(r.ok,JSON.stringify(r));return r.state;};
 const sprite=kin('Life-Giving Magic','Gnome',{playerHeritage:'Fey-Touched Gnome'}),glow=cast(sprite,magic('Fey-Touched Gnome (Innate)','primal','Light',0,'innate')),lit=get(answer(glow,'use',10,'pc',1000).state,'pc');
 assert.deepEqual([lit.tempHp,lit.temporaryHpTurnDuration,lit.reactionAvailable],[7,{kind:'turns',actorId:'pc',boundary:'end',remaining:2},false]);
 const later=cast({...lit,tempHp:0,reactionAvailable:true,actionsRemaining:3} as Combatant,magic('Fey-Touched Gnome (Innate)','primal','Light',0,'innate'));
 assert.deepEqual([open(later,1030,6).length,open(later,1060,11).length],[0,1],'once a minute');
 assert.equal(open(cast(sprite,magic('Druid','primal','Light',0,'spontaneous'))).length,0,'not an innate spell');
 assert.equal(open(cast(sprite,magic('Moon May (Innate)','occult','Guidance',0,'innate'))).length,0,'not from a gnome feat or heritage');
 const maiden=kin("Maiden's Mending",'Human',{playerHeritage:'Changeling'}),moon=classifyImportedFeat('Moon May','Ancestry',1);
 assert.equal(open(cast(maiden,magic('Bard','occult','Soothe',1,'spontaneous'))).length,1);
 assert.equal(open(cast(maiden,magic('Bard','occult','Daze',0,'spontaneous'))).length,0,'a cantrip needs changeling blood');
 assert.equal(open(cast({...maiden,feats:[...maiden.feats!,moon]},magic('Moon May (Innate)','occult','Guidance',0,'innate'))).length,1);

 // Caretaker's Restoration: a shield that breaks, but is not destroyed, comes back 1 above its Broken Threshold.
 const steel={name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:12,brokenThreshold:10},jotun=kin("Caretaker's Restoration",'Jotunborn',{shield:steel,shieldHeld:true,hasShieldBlock:true,conditions:[{name:'Shield Raised'}]}),guard=classifyImportedFeat('Shield Block','General',1);
 const block=(d:Combatant,damageBonus:number)=>struck({...d,feats:[...d.feats!,guard]},'w','Shield Block',42,{...foe,weapons:[{...sword,attackBonus:30,damageDie:4,damageBonus}]});
 const cracked=block(jotun,9);
 assert.ok(cracked.d.shield!.currentHp>0&&cracked.d.shield!.currentHp<=10,JSON.stringify([cracked.offered,cracked.d.shield]));
 const mended=get(answer([cracked.d,cracked.foe],'use',10,'foe').state,'pc');
 assert.deepEqual([mended.shield!.currentHp,mended.daily?.classFeatureDailyUses?.length],[11,1]);
 assert.equal(open([block({...jotun,shield:{...steel,maxHp:60,currentHp:60,brokenThreshold:10}},9).d]).length,0,'still whole');
 assert.equal(open([block(jotun,40).d]).length,0,'destroyed');

 // Let's Try That Again: any failed skill check, once a day, second result kept.
 const sharp={...weak,perception:15} as Combatant;
 const second=(a:Combatant,kind:'demoralize'|'feint',rolls:number[],pick?:string,target=sharp,now?:number)=>{
  const g=geo('pc',now),random={next:()=>((rolls.length>1?rolls.shift()!:rolls[0])-.5)/20},labels:string[]=[];
  let run=dispatchCombatAction(initialCombatantSnapshot([a,target]),{id:kind+(++n),actorId:'pc',actionId:'basic:'+kind,targetIds:['foe']},0,g,random);
  for(let i=0;i<4&&run.snapshot.pending;i++){
   const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices.find(c=>pick!==undefined&&c.label.startsWith(pick));labels.push(...prompt.choices.map(c=>c.label));
   run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,choice?.id??null),run.snapshot.revision,g,random) as typeof run;
  }
  assert.ok(run.snapshot.revision>0&&!run.snapshot.pending,kind+n+JSON.stringify((run.route as {result?:{issues?:unknown}}).result?.issues??run.route).slice(0,300));
  return {pc:get(run.snapshot.state,'pc'),foe:get(run.snapshot.state,'foe'),labels,degree:run.snapshot.receipts.at(-1)!.changes.find(c=>typeof c.data.degree==='string')?.data.degree};
 };
 const reborn=kin("Let's Try That Again",'Human',{playerHeritage:'Reincarnated',sourceCharacterId:'pc-sheet',skills:{intimidation:0}}),again=second(reborn,'demoralize',[2,19],"Let's Try");
 assert.ok(again.labels.some(l=>l.startsWith("Let's Try That Again (reaction, once per day)")),again.labels.join());
 assert.deepEqual([again.degree!=='failure'&&again.degree!=='criticalFailure',again.pc.reactionAvailable,again.pc.daily?.ancestryUses],[true,false,["Let's Try That Again"]]);
 assert.deepEqual(second({...again.pc,reactionAvailable:true,demoralizedTargetIds:[],actionsRemaining:3},'demoralize',[2]).labels,[],'once per day');
 assert.deepEqual(second({...reborn,reactionAvailable:false},'demoralize',[2]).labels,[]);

 // Elven Persistence: 12 + proficiency in place of a failed roll, without a reroll, once a day.
 const grim={...weak,saves:{...weak.saves,will:18}} as Combatant,prof=reborn.level+2;
 const elf=kin('Elven Persistence','Elf',{sourceCharacterId:'pc-sheet',id:'pc',skills:{intimidation:prof+1},skillRanks:{intimidation:2}}),persist=(a:Combatant,rolls:number[],will=prof+2)=>second(a,'demoralize',rolls,'Elven',{...grim,saves:{...grim.saves,will}});
 const stood=persist(elf,[8]);
 assert.deepEqual([stood.labels,stood.degree,stood.pc.daily?.ancestryUses],[['Elven Persistence (once per day) — 12 + your proficiency instead of the roll'],'success',['Elven Persistence']]);
 assert.equal(persist(elf,[8],prof+3).degree,'failure','one short: the skill bonus above proficiency does not count');
 assert.deepEqual([persist({...stood.pc,demoralizedTargetIds:[],actionsRemaining:3},[8]).labels,persist({...elf,skillRanks:{intimidation:0}},[8]).labels,persist(elf,[1]).labels],[[],[],[]],'once a day, trained, and not after a critical failure');
 // The board's own checks offer it too, and a Hero Point does not rule it out.
 {
  let asked:PendingHeroReroll|null=null,state=[elf];const settled:number[]=[];
  const {runChecksWithHeroPoints}=createBoardCheckActions({combatants:state,setCombatants:u=>{state=typeof u==='function'?u(state):u;},pushLog:()=>{},setPendingHeroReroll:p=>{asked=p as PendingHeroReroll|null;}});
  runChecksWithHeroPoints([{pc:elf,luckContext:{kind:'skill',skill:'intimidation'},label:'Check',dc:prof+12,nat:4,totalOf:n=>n+prof+1,degreeOf:n=>n+prof+1>=prof+12?'success':'failure',fortune:true,apply:n=>{settled.push(n);}}]);
  const options=(asked as PendingHeroReroll|null)?.luckOptions??[];
  assert.deepEqual(options.map(o=>o.name),['Elven Persistence']);options[0].onUse();
  assert.deepEqual([settled,state[0].daily?.ancestryUses],[[11],['Elven Persistence']],'a result of 12 + proficiency');
 }

 // Squawk!: a critically failed Feint only fails; the witness is wise to it for a day.
 const bird=kin('Squawk!','Tengu',{sourceCharacterId:'pc-sheet',skills:{deception:0},skillRanks:{deception:2}}),flap=second(bird,'feint',[2],'Squawk',sharp,1000),fell=second(bird,'feint',[2],undefined,sharp,1000);
 assert.deepEqual([fell.labels,fell.degree,flap.degree],[['Squawk! (reaction) — a failure instead of a critical failure'],'criticalFailure','failure']);
 assert.deepEqual([flap.pc.reactionAvailable,fell.pc.reactionAvailable],[false,true]);
 const off=(c:Combatant)=>JSON.stringify([c.conditions,c.sourceScopedEffects]);
 assert.notEqual(off(fell.pc),off(flap.pc),'a critical failure leaves you exposed, a failure does not');
 assert.deepEqual(second({...flap.pc,reactionAvailable:true,actionsRemaining:3},'feint',[2],undefined,flap.foe,1006).labels,[],'immune for 24 hours');
 assert.deepEqual(second(bird,'feint',[2],undefined,{...sharp,traits:['tengu']} as Combatant).labels,[],'other tengu are not fooled');
 assert.deepEqual(second(kin('Squawk!','Tengu',{sourceCharacterId:'pc-sheet',skills:{intimidation:0}}),'demoralize',[2]).labels,[],'a Demoralize loses nothing more');

 // Nanite Surge and Community Knowledge: +2 to the next skill check this turn, once an hour.
 const skillTotal=(s:readonly Combatant[])=>{const r=act(s,{id:'surged'+(++n),actorId:'pc',actionId:'basic:demoralize',targetIds:['foe']},10,'pc',1000);assert.ok(r.ok,r.detail);return r.state;};
 for(const [feat,ancestry,id] of [['Nanite Surge','Android','feats:JS24EjgLYcHB9E3T'],['Community Knowledge','Kashrishi','feats:d8SK0BQmTZiJ0VT7']] as const){
  const a=kin(feat,ancestry,{skills:{intimidation:30}}),surge=act([a,weak],l4ClassFeatRequest('surge'+(++n),'pc',id),10,'pc',1000);
  assert.ok(surge.ok,surge.detail);
  const lit=get(surge.state,'pc');
  assert.deepEqual([lit.reactionAvailable,lit.actionsRemaining,lit.conditions.find(c=>c.name==='Skill Surge')?.value],[false,3,2]);
  assert.deepEqual(combatLightsForState([],surge.state).map(l=>[l.brightRadiusFt,l.dimRadiusFt]),feat==='Nanite Surge'?[[0,10]]:[]);
  assert.equal(planSocialCheck(surge.state,lit,weak,'demoralize',{},geo('pc',1000).strike)!.modifier-planSocialCheck([a,weak],a,weak,'demoralize',{},geo('pc',1000).strike)!.modifier,2);
  assert.equal(guidanceBonus(lit.conditions),0,'not on attacks or saves');
  assert.ok(!get(skillTotal(surge.state),'pc').conditions.some(c=>c.name==='Skill Surge'),'spent on the check');
  assert.ok(!act([{...lit,reactionAvailable:true,conditions:[]},weak],l4ClassFeatRequest('surge'+(++n),'pc',id),10,'pc',1006,2).ok,'once per hour');
  assert.ok(!act([{...a,reactionAvailable:false},weak],l4ClassFeatRequest('surge'+(++n),'pc',id),10,'pc',1000).ok);
 }

 // Theoretical Acumen: the skill that identified a creature stands in once.
 const scholar=kin('Theoretical Acumen','Gnome',{skills:{arcana:25,deception:0,intimidation:0},skillRanks:{arcana:2,deception:2,intimidation:2},saves:{fortitude:0,reflex:0,will:0},ac:10,perception:5}),
  recalled=[markRecall(scholar,'foe',25),weak];
 assert.deepEqual(open(recalled).map(o=>[o.name,o.uses.map(u=>u.mode)]),[['Theoretical Acumen',['any','defense']]]);
 const wise=get(answer(recalled,'any').state,'pc'),wary=get(answer(recalled,'defense').state,'pc'),plain=get(answer(recalled,'skip').state,'pc');
 assert.deepEqual([wise,plain].map(c=>[c.reactionAvailable,c.daily?.classFeatureDailyUses?.length??0,c.conditions.length]),[[true,1,1],[true,0,0]]);
 const social=(a:Combatant,kind:'feint'|'demoralize',t=sharp)=>planSocialCheck([a,t],a,t,kind,{},geo('pc').strike)!.modifier;
 assert.deepEqual((['feint','demoralize'] as const).map(k=>[social(wise,k)-social(plain,k),social(wary,k)-social(plain,k)]),[[25,0],[25,0]]);
 assert.equal(social(wise,'feint',{...sharp,id:'other'}),social(plain,'feint',{...sharp,id:'other'}),'only that creature');
 assert.equal(resolveSeekPerception(wise,'foe').total,25);
 assert.equal(second(wise,'feint',[10]).pc.conditions.some(c=>c.name==='Theoretical Acumen'),false,'used once');
 assert.deepEqual(ancestryMagicSaveReactions(wary,['fire'],false,'reflex','foe'),['Theoretical Acumen']);
 assert.deepEqual([ancestryMagicSaveReactions(wary,['fire'],false,'reflex','other'),ancestryMagicSaveReactions(plain,['fire'],false,'reflex','foe')],[[],[]]);
 assert.equal(applyAncestryMagicSaveReaction(wary,'Theoretical Acumen',['fire'],false,'reflex','foe').modifier.value,25-resolveEffectiveSave(wary,'reflex',[],['fire']).total);
 const guarded=struck({...wary,skills:{...wary.skills}},'w','Theoretical Acumen',42,{...foe,weapons:[{...sword,attackBonus:12}]} as Combatant);
 assert.ok(guarded.offered.includes('Theoretical Acumen (the attack rolls against your recalled skill DC of 35 instead of your AC)'),guarded.offered.join());
 assert.deepEqual([guarded.d.currentHp,guarded.d.reactionAvailable,guarded.d.conditions.length],[300,true,0]);

 // Keep up Appearances: asked only when a foe here preys on fear; those fooled cannot use it.
 const proud=kin('Keep up Appearances','Human',{skills:{deception:30},skillRanks:{deception:4}}),fright=(s:readonly Combatant[])=>settleCombatConditionGrants(s,'pc',[{name:'Frightened',value:1}],{sourceId:'foe',applicationId:'fear'+(++n)});
 assert.equal(open(fright([proud,weak])).length,0,'nobody here gains from it');
 const calm=foolObservers(get(fright([proud,weak]),'pc'),['foe']);
 assert.deepEqual([believesUnafraid('foe',calm),believesUnafraid('other',calm)],[true,false]);
 assert.equal(believesUnafraid('foe',get(settleCombatConditionGrants([calm,weak],'pc',[{name:'Frightened',value:3}],{sourceId:'foe',applicationId:'worse'}),'pc')),false,'a new fright needs a new act');
}
// In the feat list, each of them says when it comes up instead of opening a manual ruling.
for(const id of [...publishedReactionIds,...SAVE_REROLLS.map(r=>r.id),...L4_CLASS_FEAT_ACTION_SPECS.filter(s=>s.triggered&&!s.feat&&s.id.startsWith('feats:')&&!hasOwnControl({publishedFeatSourceId:s.id})).map(s=>s.id)].filter(id=>!id.startsWith('equipment:')))
 assert.match(promptedReactionNote({publishedFeatSourceId:id})??'',/^No need to press this/,id);
for(const [name,note] of [['Squawk!','you are asked when you critically fail a Feint'],['Courteous Comeback','it happens by itself when'],['Bounce Boost','its button is beside the jumps']])
 assert.ok(promptedReactionNote(classifyImportedFeat(name,'Ancestry',1))?.startsWith('No need to press this: '+note),name);
// Piercing Doom spends a point of doomed for void damage.
{
 const a=owner('Piercing Doom',{conditions:[{name:'Doomed',value:2}],weapons:[{...sword,attackBonus:60}]},'Archetype'),id='feats:4bKTV1UHBP3qSjzr';
 const run=(d:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([d,{...foe,ac:20}]),strikeVariantRequest('pd'+(++n),'pc',id,'foe','w'),0,geo('pc'),new SeededRandom(42));
 const hit=run(a);
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route).slice(0,500));
 assert.equal(hit.snapshot.state.find(c=>c.id==='pc')!.conditions.find(c=>c.name==='Doomed')?.value,1);
 assert.ok(JSON.stringify(hit.snapshot.receipts.at(-1)!.changes).includes('"void"'));
 assert.equal(run({...a,conditions:[{name:'Doomed',value:1}]}).snapshot.revision,0,'needs doomed 2');
 const miss=run({...a,weapons:[{...sword,attackBonus:-40}]});
 assert.equal(miss.snapshot.state.find(c=>c.id==='pc')!.conditions.find(c=>c.name==='Doomed')?.value,2);
}
// Perfect Finisher rolls twice and spends panache like every finisher.
{
 const a=owner('Perfect Finisher',{className:'Swashbuckler',conditions:[{name:'Panache'}],weapons:[{...sword,traits:['Finesse']}]}),id='feats:BuaTJxALqxM5EZav';
 const run=(d:Combatant,seed:number)=>dispatchCombatAction(initialCombatantSnapshot([d,foe]),strikeVariantRequest('pf'+(++n),'pc',id,'foe','w'),0,geo('pc'),new SeededRandom(seed));
 const done=run(a,42);
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route).slice(0,500));
 const after=done.snapshot.state.find(c=>c.id==='pc')!;
 assert.deepEqual([after.conditions.some(c=>c.name==='Panache'),after.finisherUsed],[false,true]);
 // Across seeds the second die only ever helps, and the same Strike without it hits less.
 const hits=(id2:string)=>Array.from({length:60},(_,i)=>dispatchCombatAction(initialCombatantSnapshot([{...a,feats:[...a.feats!,{...classifyImportedFeat('Confident Finisher','Class',1)}]},{...foe,ac:33}]),strikeVariantRequest('h'+(++n),'pc',id2,'foe','w'),0,geo('pc'),new SeededRandom(i+1)))
  .filter(r=>r.snapshot.state.find(c=>c.id==='foe')!.currentHp<300).length;
 const [twice,once]=[hits(id),hits('basic:strike')];
 assert.ok(twice>once+8,twice+' against '+once);
 assert.equal(run({...a,conditions:[]},42).snapshot.revision,0,'panache is required');
}
// Initiative: the feat's bonus, its daily limit and the extra action.
{
 const sheet={...createStarterRoster()[0],id:'x',level:5,feats:[{...classifyImportedFeat('All This Has Happened Before','Ancestry',5),slot:'Ancestry 5'}]} as CharacterSheet;
 assert.deepEqual(initiativeActionsFor([sheet]).map(x=>x.profile.key),['happened-before']);
 const entries=['happened-before:x'];
 assert.equal(chosenInitiativeCircumstance([sheet],entries,sheet),4);
 assert.equal(chosenInitiativeCircumstance([sheet],undefined,sheet),0,'nothing happens unless the player chooses it');
 const start=(first:boolean)=>applyHappenedBefore([{...pc,id:'comb-pc-x',firstTurnStarted:first}],[sheet],entries,[])[0];
 assert.deepEqual([start(true).quickenedAction,start(true).reactionAvailable,start(false).quickenedAction,start(false).reactionAvailable],[true,true,undefined,false]);
 const quick=start(true);
 const uses=(kind:string)=>planCombatActionDebit([quick],quick.id,1,0,kind)?.useQuickened;
 assert.deepEqual([uses('basic:recall-knowledge'),uses('basic:step'),uses('basic:strike')],[true,true,false]);
 assert.equal(initiativeActionsFor([{...sheet,daily:quick.daily}]).length,0,'once per day');
 const duelist={...sheet,feats:[classifyImportedFeat("Duelist's Edge",'Archetype',4)]} as CharacterSheet;
 assert.equal(chosenInitiativeCircumstance([duelist],['duelists-edge:x'],duelist),2);
}
// A Skilled Human's skill becomes expert at level 5 by itself, so it is not offered as that level's increase.
{
 const base=createStarterRoster().find(c=>c.className==='Fighter')!;
 const human={...base,source:'builder',level:4,ancestry:'Human',heritage:'Skilled Human',specials:['Skilled Human: arcana'],skills:{...base.skills,arcana:{...base.skills.arcana,profRank:2}}} as CharacterSheet;
 const slots=(c:CharacterSheet)=>levelAdvancementRequirements(c,createLevelAdvancementDraft(c)!)!.skillSlots;
 assert.ok(slots(human).length&&slots(human).every(s=>!JSON.stringify(s).includes('"arcana"')),JSON.stringify(slots(human)));
 assert.ok(slots({...human,heritage:'Versatile Human',specials:[]}).some(s=>JSON.stringify(s).includes('"arcana"')));
}
console.log('Published defensive reactions, Piercing Doom, Perfect Finisher and initiative feats passed');
