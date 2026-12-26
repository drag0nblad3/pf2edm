import assert from 'node:assert/strict';
import type {CharacterSheet,CombatEncounterData,Combatant,WeaponAttack} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {createLevelAdvancementDraft,levelAdvancementRequirements} from '../src/lib/campaigns/levelAdvancementDraft';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {applyHappenedBefore,chosenInitiativeCircumstance,initiativeActionsFor} from '../src/lib/rules/integration/initiativeFreeActions';
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {conditionInteractChoices,conditionInteractRequest} from '../src/lib/rules/integration/conditionInteractRecovery';
import {sourceImmunityBlocks} from '../src/lib/rules/integration/combatSourceImmunity';

const w=(patch:Partial<WeaponAttack>)=>({id:'w',name:'Weapon',attackBonus:20,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[],weaponCategory:'martial',group:'sword',...patch}) as unknown as WeaponAttack;
const sword=w({}),bow=w({id:'b',group:'bow',isRanged:true,rangeIncrementFt:60,damageType:'piercing'}),ray=w({id:'r',isRanged:true,rangeIncrementFt:60,damageType:'fire'});
const pc={id:'pc',name:'Pat',side:'pc',x:0,y:0,zFt:0,level:14,actionsRemaining:3,currentHp:300,maxHp:300,tempHp:0,conditions:[],weapons:[sword],heldWeaponHands:{w:1},freeHands:1,attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:34,speedFt:25,vision:'normal',initiative:5,traits:[],feats:[]} as unknown as Combatant;
const foe={...pc,id:'foe',name:'Foe',side:'enemy',x:1,weapons:[sword,bow,ray],initiative:20} as Combatant;
const tileMap=new Map(),encounter={id:'enc',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const geo=(turnOwnerId:string,nowSeconds?:number,round=1)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId,defensiveWindows:true,outcomeWindows:true,...(nowSeconds===undefined?{}:{nowSeconds})}});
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
 assert.equal(run.snapshot.revision>0,true,JSON.stringify(run.route).slice(0,500));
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
