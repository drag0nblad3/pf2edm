import assert from 'node:assert/strict';
import type {Combatant,CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {evenTheOddsReady,evenTheOddsRequest} from '../src/lib/rules/integration/evenTheOdds';
import {raiseSymbolRequest} from '../src/lib/rules/integration/raiseSymbol';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {initiativeActionsFor,initiativeActionEntry} from '../src/lib/rules/integration/initiativeFreeActions';

const encounter=geometry.encounter;
const feat=(name:string,level=4)=>classifyImportedFeat(name,'Class',level);

// Even the Odds: flanked as the turn begins -> free panache until turn end, once per encounter.
{
 const swash={...hero,className:'Swashbuckler',level:4,x:2,y:2,feats:[feat('Even the Odds')]} as Combatant;
 const a={...enemy,id:'a',x:1,y:2},b={...enemy,id:'b',x:3,y:2};
 const start=(state:Combatant[])=>settleTurnBoundary(state,'b',1,new Set(['b']),{sizeGeometry:{encounter,tileMap:new Map()}}).state;
 const begun=start([swash,a,b]).find(c=>c.id==='hero')!;
 assert.ok(evenTheOddsReady(begun,'hero'),'flanked at turn start');
 assert.ok(!evenTheOddsReady(start([swash,a,{...b,x:2,y:3}]).find(c=>c.id==='hero')!,'hero'),'not flanked');
 const live={...begun,actionsRemaining:3};
 const done=dispatchCombatAction(initialCombatantSnapshot([live,a,b]),evenTheOddsRequest('odds','hero'),0,geometry,new SeededRandom(1));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(after.actionsRemaining,3,'free action');
 assert.ok(after.conditions.some(c=>c.name==='Panache'&&c.durationRounds===1&&c.expiresAt==='end'));
 const ended=settleTurnBoundary(done.snapshot.state,'hero',1,new Set(['hero']),{sizeGeometry:{encounter,tileMap:new Map()}}).state.find(c=>c.id==='hero')!;
 assert.ok(!ended.conditions.some(c=>c.name==='Panache'),'panache ends with the turn');
 const again=start([{...ended,conditions:[]},a,b]).find(c=>c.id==='hero')!;
 assert.ok(!evenTheOddsReady(again,'hero'),'once per 10 minutes');
 console.log('Even the Odds: flanked turn-start free panache, once per encounter');
}

// Raise Symbol: held religious symbol, +2 circumstance to saves, success -> critical vs vitality/void.
{
 const symbol={id:'symbol',name:'Religious Symbol (Wooden)',equipmentSourceId:'equipment:plplsXJsqrdqNQVI',hands:1} as NonNullable<Combatant['carriedItems']>[number];
 const cleric={...hero,className:'Cleric',level:4,feats:[feat('Raise Symbol')],carriedItems:[symbol],heldItemHands:{symbol:1},saves:{fortitude:5,reflex:5,will:5}} as Combatant;
 const refused=previewBasicAction(initialCombatantSnapshot([{...cleric,heldItemHands:{}},enemy]),raiseSymbolRequest('no-symbol','hero'),geometry);
 assert.ok(refused.route==='resolver'&&!refused.result.allowed,'requires a wielded symbol');
 const raised=dispatchCombatAction(initialCombatantSnapshot([cleric,enemy]),raiseSymbolRequest('raise','hero'),0,geometry,new SeededRandom(1));
 assert.ok(raised.route.route==='resolver'&&raised.route.result.status==='completed',JSON.stringify(raised.route));
 const r=raised.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(r.actionsRemaining,2);
 const plain=resolveRolledEffectSave(cleric,'will',10,20,[]);
 const bonus=resolveRolledEffectSave(r,'will',10,20,[]);
 assert.equal(bonus.total-plain.total,2,'+2 circumstance to Will');
 assert.equal(resolveRolledEffectSave(r,'reflex',10,20,[]).total-resolveRolledEffectSave(cleric,'reflex',10,20,[]).total,2,'+2 to Reflex');
 assert.equal(resolveRolledEffectSave(r,'fortitude',10,15,['void']).degree,'criticalSuccess','success upgrades vs void');
 assert.equal(resolveRolledEffectSave(r,'fortitude',10,15,['fire']).degree,'success');
 console.log('Raise Symbol: held symbol, +2 saves, vitality/void success upgrade');
}

// Swaggering Initiative and Scout's Warning: chosen before rolling, replayed from start evidence.
{
 const enc:CombatEncounterData={id:'init-l4',title:'Init',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:10,gridHeight:10,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],enemies:[]};
 const swash={...buildCharacterSheetFromDraft({...createRecommendedDraft('Swashbuckler',4),selectedFeats:[]}),id:'swash'} as CharacterSheet;
 const ranger={...buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:[]}),id:'ranger',explorationActivity:'Scout'} as CharacterSheet;
 const withFeat=(s:CharacterSheet,name:string)=>({...s,feats:[...s.feats,{...feat(name),category:'Class' as const}]}) as CharacterSheet;
 const party=[withFeat(swash,'Swaggering Initiative'),withFeat(ranger,"Scout's Warning")];
 assert.deepEqual(initiativeActionsFor(party).map(x=>x.profile.key).sort(),['scouts-warning','swaggering-initiative']);
 const init=(actions:string[])=>initializeEncounterWithExploration(party,enc,[],'none',[],new SeededRandom(7),[],undefined,actions);
 const base=init([]),chosen=init([initiativeActionEntry('swaggering-initiative','swash'),initiativeActionEntry('scouts-warning','ranger')].sort());
 const total=(r:ReturnType<typeof init>,id:string)=>r.combatants.find(c=>c.id==='comb-pc-'+id)!.initiative;
 // Swashbuckler: Scout (+1 ally Scout bonus) and Scout's Warning (+2) do not stack with Swaggering's +2.
 assert.equal(total(chosen,'swash')-total(base,'swash'),1,'own +2 circumstance replaces the +1 Scout bonus');
 assert.equal(total(chosen,'ranger'),total(base,'ranger'),"the warner itself gains nothing");
 const first=chosen.combatants.find(c=>!c.masterCombatantId)!;
 const swashActor=chosen.combatants.find(c=>c.id==='comb-pc-swash')!;
 assert.equal(swashActor.conditions.some(k=>k.name==='Panache'),first.id===swashActor.id,'panache only when first to act');
 console.log("Swaggering Initiative and Scout's Warning: start choices, circumstance bonuses and first-to-act panache");
}

// Favored Prey: a targeted initiative free action (Hunt Prey on a chosen visible enemy of the category).
{
 const {instantiateCreature}=await import('../src/lib/bestiary');
 const {advancementParameterOptions}=await import('../src/lib/advancementFeatParameters');
 const {lookupCompendiumFeat}=await import('../src/lib/pf2eRulesCompendium');
 const wolf=instantiateCreature({compendiumId:'pathfinder-monster-core:AFWmiIBJ7ypgydQD',id:'fp-wolf',spawnX:5,spawnY:1});
 const enc:CombatEncounterData={id:'fp-l4',title:'Prey',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:10,gridHeight:10,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[wolf]};
 const base={...buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:[]}),id:'fpr'} as CharacterSheet;
 const compendium=lookupCompendiumFeat('Favored Prey')!;
 assert.deepEqual(advancementParameterOptions(base,compendium)?.options,['Animals','Beasts','Dragons','Fungi and Plants'],'category chosen when the feat is taken');
 const withPrey=(extra:string)=>({...base,feats:[...base.feats,{...feat('Favored Prey'),category:'Class' as const,extra}]}) as CharacterSheet;
 const animals=withPrey('Animals');
 const [entry]=initiativeActionsFor([animals]);
 assert.ok(entry?.profile.target?.(animals,wolf.traits),'wolves are animals');
 assert.ok(!entry.profile.target!(withPrey('Dragons'),wolf.traits));
 const init=(actions:string[],pc=animals)=>initializeEncounterWithExploration([pc],enc,[],'none',[],new SeededRandom(7),[],undefined,actions);
 const ranger=(r:ReturnType<typeof init>)=>r.combatants.find(c=>c.id==='comb-pc-fpr')!;
 const preyId=init([]).combatants.find(c=>c.side==='enemy')!.id;
 assert.equal(ranger(init([])).huntedPreyId,undefined);
 assert.equal(ranger(init([initiativeActionEntry('favored-prey','fpr',0)])).huntedPreyId,preyId,'free Hunt Prey on the chosen wolf');
 assert.equal(ranger(init([initiativeActionEntry('favored-prey','fpr',0)],withPrey('Dragons'))).huntedPreyId,undefined,'wrong category: no prey');
 console.log('Favored Prey: category choice, chosen visible enemy designated as prey at initiative');
}

// Strike variants (strikeVariants.ts): Head Stomp, Dual-Handed Assault, Twirling Throw.
{
 const {HEAD_STOMP,DUAL_HANDED_ASSAULT,TWIRLING_THROW,strikeVariant,strikeVariantRequest}=await import('../src/lib/rules/integration/strikeVariants');
 const fist={id:'fist',name:'Fist',attackBonus:20,damageDice:1,damageDie:4,damageBonus:0,damageType:'bludgeoning',isRanged:false,reachFt:5,reload:0,traits:['Agile','Finesse','Nonlethal','Unarmed'],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const rogue={...hero,className:'Rogue',level:4,feats:[feat('Head Stomp')],weapons:[fist]} as Combatant;
 const prone={...enemy,conditions:[{name:'Prone'}]} as Combatant;
 const standing=previewBasicAction(initialCombatantSnapshot([rogue,enemy]),strikeVariantRequest('stomp-0','hero',HEAD_STOMP,'enemy','fist'),geometry);
 assert.ok(standing.route==='resolver'&&!standing.result.allowed,'target must be prone');
 const stomp=dispatchCombatAction(initialCombatantSnapshot([rogue,prone]),strikeVariantRequest('stomp','hero',HEAD_STOMP,'enemy','fist'),0,geometry,new SeededRandom(42));
 assert.ok(stomp.route.route==='resolver'&&stomp.route.result.status==='completed',JSON.stringify(stomp.route));
 const stomped=stomp.snapshot.state.find(c=>c.id==='enemy')!;
 assert.ok(stomped.currentHp<prone.currentHp,'the Strike hits');
 const stupefied=stomped.conditions.find(c=>c.name==='Stupefied');
 assert.ok(stupefied&&stupefied.value!>=1&&stupefied.durationRounds===2&&stupefied.expiresOnId==='hero','stupefied until the end of your next turn');
 assert.ok(stomped.conditions.some(c=>c.name==='Off-Guard'&&c.sourceId==='hero'&&c.durationRounds===2));
 assert.equal(stomp.snapshot.state.find(c=>c.id==='hero')!.attacksThisTurn,1,'counts for MAP');
 console.log('Head Stomp: prone target, stupefied and off-guard on a hit');

 const sword=hero.weapons[0];
 const fighter={...hero,className:'Fighter',level:4,feats:[feat('Dual-Handed Assault')],heldWeaponHands:{sword:1},freeHands:1} as Combatant;
 assert.deepEqual(strikeVariant(DUAL_HANDED_ASSAULT)!.damage!(fighter,sword,enemy),{diceOverrides:[{id:'dual-handed-assault/die-step',priority:0,mode:'upgrade'}]},'die step without two-hand');
 const bastard={...sword,id:'bastard',traits:['Two-Hand d12']} as typeof sword;
 assert.deepEqual(strikeVariant(DUAL_HANDED_ASSAULT)!.damage!(fighter,bastard,enemy),{diceOverrides:[{id:'dual-handed-assault/two-hand',priority:0,mode:'faces',value:12}],baseDamageAdjustment:1},'two-hand die plus dice-count bonus');
 const noHand=previewBasicAction(initialCombatantSnapshot([{...fighter,freeHands:0},enemy]),strikeVariantRequest('dha-0','hero',DUAL_HANDED_ASSAULT,'enemy','sword'),geometry);
 assert.ok(noHand.route==='resolver'&&!noHand.result.allowed,'needs a free hand');
 const dha=dispatchCombatAction(initialCombatantSnapshot([fighter,enemy]),strikeVariantRequest('dha','hero',DUAL_HANDED_ASSAULT,'enemy','sword'),0,geometry,new SeededRandom(42));
 assert.ok(dha.route.route==='resolver'&&dha.route.result.status==='completed',JSON.stringify(dha.route));
 const after=dha.snapshot.state.find(c=>c.id==='hero')!;
 assert.ok(after.flourishUsed,'flourish spent');
 const again=previewBasicAction(dha.snapshot,strikeVariantRequest('dha-2','hero',DUAL_HANDED_ASSAULT,'enemy','sword'),geometry);
 assert.ok(again.route==='resolver'&&!again.result.allowed,'one flourish per turn');
 console.log('Dual-Handed Assault: free hand, flourish, die step or two-hand die');

 const dagger={id:'dagger',name:'Dagger',attackBonus:20,damageDice:1,damageDie:4,damageBonus:0,damageType:'piercing',isRanged:true,rangeIncrementFt:10,reachFt:5,reload:0,traits:['Agile','Finesse','Thrown 10'],propertyRunes:[]} as unknown as typeof sword;
 const swash={...hero,className:'Swashbuckler',level:4,feats:[feat('Flying Blade',1),feat('Twirling Throw')],weapons:[dagger],conditions:[{name:'Panache'}]} as Combatant;
 const far={...enemy,x:5,y:0};
 const mods=strikeVariant(TWIRLING_THROW)!.attackModifiers!(swash,far,dagger);
 assert.ok(mods.length===1&&mods[0].value>0,'offsets the 2nd and 3rd increment penalty: '+JSON.stringify(mods));
 assert.deepEqual(strikeVariant(TWIRLING_THROW)!.attackModifiers!(swash,{...enemy,x:2},dagger),[],'first increment: nothing to offset');
 const noPanache=previewBasicAction(initialCombatantSnapshot([{...swash,conditions:[]},far]),strikeVariantRequest('tt-0','hero',TWIRLING_THROW,'enemy','dagger'),geometry);
 assert.ok(noPanache.route==='resolver'&&!noPanache.result.allowed,'finisher needs panache');
 const tt=dispatchCombatAction(initialCombatantSnapshot([swash,far]),strikeVariantRequest('tt','hero',TWIRLING_THROW,'enemy','dagger'),0,geometry,new SeededRandom(42));
 assert.ok(tt.route.route==='resolver'&&tt.route.result.status==='completed',JSON.stringify(tt.route));
 const thrower=tt.snapshot.state.find(c=>c.id==='hero')!;
 assert.ok(thrower.finisherUsed&&!thrower.conditions.some(c=>c.name==='Panache'),'finisher spends panache');
 console.log('Twirling Throw: finisher thrown Strike out to the third range increment');
}

// Double Shot and Quick Reversal: two Strikes, two different enemies, one weapon.
{
 const {twoTargetStrikesRequest}=await import('../src/lib/rules/integration/basicCombatActions');
 const bow={id:'bow',name:'Shortbow',attackBonus:20,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',isRanged:true,rangeIncrementFt:60,reachFt:5,reload:0,traits:['Deadly d10'],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const archer={...hero,className:'Fighter',level:4,feats:[feat('Double Shot')],weapons:[bow]} as Combatant;
 const e1={...enemy,id:'e1',x:4,y:0},e2={...enemy,id:'e2',x:4,y:3};
 const same=previewBasicAction(initialCombatantSnapshot([archer,e1,e2]),{...twoTargetStrikesRequest('ds-0','double-shot','hero',['e1','e1'],'bow')},geometry);
 assert.ok(same.route==='resolver'&&!same.result.allowed,'two different targets');
 const ds=dispatchCombatAction(initialCombatantSnapshot([archer,e1,e2]),twoTargetStrikesRequest('ds','double-shot','hero',['e1','e2'],'bow'),0,geometry,new SeededRandom(42));
 assert.ok(ds.route.route==='resolver'&&ds.route.result.status==='completed',JSON.stringify(ds.route).slice(0,600));
 const shooter=ds.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(shooter.actionsRemaining,1);
 assert.equal(shooter.attacksThisTurn,2,'both count toward MAP');
 assert.ok(shooter.flourishUsed);
 const checks=ds.route.result.receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack');
 assert.equal(checks.length,2,'two attack rolls');
 assert.deepEqual(checks.map(e=>Number(e.data.total)-Number(e.data.natural)),[18,18],'-2 on each and no MAP between them');
 console.log('Double Shot: two targets, -2 each, MAP after both');

 const sword=hero.weapons[0];
 const fighter={...hero,className:'Fighter',level:4,x:2,y:2,feats:[feat('Quick Reversal')],attacksThisTurn:1} as Combatant;
 const f1={...enemy,id:'f1',x:1,y:2},f2={...enemy,id:'f2',x:3,y:2};
 const fresh=previewBasicAction(initialCombatantSnapshot([{...fighter,attacksThisTurn:0},f1,f2]),twoTargetStrikesRequest('qr-0','quick-reversal','hero',['f1','f2'],'sword'),geometry);
 assert.ok(fresh.route==='resolver'&&!fresh.result.allowed,'press: needs a prior attack');
 const unflanked=previewBasicAction(initialCombatantSnapshot([fighter,f1,{...f2,x:2,y:3}]),twoTargetStrikesRequest('qr-1','quick-reversal','hero',['f1','f2'],'sword'),geometry);
 assert.ok(unflanked.route==='resolver'&&!unflanked.result.allowed,'both targets must flank you');
 const qr=dispatchCombatAction(initialCombatantSnapshot([fighter,f1,f2]),twoTargetStrikesRequest('qr','quick-reversal','hero',['f1','f2'],'sword'),0,geometry,new SeededRandom(42));
 assert.ok(qr.route.route==='resolver'&&qr.route.result.status==='completed',JSON.stringify(qr.route).slice(0,600));
 const after=qr.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.attacksThisTurn,2,'only the first Strike counts toward MAP');
 const qrChecks=qr.route.result.receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack');
 assert.equal(qrChecks.length,2);
 const mods=qrChecks.map(e=>Number(e.data.total)-Number(e.data.natural));
 assert.equal(mods[0],mods[1],'same MAP on both Strikes');
 assert.equal(mods[0],16,'agile second-attack MAP (-4)');
 console.log('Quick Reversal: press, flanking enemies, second Strike at the same MAP');
}

// Sympathetic Strike: once per round, witch's armament, saves vs this witch's hexes.
{
 const {SYMPATHETIC_STRIKE,strikeVariantRequest}=await import('../src/lib/rules/integration/strikeVariants');
 const {originScopedCheckModifiers}=await import('../src/lib/rules/integration/combatConditionModifiers');
 const nails={...hero.weapons[0],id:'witch-armament-nails',name:'Nails',traits:['Agile','Unarmed']} as Combatant['weapons'][number];
 const witch={...hero,className:'Witch',level:4,feats:[feat('Sympathetic Strike')],weapons:[nails,hero.weapons[0]]} as Combatant;
 const sword=previewBasicAction(initialCombatantSnapshot([witch,enemy]),strikeVariantRequest('ss-0','hero',SYMPATHETIC_STRIKE,'enemy','sword'),geometry);
 assert.ok(sword.route==='resolver'&&!sword.result.allowed,"requires a witch's armament");
 const ss=dispatchCombatAction(initialCombatantSnapshot([witch,enemy]),strikeVariantRequest('ss','hero',SYMPATHETIC_STRIKE,'enemy','witch-armament-nails'),0,geometry,new SeededRandom(42));
 assert.ok(ss.route.route==='resolver'&&ss.route.result.status==='completed',JSON.stringify(ss.route).slice(0,500));
 const linked=ss.snapshot.state.find(c=>c.id==='enemy')!;
 const link=linked.conditions.find(c=>c.name==='Sympathetic Strike');
 assert.ok(link&&link.vsId==='hero'&&link.expiresAt==='start','link until the witch next starts a turn');
 const v=-(link!.value??1);
 assert.deepEqual(originScopedCheckModifiers(linked,'will','hero',['hex','mental']).map(m=>m.value),[v],'penalty vs this witch\'s hex');
 assert.deepEqual(originScopedCheckModifiers(linked,'reflex','hero',['hex']).map(m=>m.value),[v]);
 assert.deepEqual(originScopedCheckModifiers(linked,'will','other-witch',['hex']),[],'not vs another caster');
 assert.deepEqual(originScopedCheckModifiers(linked,'will','hero',['fire']),[],'not vs non-hex effects');
 {const saves={fortitude:5,reflex:5,will:5};assert.equal(resolveRolledEffectSave({...linked,saves},'will',10,20,['hex']).total,resolveRolledEffectSave({...enemy,saves},'will',10,20,['hex']).total,'origin-less saves unaffected');}
 {const {resolveSpellSave}=await import('../src/lib/rules/integration/spellChecks');
  const {resolveSpellEntry}=await import('../src/lib/pf2eCompendium');
  const eye=resolveSpellEntry('Evil Eye',0,'occult',4,true),saves={fortitude:5,reflex:5,will:5};
  const roll=(t:Combatant,casterId:string)=>resolveSpellSave({...witch,id:casterId},{...t,saves},eye,'will',10,20).total;
  assert.equal(roll(linked,'hero')-roll(enemy,'hero'),v,'Evil Eye (hex) save takes the link penalty');
  assert.equal(roll(linked,'other'),roll(enemy,'other'),'another caster\'s hex is unaffected');}
 const again=previewBasicAction(ss.snapshot,strikeVariantRequest('ss-2','hero',SYMPATHETIC_STRIKE,'enemy','witch-armament-nails'),geometry);
 assert.ok(again.route==='resolver'&&!again.result.allowed,'once per round');
 const next=settleTurnBoundary(ss.snapshot.state,'enemy',1,new Set(['enemy']),{sizeGeometry:{encounter,tileMap:new Map()}}).state.find(c=>c.id==='hero')!;
 assert.deepEqual(next.turnSourceUses,[],'record clears when the witch\'s turn starts');
 console.log('Sympathetic Strike: armament Strike, hex save penalty scoped to the witch, once per round');
}

// Stand Still and Disrupt Prey: reaction Strikes from the shared profile table; a critical hit disrupts.
{
 const {moveRequest,resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const fist={id:'fist',name:'Fist',attackBonus:10,damageDice:1,damageDie:6,damageBonus:0,damageType:'bludgeoning',isRanged:false,reachFt:5,reload:0,traits:['Agile','Unarmed'],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const monk={...hero,id:'monk',className:'Monk',level:4,weapons:[fist],feats:[feat('Stand Still')],saves:{fortitude:0,reflex:0,will:0}} as Combatant;
 const foe={...enemy,id:'foe',x:1,y:0,saves:{fortitude:0,reflex:0,will:0},ac:30} as Combatant;
 const g={...geometry,strike:{...geometry.strike,turnOwnerId:'foe',defensiveWindows:true,outcomeWindows:true}};
 const req=moveRequest('ss-move','foe','stride',4,0,['1,0','2,0','3,0','4,0']);
 const run=(m:Combatant,r:number)=>dispatchCombatAction(initialCombatantSnapshot([m,foe]),req,0,g,{next:()=>r}).snapshot;
 const accept=(m:Combatant,actionId:string,r:number)=>{
  const pending=run(m,r);
  const choice=pending.pending?.choices.find(c=>c.actionId===actionId);
  assert.ok(choice&&pending.pending,actionId+' offered: '+JSON.stringify(pending.pending?.choices.map(c=>c.actionId)));
  return resumeCombatAction(pending,{id:'accept',transactionId:req.id,windowId:pending.pending!.windowId,choiceId:choice!.id},pending.revision,g,{next:()=>r}).snapshot;
 };
 // Natural 20 against AC 30 with +10 is a critical hit (20+10=30 hits, crit by natural 20 step).
 const crit=accept(monk,'reaction:stand-still',.999);
 assert.equal(crit.state.find(c=>c.id==='foe')!.x,1,'a critical hit disrupts the move');
 assert.equal(crit.state.find(c=>c.id==='monk')!.reactionAvailable,false);
 const miss=accept(monk,'reaction:stand-still',.3);
 assert.equal(miss.state.find(c=>c.id==='foe')!.x,4,'a miss lets the move finish');
 assert.ok(!run({...monk,feats:[]},.5).pending,'no feat, no reaction');
 const ranger={...monk,className:'Ranger',feats:[feat('Disrupt Prey')]} as Combatant;
 assert.ok(!run(ranger,.5).pending,'only against hunted prey');
 const prey=accept({...ranger,huntedPreyId:'foe'},'reaction:disrupt-prey',.999);
 assert.equal(prey.state.find(c=>c.id==='foe')!.x,1,'Disrupt Prey critical hit disrupts');
 // Nature Prowler (level 6): prey is Off-Guard for a turn that begins hidden from it, and only that turn.
 const {settleTurnBoundary}=await import('../src/lib/rules/integration/turnBoundary');
 const {getEffectiveAC}=await import('../src/lib/rules/combat/armorClass');
 const stalker={...ranger,level:6,huntedPreyId:'foe',feats:[feat('Nature Prowler',6)],conditions:[{name:'Hidden'}]} as Combatant;
 const field={auraGeometry:{encounter:geometry.strike.encounter,lightSources:[],darknessZones:[]}} as unknown as Parameters<typeof settleTurnBoundary>[4];
 const pass=(state:Combatant[],owner:string)=>settleTurnBoundary(state,owner,1,new Set([owner]),field).state;
 const seen=(state:Combatant[])=>state.map(c=>c.id==='monk'?{...c,conditions:c.conditions.filter(k=>k.name!=='Hidden')}:c);
 const offGuard=(state:Combatant[])=>getEffectiveAC(state.find(c=>c.id==='foe')!,state.find(c=>c.id==='monk')!,state,new Map(),{ranged:true}).isOffGuard;
 const started=(c:Combatant)=>seen(pass([foe,c],'foe'));
 assert.ok(offGuard(started(stalker)),'still Off-Guard after the ranger is seen');
 assert.ok(!offGuard(started({...stalker,conditions:[]})),'the turn must begin hidden');
 assert.ok(!offGuard(started({...stalker,huntedPreyId:undefined})),'only hunted prey');
 assert.ok(!offGuard(started({...stalker,feats:[]})),'needs the feat');
 assert.ok(!offGuard(pass(started(stalker),'monk')),'until the turn ends');
 // Snap Shot (level 6): the same reaction with a bow, against a foe within 5 feet.
 const bow={...fist,id:'bow',name:'Shortbow',group:'bow',damageType:'piercing',isRanged:true,reachFt:undefined,rangeIncrementFt:60,traits:['Deadly d10']} as unknown as Combatant['weapons'][number];
 const archer={...ranger,level:6,huntedPreyId:'foe',weapons:[bow],feats:[feat('Disrupt Prey'),feat('Snap Shot',6)]} as Combatant;
 const shot=accept(archer,'reaction:disrupt-prey',.999);
 assert.equal(shot.state.find(c=>c.id==='foe')!.x,1,'a critical shot disrupts');
 assert.ok(shot.state.find(c=>c.id==='foe')!.currentHp<foe.currentHp,'and deals the damage of the bow');
 assert.equal(shot.state.find(c=>c.id==='monk')!.reactionAvailable,false);
 assert.ok(!run({...archer,feats:[feat('Disrupt Prey')]},.5).pending,'a bow needs Snap Shot');
 assert.ok(!run({...archer,level:5},.5).pending,'from level 6');
 assert.ok(!run({...archer,x:0,y:3},.5).pending,'only next to the foe, whatever the range of the bow');
 const both=run({...archer,weapons:[bow,fist]},.5);
 assert.equal(both.pending?.choices.filter(c=>c.actionId==='reaction:disrupt-prey').length,1,'a melee attack still comes first');
 console.log('Stand Still and Disrupt Prey: reaction Strike on movement, critical hit disrupts the move');
 // Not So Fast! uses the same native departure and normal reaction resource.
 const guardian={...monk,className:'Guardian',level:4,weapons:[{...fist,attackBonus:20}],feats:[feat('Not So Fast!'),feat('Hampering Stance')],stanceState:{active:{id:'feats:UKXaMhb9qlPYw1HD',effectIds:[]}}} as Combatant;
 const move=moveRequest('nsf-move','foe','stride',6,0,['1,0','2,0','3,0','4,0','5,0','6,0']);
 const resolve=(a:Combatant,roll:number)=>{
  const pending=dispatchCombatAction(initialCombatantSnapshot([a,foe]),move,0,g,{next:()=>roll}).snapshot;
  if(!pending.pending)return pending;
  const c=pending.pending.choices.find(c=>c.actionId==='feats:46mkvetP7cdi7LO0');
  assert.ok(c,'Not So Fast! offered');
  const done=resumeCombatAction(JSON.parse(JSON.stringify(pending)),{id:'accept-nsf',transactionId:move.id,windowId:pending.pending.windowId,choiceId:c.id},pending.revision,g,{next:()=>roll});
  return done.snapshot;
 };
 for(const [roll,x,penalty] of [[.999,1,0],[.55,4,10],[.3,5,5],[0,6,0]] as const){
  const settled=resolve(guardian,roll),mover=settled.state.find(c=>c.id==='foe')!;
  assert.equal(mover.x,x,'degree-sensitive movement limit');
  assert.equal(mover.actionsRemaining,2);
  assert.equal(settled.state.find(c=>c.id==='monk')!.reactionAvailable,false);
  assert.equal(mover.speedFt,25,'penalty does not persist past triggering movement');
  assert.equal(settled.receipts.at(-1)?.events.find(e=>e.data.movementSpeedPenaltyFt)?.data.movementSpeedPenaltyFt??0,penalty);
 }
 assert.equal(resolve({...guardian,stanceState:undefined},.55).state.find(c=>c.id==='foe')!.x,6);
 assert.equal(resolve({...guardian,reactionAvailable:false},.55).state.find(c=>c.id==='foe')!.x,6);
 assert.equal(resolve({...guardian,feats:[feat('Hampering Stance')]},.55).state.find(c=>c.id==='foe')!.x,6);
 console.log('Not So Fast!: scoped movement speed penalty by degree, stance gate, replay and reaction cost.');

}

// Deflect Projectile: +4 circumstance AC against a physical ranged attack, free hand, not off-guard.
{
 const {defensiveGeometry}=await import('./rules-atomic-strike.core-reactions-checkpoints.cases');
 const {strikeRequest,resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const bow={id:'bow',name:'Shortbow',attackBonus:5,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',isRanged:true,rangeIncrementFt:60,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const archer={...enemy,x:4,weapons:[bow]} as Combatant;
 const monk={...hero,className:'Monk',level:4,ac:15,freeHands:2,feats:[feat('Deflect Projectile')]} as Combatant;
 const offer=(m:Combatant,a:Combatant=archer,weapon='bow')=>dispatchCombatAction(initialCombatantSnapshot([a,m]),strikeRequest('dp','enemy','hero',weapon),0,defensiveGeometry,new SeededRandom(42)).snapshot;
 assert.ok(offer(monk).pending?.choices.some(c=>c.actionId==='reaction:deflect-projectile'),'offered vs a ranged physical attack');
 assert.ok(!offer({...monk,freeHands:0}).pending?.choices.some(c=>c.actionId==='reaction:deflect-projectile'),'needs a free hand');
 assert.ok(!offer(monk,{...archer,x:1,weapons:[{...hero.weapons[0]}]},'sword').pending?.choices.some(c=>c.actionId==='reaction:deflect-projectile'),'not vs melee');
 assert.ok(!offer({...monk,conditions:[{name:'Off-Guard'}]}).pending?.choices.some(c=>c.actionId==='reaction:deflect-projectile'),'not while off-guard');
 // Find a roll that hits AC 15 but misses AC 19.
 let checked=false;
 for(let seed=1;seed<300&&!checked;seed++){
  const pending=dispatchCombatAction(initialCombatantSnapshot([archer,monk]),strikeRequest('dp-'+seed,'enemy','hero','bow'),0,defensiveGeometry,new SeededRandom(seed)).snapshot;
  const choice=pending.pending?.choices.find(c=>c.actionId==='reaction:deflect-projectile');
  if(!choice||!pending.pending)continue;
  const resume=(accept:boolean)=>resumeCombatAction(JSON.parse(JSON.stringify(pending)),{id:'r',transactionId:'dp-'+seed,windowId:pending.pending!.windowId,choiceId:accept?choice.id:null},pending.revision,defensiveGeometry,new SeededRandom(seed)).snapshot.state.find(c=>c.id==='hero')!;
  const declined=resume(false);
  if(declined.currentHp===20)continue;
  const deflected=resume(true);
  const total=deflected.currentHp===20;
  if(!total)continue;
  assert.equal(deflected.reactionAvailable,false,'reaction spent');
  checked=true;
 }
 assert.ok(checked,'found a hit that +4 AC turns into a miss');
 console.log('Deflect Projectile: +4 AC vs physical ranged attacks, free hand, not off-guard');
}

// Scars of Steel: once per day, raging, resistance (Con + half level) to a critical physical hit.
{
 const {defensiveGeometry}=await import('./rules-atomic-strike.core-reactions-checkpoints.cases');
 const {strikeRequest,resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const brute={...enemy,weapons:[{...hero.weapons[0],attackBonus:30}]} as Combatant;
 const barb={...hero,className:'Barbarian',level:4,ac:10,conMod:3,currentHp:60,maxHp:60,conditions:[{name:'Raging'}],feats:[feat('Scars of Steel')]} as Combatant;
 let seed=1;
 for(;seed<100;seed++){const r=dispatchCombatAction(initialCombatantSnapshot([brute,{...barb,feats:[]}]),strikeRequest('sos','enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(seed)).snapshot;
  if(r.receipts.at(-1)?.events.some(e=>e.type==='check.after'&&e.data.degree==='criticalSuccess'))break;}
 const run=(b:Combatant,accept:boolean)=>{
  const pending=dispatchCombatAction(initialCombatantSnapshot([brute,b]),strikeRequest('sos','enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(seed)).snapshot;
  const choice=pending.pending?.choices.find(c=>c.actionId==='reaction:scars-of-steel');
  if(!choice||!pending.pending)return undefined;
  return resumeCombatAction(JSON.parse(JSON.stringify(pending)),{id:'r',transactionId:'sos',windowId:pending.pending.windowId,choiceId:accept?choice.id:null},pending.revision,defensiveGeometry,new SeededRandom(seed)).snapshot.state.find(c=>c.id==='hero')!;
 };
 const taken=run(barb,false),resisted=run(barb,true);
 assert.ok(taken&&resisted,'offered on a critical hit');
 assert.equal(resisted!.currentHp-taken!.currentHp,5,'resistance = Con 3 + half level 2');
 assert.equal(resisted!.reactionAvailable,false);
 assert.ok(resisted!.daily?.classFeatureDailyUses?.includes('feats:j8ycCi7ghTtpRjEW'),'once per day');
 assert.equal(run({...barb,daily:resisted!.daily},true),undefined,'not again today');
 assert.equal(run({...barb,conditions:[]},true),undefined,'requires rage');
 console.log('Scars of Steel: once per day resistance against a critical physical hit while raging');
}

// Reactive Pursuit: an adjacent foe moves away; Stride to end adjacent, ignoring that foe's reactions.
{
 const {moveRequest,resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const {buildTileMap}=await import('../src/lib/combatEngine');
 const base={...hero,level:4,saves:{fortitude:0,reflex:0,will:0},weapons:[]} as Combatant;
 const rogue={...base,id:'rogue',className:'Rogue',feats:[feat('Reactive Pursuit')]} as Combatant;
 const foe={...base,id:'foe',side:'enemy',x:1,y:0,feats:[{...feat('Reactive Strike',1)}],weapons:[hero.weapons[0]]} as Combatant;
 const g={encounter:{gridWidth:10,gridHeight:10} as CombatEncounterData,tileMap:buildTileMap([]),strike:{...geometry.strike,encounter:{gridWidth:10,gridHeight:10} as CombatEncounterData,tileMap:buildTileMap([]),turnOwnerId:'foe',defensiveWindows:true,outcomeWindows:true}};
 const req=moveRequest('rp','foe','stride',4,0,['1,0','2,0','3,0','4,0']);
 const pending=dispatchCombatAction(initialCombatantSnapshot([rogue,foe]),req,0,g,{next:()=>.5}).snapshot;
 const choices=pending.pending?.choices.filter(c=>c.actionId==='reaction:reactive-pursuit')??[];
 assert.ok(choices.length>0&&pending.pending,'offered when an adjacent foe moves away');
 assert.ok(choices.every(c=>{const [, ,x,y]=JSON.parse(c.id);return Math.max(Math.abs(x-4),Math.abs(y))===1;}),'every destination is adjacent to the foe');
 const pick=choices.find(c=>{const [, ,x,y]=JSON.parse(c.id);return x===3&&y===0;})!;
 const done=resumeCombatAction(pending,{id:'rp-accept',transactionId:req.id,windowId:pending.pending!.windowId,choiceId:pick.id},pending.revision,g,{next:()=>.5}).snapshot;
 const after=done.state.find(c=>c.id==='rogue')!;
 assert.deepEqual([after.x,after.y,after.reactionAvailable],[3,0,false]);
 assert.ok(!dispatchCombatAction(initialCombatantSnapshot([{...rogue,x:0,y:2},foe]),req,0,g,{next:()=>.5}).snapshot.pending,'not when the foe was not adjacent');
 console.log("Reactive Pursuit: Stride to stay adjacent, ignoring the foe's reactions");
}

// Guardian's Deflection (Swashbuckler): +2 AC for an ally in reach when it changes the outcome; panache.
{
 const {defensiveGeometry}=await import('./rules-atomic-strike.core-reactions-checkpoints.cases');
 const {strikeRequest,resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const outcome={...defensiveGeometry,strike:{...defensiveGeometry.strike,outcomeWindows:true}};
 const ally={...hero,ac:15} as Combatant;
 const swash={...hero,id:'swash',className:'Swashbuckler',level:4,x:0,y:1,heldWeaponHands:{sword:1},freeHands:1,feats:[feat("Guardian's Deflection (Swashbuckler)")]} as Combatant;
 const attacker={...enemy,weapons:[{...hero.weapons[0],attackBonus:5}]} as Combatant;
 let found=false;
 for(let seed=1;seed<400&&!found;seed++){
  const pending=dispatchCombatAction(initialCombatantSnapshot([attacker,ally,swash]),strikeRequest('gd-'+seed,'enemy','hero','sword'),0,outcome,new SeededRandom(seed)).snapshot;
  const choice=pending.pending?.choices.find(c=>c.actionId==='reaction:guardians-deflection');
  if(!choice||!pending.pending)continue;
  const done=resumeCombatAction(JSON.parse(JSON.stringify(pending)),{id:'r',transactionId:'gd-'+seed,windowId:pending.pending.windowId,choiceId:choice.id},pending.revision,outcome,new SeededRandom(seed)).snapshot;
  const target=done.state.find(c=>c.id==='hero')!,me=done.state.find(c=>c.id==='swash')!;
  assert.equal(me.reactionAvailable,false);
  assert.ok(me.conditions.some(c=>c.name==='Panache'),'panache until the end of the next turn');
  const declined=resumeCombatAction(JSON.parse(JSON.stringify(pending)),{id:'r',transactionId:'gd-'+seed,windowId:pending.pending.windowId,choiceId:null},pending.revision,outcome,new SeededRandom(seed)).snapshot.state.find(c=>c.id==='hero')!;
  assert.ok(target.currentHp>=declined.currentHp,'the deflection lowers the outcome');
  found=true;
 }
 assert.ok(found,"Guardian's Deflection offered on a deflectable hit");
 const far=dispatchCombatAction(initialCombatantSnapshot([attacker,ally,{...swash,x:3,y:3}]),strikeRequest('gd-far','enemy','hero','sword'),0,outcome,new SeededRandom(3)).snapshot;
 assert.ok(!far.pending?.choices.some(c=>c.actionId==='reaction:guardians-deflection'),'ally must be within reach');
 console.log("Guardian's Deflection: +2 AC for an adjacent ally when it changes the outcome, panache");
}

// Bespell Strikes: free, once per turn, after a non-cantrip cast; +1d6 of the spell's type until turn end.
{
 const {bespellStrikesRequest}=await import('../src/lib/rules/integration/bespellStrikes');
 const {strikeRequest}=await import('../src/lib/rules/integration/basicCombatActions');
 const wizard={...hero,className:'Wizard',level:4,feats:[feat('Bespell Strikes')],mostRecentAction:{kind:'spell-cast',spellRank:2,casterIndex:0,cantrip:false,grantedSelfBloodMagic:false,damageTypes:['fire']}} as Combatant;
 const cantrip=previewBasicAction(initialCombatantSnapshot([{...wizard,mostRecentAction:{...wizard.mostRecentAction!,cantrip:true}},enemy]),bespellStrikesRequest('b0','hero','sword','fire'),geometry);
 assert.ok(cantrip.route==='resolver'&&!cantrip.result.allowed,'not after a cantrip');
 const wrongType=previewBasicAction(initialCombatantSnapshot([wizard,enemy]),bespellStrikesRequest('b1','hero','sword','cold'),geometry);
 assert.ok(wrongType.route==='resolver'&&!wrongType.result.allowed,"only the spell's damage type");
 const done=dispatchCombatAction(initialCombatantSnapshot([wizard,enemy]),bespellStrikesRequest('b','hero','sword','fire'),0,geometry,new SeededRandom(1));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route).slice(0,400));
 const w=done.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(w.actionsRemaining,3,'free action');
 assert.ok(w.conditions.some(c=>c.name==='Bespelled Strikes'&&c.weaponId==='sword'&&c.damageType==='fire'));
 const again=previewBasicAction(done.snapshot,bespellStrikesRequest('b2','hero','sword','fire'),geometry);
 assert.ok(again.route==='resolver'&&!again.result.allowed,'once per turn');
 const struck=dispatchCombatAction(done.snapshot,strikeRequest('bs','hero','enemy','sword'),done.snapshot.revision,geometry,new SeededRandom(42));
 assert.ok(struck.route.route==='resolver'&&struck.route.result.status==='completed');
 const dmg=struck.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.damage');
 assert.ok(JSON.stringify(dmg?.data.packets).includes('"fire"'),'the Strike deals extra fire damage: '+JSON.stringify(dmg?.data.packets));
 {const {spellHero,spellSelection,directSpell,saveEnemy}=await import('./rules-atomic-strike.spell-transactions.cases');
  const {planSpellCastDebit}=await import('../src/lib/rules/integration/spellCastDebit');
  const cast=planSpellCastDebit([spellHero,saveEnemy],spellSelection,directSpell);
  assert.ok(cast.ok);
  if(cast.ok){const r=cast.state[0].mostRecentAction;assert.ok(r?.kind==='spell-cast'&&r.spellRank===1&&!r.cantrip,'a native cast is the most recent action: '+JSON.stringify(r));}}
 console.log('Bespell Strikes: free after a non-cantrip cast, extra damage of the spell\'s type, once per turn');
}

// Parting Shot: Step, then a ranged Strike; the target is off-guard against it.
{
 const {partingShotRequest}=await import('../src/lib/rules/integration/partingShot');
 const bow={id:'bow',name:'Shortbow',attackBonus:20,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',isRanged:true,rangeIncrementFt:60,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const sword=hero.weapons[0];
 const archer={...hero,className:'Fighter',level:4,x:2,y:2,feats:[feat('Parting Shot')],weapons:[bow,sword]} as Combatant;
 const foe={...enemy,id:'e1',x:3,y:2};
 const melee=previewBasicAction(initialCombatantSnapshot([archer,foe]),partingShotRequest('ps-0',{actorId:'hero',targetId:'e1',weaponId:sword.id,x:1,y:2}),geometry);
 assert.ok(melee.route==='resolver'&&!melee.result.allowed,'ranged weapon required');
 const far=previewBasicAction(initialCombatantSnapshot([archer,foe]),partingShotRequest('ps-1',{actorId:'hero',targetId:'e1',weaponId:'bow',x:0,y:2}),geometry);
 assert.ok(far.route==='resolver'&&!far.result.allowed,'Step is 5 feet');
 const none=previewBasicAction(initialCombatantSnapshot([{...archer,feats:[]},foe]),partingShotRequest('ps-2',{actorId:'hero',targetId:'e1',weaponId:'bow',x:1,y:2}),geometry);
 assert.ok(none.route==='resolver'&&!none.result.allowed,'feat required');
 const ps=dispatchCombatAction(initialCombatantSnapshot([archer,foe]),partingShotRequest('ps',{actorId:'hero',targetId:'e1',weaponId:'bow',x:1,y:2}),0,geometry,new SeededRandom(42));
 assert.ok(ps.route.route==='resolver'&&ps.route.result.status==='completed',JSON.stringify(ps.route).slice(0,800));
 const shooter=ps.snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([shooter.x,shooter.y,shooter.actionsRemaining,shooter.attacksThisTurn],[1,2,1,1]);
 const check=ps.route.result.receipt.events.find(e=>e.type==='check.after'&&e.data.kind==='attack');
 assert.ok(check,'ranged Strike rolled');
 assert.equal(check!.data.dc,13,'AC 15 off-guard -2');
 console.log('Parting Shot: Step then ranged Strike, target off-guard');
}

// Swipe: one melee attack roll compared to two adjacent enemies in reach; counts as two attacks.
{
 const {twoTargetStrikesRequest}=await import('../src/lib/rules/integration/basicCombatActions');
 const sword=hero.weapons[0];
 const fighter={...hero,className:'Fighter',level:4,x:2,y:2,feats:[feat('Swipe')],weapons:[sword]} as Combatant;
 const e1={...enemy,id:'e1',x:3,y:2},e2={...enemy,id:'e2',x:3,y:3},far={...enemy,id:'e3',x:3,y:4};
 const apart=previewBasicAction(initialCombatantSnapshot([fighter,e1,{...e2,x:1,y:2}]),twoTargetStrikesRequest('sw-0','swipe','hero',['e1','e2'],sword.id),geometry);
 assert.ok(apart.route==='resolver'&&!apart.result.allowed,'targets must be adjacent to each other');
 const reach=previewBasicAction(initialCombatantSnapshot([fighter,e1,far]),twoTargetStrikesRequest('sw-1','swipe','hero',['e1','e3'],sword.id),geometry);
 assert.ok(reach.route==='resolver'&&!reach.result.allowed,'both in reach');
 const sw=dispatchCombatAction(initialCombatantSnapshot([fighter,e1,e2]),twoTargetStrikesRequest('sw','swipe','hero',['e1','e2'],sword.id),0,geometry,new SeededRandom(42));
 assert.ok(sw.route.route==='resolver'&&sw.route.result.status==='completed',JSON.stringify(sw.route).slice(0,600));
 const me=sw.snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([me.actionsRemaining,me.attacksThisTurn,me.flourishUsed],[1,2,true],'two actions, two attacks for MAP, flourish');
 const checks=sw.route.result.receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack');
 assert.equal(checks.length,2);
 assert.equal(checks[0].data.natural,checks[1].data.natural,'one shared attack roll');
 assert.equal(checks[0].data.total,checks[1].data.total,'same result against both ACs');
 console.log('Swipe: one attack roll against two adjacent foes, two MAP steps');
}

// Spiritual Guides: spirit-instinct barbarian rerolls a failed (not critically failed) skill check once per day, as a reaction.
{
 const {resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
 const {demoralizeRequest}=await import('../src/lib/rules/integration/ordinaryTacticalActions');
 const {ancestryLuckOptions}=await import('../src/lib/ancestryReactions');
 const skills={...hero.skills,intimidation:0} as Combatant['skills'];
 const barb={...hero,className:'Barbarian',level:4,playerSubclass:'Spirit Instinct',skills,skillRanks:{intimidation:2},languages:['Common'],heroPoints:0,feats:[feat('Spiritual Guides')]} as Combatant;
 const foe={...enemy,id:'e1',x:1,y:0,perception:2,saves:{fortitude:2,reflex:2,will:8},languages:['Common']} as Combatant;
 const ctx={kind:'skill' as const,skill:'intimidation' as const};
 assert.deepEqual(ancestryLuckOptions(barb,ctx,'failure'),['Spiritual Guides']);
 assert.deepEqual(ancestryLuckOptions(barb,ctx,'criticalFailure'),[],'not on a critical failure');
 assert.deepEqual(ancestryLuckOptions({...barb,playerSubclass:'Fury Instinct'},ctx,'failure'),[],'spirit instinct only');
 assert.deepEqual(ancestryLuckOptions({...barb,reactionAvailable:false},ctx,'failure'),[],'needs a reaction');
 assert.deepEqual(ancestryLuckOptions({...barb,conditions:[{name:'Raging'}]},ctx,'failure'),[],'not while raging');
 const g={...geometry,strike:{...geometry.strike,outcomeWindows:true}};
 let found=false;
 for(let seed=1;seed<400&&!found;seed++){
  const out=dispatchCombatAction(initialCombatantSnapshot([barb,foe]),demoralizeRequest('sg-'+seed,'hero','e1'),0,g,new SeededRandom(seed));
  const choice=out.snapshot.pending?.choices.find(c=>c.actionId==='fortune:ancestry-skill:Spiritual Guides');
  if(!choice)continue;
  found=true;
  const done=resumeCombatAction(JSON.parse(JSON.stringify(out.snapshot)),{id:'sg-r',transactionId:'sg-'+seed,windowId:out.snapshot.pending!.windowId,choiceId:choice.id},out.snapshot.revision,g,new SeededRandom(seed+1));
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify((done.route as {result?:{issues?:unknown;receipt?:unknown}}).result?.issues??done.route).slice(0,800));
  const after=done.snapshot.state.find(c=>c.id==='hero')!;
  assert.equal(after.reactionAvailable,false,'reaction spent');
  assert.ok(after.daily?.classFeatureDailyUses?.includes('feats:cEu8BUS41dlPyPGW'),'once per day');
  assert.deepEqual(ancestryLuckOptions(after,ctx,'failure'),[]);
 }
 assert.ok(found,'a failed Demoralize offers Spiritual Guides');
 console.log('Spiritual Guides: reaction reroll of a failed skill check, once per day');
}

// Rage trait permission must survive real resolver validation and payment.
{
 const {demoralizeRequest}=await import('../src/lib/rules/integration/ordinaryTacticalActions');
 const barb:Combatant={...hero,className:'Barbarian',level:1,feats:[{...feat('Raging Intimidation'),level:1,publishedFeatSourceId:'feats:XseJI9XhKNtZN8pv'}],conditions:[{name:'Raging'}],skills:{intimidation:12},skillRanks:{intimidation:2},languages:['Common'],heroPoints:0};
 const foe:Combatant={...enemy,x:1,y:0,saves:{fortitude:5,reflex:5,will:5},languages:['Common']};
 const request=demoralizeRequest('raging-native','hero',foe.id);
 const done=dispatchCombatAction(initialCombatantSnapshot([barb,foe]),request,0,geometry,{next:()=>.95}).snapshot;
 assert.equal(done.receipts.at(-1)?.status,'completed',JSON.stringify(done.receipts.at(-1)));
 assert.equal(done.state[0].actionsRemaining,2);
 assert.ok(done.state[1].conditions.some(c=>c.name==='Frightened'));
 const blocked=dispatchCombatAction(initialCombatantSnapshot([{...barb,feats:[]},foe]),request,0,geometry,{next:()=>{throw Error('Rejected action rolled');}}).snapshot;
 assert.equal(blocked.state[0].actionsRemaining,3);
}

// Impaling Finisher: one attack and one damage roll against an adjacent foe and the foe directly behind it.
{
 const {twoTargetStrikesRequest}=await import('../src/lib/rules/integration/basicCombatActions');
 const rapier={...hero.weapons[0],name:'Rapier',damageType:'piercing',traits:['finesse']};
 const duelist={...hero,className:'Swashbuckler',level:4,x:2,y:2,feats:[feat('Impaling Finisher')],weapons:[rapier],conditions:[{name:'Panache'}]} as Combatant;
 const e1={...enemy,id:'e1',x:3,y:2},e2={...enemy,id:'e2',x:4,y:2},aside={...enemy,id:'e2',x:4,y:3};
 const ask=(state:Combatant[],weaponId=rapier.id)=>previewBasicAction(initialCombatantSnapshot(state),twoTargetStrikesRequest('if-0','impaling-finisher','hero',['e1','e2'],weaponId),geometry);
 for(const [why,state] of [['in a straight line',[duelist,e1,aside]],['panache',[{...duelist,conditions:[]},e1,e2]],['a piercing weapon',[{...duelist,weapons:[{...rapier,damageType:'slashing'}]},e1,e2]],['the feat',[{...duelist,feats:[]},e1,e2]]] as [string,Combatant[]][]){
  const no=ask(state);assert.ok(no.route==='resolver'&&!no.result.allowed,'needs '+why);
 }
 const done=dispatchCombatAction(initialCombatantSnapshot([duelist,e1,e2]),twoTargetStrikesRequest('if','impaling-finisher','hero',['e1','e2'],rapier.id),0,geometry,new SeededRandom(42));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route).slice(0,600));
 const state=done.snapshot.state,me=state.find(c=>c.id==='hero')!,lost=['e1','e2'].map(id=>enemy.currentHp-state.find(c=>c.id===id)!.currentHp);
 assert.deepEqual([me.actionsRemaining,me.attacksThisTurn,me.finisherUsed,me.conditions.some(c=>c.name==='Panache')],[2,2,true,false],'one action, two attacks, panache spent');
 const checks=done.route.result.receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack');
 assert.equal(checks.length,2);assert.equal(checks[0].data.natural,checks[1].data.natural);
 assert.ok(lost[0]>0&&lost[0]===lost[1],'one damage roll for both: '+lost);
 const mortal=dispatchCombatAction(initialCombatantSnapshot([{...duelist,feats:[feat('Impaling Finisher'),{...feat('Finishing Follow-Through'),level:2}]},e1,{...e2,currentHp:1}] as Combatant[]),twoTargetStrikesRequest('if2','impaling-finisher','hero',['e1','e2'],rapier.id),0,geometry,new SeededRandom(42));
 assert.ok(mortal.snapshot.state.find(c=>c.id==='hero')!.conditions.some(c=>c.name==='Panache'),'Finishing Follow-Through gives panache back');
 console.log('Impaling Finisher: one attack and one damage roll against two foes in a line');
}

// Oversized Throw: a raging barbarian with a free hand hurls a piece of the surroundings.
{
 const {OVERSIZED_THROW,classFeatAttacks}=await import('../src/lib/rules/integration/classFeatAttacks');
 const {strikeVariantRequest}=await import('../src/lib/rules/integration/strikeVariants');
 const sheet=(level:number)=>({className:'Barbarian',level,subclass:'Fury Instinct',feats:[feat('Oversized Throw')],attributes:{str:4,dex:1,con:2,int:0,wis:1,cha:0}}) as unknown as CharacterSheet;
 assert.deepEqual([4,7,15].map(l=>classFeatAttacks(sheet(l)).map(w=>[w.damageDice,w.damageDie])),[[[1,10]],[[2,10]],[[3,10]]],'grows with weapon specialization');
 assert.deepEqual(classFeatAttacks({...sheet(4),feats:[]}),[]);
 const boulder=classFeatAttacks(sheet(4))[0];
 const barb={...hero,className:'Barbarian',level:4,x:0,y:2,feats:[feat('Oversized Throw')],weapons:[hero.weapons[0],boulder],freeHands:1,conditions:[{name:'Raging'}]} as Combatant;
 const foe={...enemy,id:'e1',x:4,y:2} as Combatant;
 const allowed=(a:Combatant,actionId:string,weaponId=boulder.id)=>{const p=previewBasicAction(initialCombatantSnapshot([a,foe]),strikeVariantRequest('ot0','hero',actionId,'e1',weaponId),geometry);return p.route==='resolver'&&p.result.allowed;};
 assert.ok(allowed(barb,OVERSIZED_THROW));
 assert.ok(!allowed({...barb,conditions:[]},OVERSIZED_THROW),'needs rage');
 assert.ok(!allowed({...barb,freeHands:0,heldWeaponHands:{[hero.weapons[0].id]:2}} as Combatant,OVERSIZED_THROW),'needs a free hand');
 assert.ok(!allowed(barb,'basic:strike'),'only this action throws it');
 const done=dispatchCombatAction(initialCombatantSnapshot([barb,foe]),strikeVariantRequest('ot','hero',OVERSIZED_THROW,'e1',boulder.id),0,geometry,{next:()=>.8});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route).slice(0,600));
 const me=done.snapshot.state.find(c=>c.id==='hero')!,hit=done.snapshot.state.find(c=>c.id==='e1')!;
 assert.deepEqual([me.actionsRemaining,me.attacksThisTurn],[1,1]);
 assert.ok(hit.currentHp<foe.currentHp,'the boulder lands');
 console.log('Oversized Throw: raging, free hand, 1d10 growing with weapon specialization');
}

// A ranger built with the choices a player named: Dromaar minotaur with Orc Ferocity, Twin Takedown (a
// pair of shortswords), Initiate Warden (Slime Spit), Disrupt Prey, Untrained Improvisation, and Wrestler with Combat Grab.
{
 const {createRecommendedDraft,buildCharacterSheetFromDraft}=await import('../src/lib/pf2eBuilderData');
 const {initializeCombatants}=await import('../src/lib/combatEngine');
 const {buildCastOptions}=await import('../src/lib/spellcasting');
 const {compiledEffectSpellRequest,executeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {l4ClassFeatRequest}=await import('../src/lib/rules/integration/l4ClassFeatActions');
 const {strikeVariantRequest}=await import('../src/lib/rules/integration/strikeVariants');
 const {moveRequest,pairedActivityRequest,resumeCombatAction,strikeRequest}=await import('../src/lib/rules/integration/basicCombatActions');
 const {resolveCombatSkillCheck,resolveAthleticsDefenseDC}=await import('../src/lib/rules/combat/statistics');
 const field={id:'ranger-field',title:'',subtitle:'',description:'',severity:'Low' as const,xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:2,y:2}],ambientLight:'bright' as const,enemies:[]};
 const sheetWith=(o:object)=>buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),name:'Tor',ancestryName:'Minotaur',heritageName:'Dromaar',ancestryFreeBoosts:['dex'],subclassName:'Flurry Edge',keyAbility:'str',
  backgroundFixedBoost:'str',backgroundFreeBoost:'con',freeBoostsLvl1:['str','dex','con','wis'],trainedSkills:['athletics','survival','nature','stealth','intimidation'],primaryWeaponId:'shortsword',secondaryWeaponId:'shortsword',
  selectedFeats:['Orc Ferocity','Untrained Improvisation','Twin Takedown','Initiate Warden','Disrupt Prey'],rangerWardenSpells:['Slime Spit'],freeArchetypeFeats:['Wrestler Dedication','Combat Grab'],...o});
 const sheet=sheetWith({}),named=sheet.feats.map(f=>f.name);
 for(const name of ['Orc Ferocity','Untrained Improvisation','Twin Takedown','Initiate Warden','Disrupt Prey','Wrestler Dedication','Titan Wrestler','Combat Grab'])assert.ok(named.includes(name),name);
 assert.equal(sheetWith({freeArchetypeFeats:['Combat Grab']}).feats.some(f=>f.name==='Combat Grab'),false,'only through the wrestler archetype');
 assert.equal(sheet.vision,'darkvision');assert.equal(sheet.skills.athletics?.profRank,4);
 const swords=sheet.weapons.filter(w=>w.name==='Shortsword');
 assert.equal(new Set(swords.map(w=>w.id)).size,2,'two of the same weapon');
 const start=initializeCombatants([sheet],field,[]).find(c=>c.side==='pc')!;
 const tor={...start,x:2,y:2,actionsRemaining:3,reactionAvailable:true,heroPoints:0,conditions:[]} as Combatant;
 const foe={...enemy,id:'prey',name:'Prey',x:3,y:2,level:4,ac:15,currentHp:200,maxHp:200,saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false,immunities:[],resistances:[],weaknesses:[],conditions:[],weapons:[{...enemy.weapons[0],attackBonus:40,damageBonus:0,damageDice:1,damageDie:6}]} as Combatant;
 const geo=(turnOwnerId:string)=>({encounter:field,tileMap:new Map(),strike:{encounter:field,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:1000,defensiveWindows:true,outcomeWindows:true}});
 const play=(state:Combatant[],request:ReturnType<typeof strikeRequest>,roll:number,want?:string)=>{
  const g=geo(request.actorId);let s=dispatchCombatAction(initialCombatantSnapshot(state),request,0,g,{next:()=>roll}).snapshot,offered=false;
  for(let n=0;s.pending&&n<8;n++){const c=s.pending.choices.find(c=>c.actionId===want);offered||=!!c;s=resumeCombatAction(s,{id:'d'+n,transactionId:request.id,windowId:s.pending.windowId,choiceId:c?.id??null},s.revision,g,{next:()=>roll}).snapshot;}
  assert.equal(s.receipts.at(-1)?.status==='completed'||s.receipts.at(-1)?.status==='disrupted',true,request.actionId);
  return {tor:s.state.find(c=>c.id===tor.id)!,prey:s.state.find(c=>c.id===foe.id)!,offered};
 };
 // Twin Takedown: one action, one Strike with each sword, against hunted prey only.
 const twin=pairedActivityRequest('twin','twin-takedown',tor.id,foe.id,swords.map(w=>w.id)),hunting={...tor,huntedPreyId:foe.id};
 const twice=play([hunting,foe],twin,.6),once=play([hunting,foe],strikeRequest('one',tor.id,foe.id,swords[0].id),.6);
 assert.ok(200-twice.prey.currentHp>200-once.prey.currentHp);assert.deepEqual([twice.tor.actionsRemaining,twice.tor.attacksThisTurn],[2,2]);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([tor,foe]),twin,0,geo(tor.id),{next:()=>.6}).snapshot.receipts.length,0);
 // Every pair the builder offers plays in the engine at level 5, when critical hits on prey bring specializations.
 {const {WEAPON_CATALOG}=await import('../src/data/characterBuilder/equipment'),{heldMeleePair}=await import('../src/lib/rules/integration/pairedHandOwnership'),{pairedActivityIssues}=await import('../src/lib/rules/integration/pairedActivities');let pairs=0;
 for(const w of WEAPON_CATALOG){
  const made=buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',5),name:'Pair',primaryWeaponId:w.id,secondaryWeaponId:w.id,selectedFeats:['Twin Takedown']}),me=initializeCombatants([made],field,[]).find(c=>c.side==='pc')!,pair=heldMeleePair(me);
  if(pair.length<2)continue;
  pairs++;assert.deepEqual(pairedActivityIssues([{...me,x:2,y:2,actionsRemaining:3,huntedPreyId:foe.id,conditions:[]},foe],'twin-takedown',me.id,foe.id,pair.slice(0,2).map(x=>x.id),geo(me.id).strike),[],w.name);
 }
 assert.ok(pairs>=50);}
 // Combat Grab: a press with one hand free holds the target.
 const oneHand={...tor,attacksThisTurn:1,heldWeaponHands:{[swords[0].id]:1}} as Combatant;
 assert.ok(play([oneHand,foe],strikeVariantRequest('grab',tor.id,'feats:dF1HR6TqyMz03o6F',foe.id,swords[0].id),.9).prey.conditions.some(c=>c.name==='Grabbed'));
 // Slime Spit: 4d6 at rank 2, from the ranger's own focus pool.
 const spit=buildCastOptions(tor).find(o=>o.spell.name==='Slime Spit')!;assert.equal(spit.spell.manualOnly,false);
 const cast=executeCompiledEffectSpell(initialCombatantSnapshot([tor,foe]),compiledEffectSpellRequest('spit',{actorId:tor.id,optionKey:spit.key,rank:spit.defaultRank??spit.spell.rank,actionCost:2},foe.id),0,geo(tor.id).strike,{next:()=>0});
 assert.equal(cast.status,'completed',JSON.stringify(cast));if(cast.status!=='completed')throw Error('Missing Slime Spit');
 const slimed=cast.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(slimed.currentHp,192,'a critical failure doubles 4');assert.deepEqual(slimed.conditions.map(c=>c.name).sort(),['Blinded','Dazzled']);assert.equal(cast.snapshot.state.find(c=>c.id===tor.id)!.focusPointsCurrent,0);
 // Disrupt Prey: a critical hit stops the prey's Stride.
 const step=moveRequest('away',foe.id,'stride',6,2,['3,2','4,2','5,2','6,2']);
 const stopped=play([hunting,foe],step,.999,'reaction:disrupt-prey');
 assert.ok(stopped.offered);assert.equal(stopped.prey.x,3);assert.equal(play([tor,foe],step,.999,'reaction:disrupt-prey').offered,false,'only the hunted prey');
 // Orc Ferocity: a killing blow leaves the ranger at 1 Hit Point, once a day.
 const blow=strikeRequest('blow',foe.id,tor.id,foe.weapons[0].id),weak={...tor,currentHp:1};
 const standing=play([weak,foe],blow,.5,'reaction:orc-ferocity');
 assert.ok(standing.offered);assert.equal(standing.tor.currentHp,1);assert.equal(standing.tor.conditions.find(c=>c.name==='Wounded')?.value,1);
 assert.equal(play([{...standing.tor,reactionAvailable:true},foe],blow,.5,'reaction:orc-ferocity').offered,false);
 // Haft Striker Stance: a halberd and its haft are two weapons for Twin Takedown.
 {
  const poled=sheetWith({primaryWeaponId:'halberd',secondaryWeaponId:undefined,selectedFeats:['Orc Ferocity','Untrained Improvisation','Twin Takedown','Haft Striker Stance','Disrupt Prey']});
  assert.ok(poled.feats.some(f=>f.name==='Haft Striker Stance'));assert.equal(poled.weapons.some(w=>w.haftOf),false,'the sheet keeps its own weapons');
  const guard={...initializeCombatants([poled],field,[]).find(c=>c.side==='pc')!,id:tor.id,x:2,y:2,actionsRemaining:3,reactionAvailable:true,heroPoints:0,conditions:[],huntedPreyId:foe.id} as Combatant;
  const halberd=guard.weapons.find(w=>w.name==='Halberd')!,haft=guard.weapons.find(w=>w.haftOf===halberd.id)!;
  assert.deepEqual([haft.damageDie,haft.damageDice,haft.group,haft.traits,guard.heldWeaponHands![halberd.id]],[4,halberd.damageDice,'club',['Agile','Finesse'],2]);
  const both=pairedActivityRequest('poles','twin-takedown',guard.id,foe.id,[halberd.id,haft.id]),refused=(c:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([c,foe]),both,0,geo(guard.id),{next:()=>.6}).snapshot.receipts.length;
  assert.equal(refused(guard),0,'not before the stance');
  const stanced=dispatchCombatAction(initialCombatantSnapshot([guard,foe]),l4ClassFeatRequest('haft',guard.id,'feats:pKNnFOuHBkJEvmS1',[]),0,geo(guard.id),{next:()=>.5}).snapshot.state.find(c=>c.id===guard.id)! as Combatant;
  assert.equal(stanced.actionsRemaining,2);
  const swung=play([stanced,foe],both,.6),single=play([stanced,foe],strikeRequest('pole',guard.id,foe.id,halberd.id),.6);
  assert.ok(swung.prey.currentHp<single.prey.currentHp);assert.deepEqual([swung.tor.actionsRemaining,swung.tor.attacksThisTurn],[1,2]);
  assert.ok(play([stanced,foe],strikeRequest('butt',guard.id,foe.id,haft.id),.6).prey.currentHp<200);
  assert.equal(refused({...stanced,heldWeaponHands:{[halberd.id]:1}}),0,'both hands on the pole');
  assert.equal(initializeCombatants([sheetWith({primaryWeaponId:'halberd'})],field,[]).find(c=>c.side==='pc')!.weapons.some(w=>w.haftOf),false);
  console.log('Haft Striker Stance plays.');
 }
 // Disengaging Twist: a monster's Grab is answered with an Escape at +2.
 {
  const {instantiateCreature}=await import('../src/lib/bestiary');
  const {monsterGrabRequest}=await import('../src/lib/rules/integration/monsterGrab');
  const slippery=sheetWith({freeArchetypeFeats:['Wrestler Dedication','Disengaging Twist']});assert.ok(slippery.feats.some(f=>f.name==='Disengaging Twist'));
  const fight={...field,enemies:[instantiateCreature({compendiumId:'pathfinder-monster-core:H7z7VHzlHlEFev1r',id:'grabber',spawnX:1,spawnY:1})]};
  const beast={...initializeCombatants([],fight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0} as Combatant,jaws=beast.weapons.find(w=>w.id==='B9C716BDIWeqDrLI')!;
  const wrestler={...initializeCombatants([slippery],field,[]).find(c=>c.side==='pc')!,x:beast.size==='Large'?3:2,y:1,zFt:0,reactionAvailable:true,heroPoints:0,conditions:[],attacksThisTurn:2,currentHp:200,maxHp:200} as Combatant;
  const g={...geo(beast.id),encounter:fight,strike:{...geo(beast.id).strike,encounter:fight,defensiveWindows:false,outcomeWindows:false}};
  const bite=(prey:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([beast,prey]),strikeRequest('bite',beast.id,prey.id,jaws.id),0,g,{next:()=>.9}).snapshot;
  const grabbed=(prey:Combatant,face:number|undefined)=>{
   const hit=bite(prey),s=dispatchCombatAction(hit,monsterGrabRequest('hold',beast.id,prey.id),hit.revision,g,{next:()=>.97}).snapshot;
   if(!s.pending)return {offered:false,prey:s.state.find(c=>c.id===prey.id)!,roll:undefined};
   const choice=s.pending.choices.find(c=>c.actionId==='reaction:disengaging-twist')!;
   const done=resumeCombatAction(s,{id:'twist',transactionId:'hold',windowId:s.pending.windowId,choiceId:face===undefined?null:choice.id},s.revision,g,{next:()=>face!}).snapshot;
   assert.equal(done.receipts.at(-1)?.status,'completed');
   return {offered:true,prey:done.state.find(c=>c.id===prey.id)!,roll:done.receipts.at(-1)!.events.find(e=>e.actionId==='reaction:disengaging-twist')?.data as {natural:number;total:number}|undefined};
  };
  const holds=(c:Combatant)=>c.conditions.some(k=>k.name==='Grabbed'||k.name==='Restrained');
  const away=grabbed(wrestler,.99),stuck=grabbed(wrestler,.06),let_go=grabbed(wrestler,undefined);
  assert.deepEqual([away.offered,holds(away.prey),away.prey.reactionAvailable],[true,false,false]);
  assert.deepEqual([holds(stuck.prey),stuck.prey.reactionAvailable],[true,false]);
  assert.deepEqual([holds(let_go.prey),let_go.prey.reactionAvailable],[true,true]);
  assert.equal(stuck.roll!.total-stuck.roll!.natural,resolveCombatSkillCheck({...away.prey,conditions:[]},'athletics',[],'escape','escape').total+2,'no multiple attack penalty on someone else\'s turn');
  assert.equal(grabbed({...wrestler,reactionAvailable:false},.99).offered,false);
  assert.equal(grabbed({...wrestler,feats:wrestler.feats!.filter(f=>f.name!=='Disengaging Twist')},.99).offered,false);
  console.log('Disengaging Twist plays.');
 }
 // Untrained Improvisation gives level - 2 to untrained skills; Wrestler +2 to resist a Grapple.
 const plain=initializeCombatants([sheetWith({selectedFeats:['Orc Ferocity','Fleet','Twin Takedown','Initiate Warden','Disrupt Prey'],freeArchetypeFeats:[]})],field,[]).find(c=>c.side==='pc')!;
 assert.equal(resolveCombatSkillCheck(tor,'acrobatics',[],'tumble-through').total,resolveCombatSkillCheck(plain,'acrobatics',[],'tumble-through').total+2);
 assert.equal(resolveAthleticsDefenseDC(tor,'fortitude','grapple'),resolveAthleticsDefenseDC(plain,'fortitude','grapple')+2);
 console.log('A ranger with the named choices plays each of them.');
}

// Commander: two optional initiative-trigger free actions, with checked choices.
{
 const {instantiateCreature}=await import('../src/lib/bestiary');
 const {RAPID_ASSESSMENT,ADAPTIVE_STRATAGEM}=await import('../src/lib/rules/integration/initiativeFreeActions');
 const {ensureDailyResources}=await import('../src/lib/dailyResources');
 const {getEnemyKnowledge}=await import('../src/lib/rules/combat/enemyDeduction');
 const wolf=instantiateCreature({compendiumId:'pathfinder-monster-core:AFWmiIBJ7ypgydQD',id:'commander-wolf',spawnX:5,spawnY:1});
 const arena:CombatEncounterData={id:'commander-init',title:'Initiative',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:10,gridHeight:10,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[wolf]};
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',4));
 const pc={...sheet,id:'commander-init-pc',feats:[...sheet.feats,feat('Rapid Assessment',2),feat('Adaptive Stratagem',2)]};
 pc.daily=ensureDailyResources(pc);
 const offers=initiativeActionsFor([pc]);
 assert.ok(offers.some(x=>x.profile.key===RAPID_ASSESSMENT));
 const swap=offers.find(x=>x.profile.key===ADAPTIVE_STRATAGEM)!.profile.options!(pc)[0];
 assert.ok(swap);
 const [from,to]=JSON.parse(swap.id);
 const init=(entries:string[],owner=pc)=>initializeEncounterWithExploration([owner],arena,[],'none',[],{next:()=>.999},[],undefined,entries);
 const chosen=init([initiativeActionEntry(RAPID_ASSESSMENT,pc.id,'0/lowest_save'),initiativeActionEntry(ADAPTIVE_STRATAGEM,pc.id,swap.id)]);
 const actor=chosen.combatants.find(a=>a.side==='pc')!,foe=chosen.combatants.find(a=>a.side==='enemy')!;
 assert.ok(actor.daily?.preparedTactics?.includes(to));assert.ok(!actor.daily?.preparedTactics?.includes(from));
 assert.equal(actor.daily?.preparedTactics?.length,pc.daily.preparedTactics?.length);
 assert.ok(getEnemyKnowledge(foe).rkAskedQuestions.includes('lowest_save'));
 assert.equal(actor.actionsRemaining,init([]).combatants.find(a=>a.side==='pc')!.actionsRemaining);
 const invalid=init([initiativeActionEntry(RAPID_ASSESSMENT,pc.id,'99/lowest_save'),initiativeActionEntry(ADAPTIVE_STRATAGEM,pc.id,JSON.stringify([from,'unowned']))]);
 assert.deepEqual(invalid.combatants.find(a=>a.side==='pc')!.daily?.preparedTactics,pc.daily.preparedTactics);
 assert.equal(getEnemyKnowledge(invalid.combatants.find(a=>a.side==='enemy')!).rkAskedQuestions.length,0);
 const fabricated={...pc,daily:{...pc.daily,folio:[...(pc.daily.folio??[]),'End It!','Fake Tactic']}};
 assert.ok(!offers.find(x=>x.profile.key===ADAPTIVE_STRATAGEM)!.profile.options!(fabricated).some(o=>o.label.endsWith('End It!')&&!pc.daily?.folio?.includes('End It!')||o.label.endsWith('Fake Tactic')));
 const wall={...arena,terrainTiles:Array.from({length:10},(_,y)=>({x:3,y,terrain:'wall' as const}))};
 const unseen=initializeEncounterWithExploration([pc],wall,[],'none',[],{next:()=>.999},[],undefined,[initiativeActionEntry(RAPID_ASSESSMENT,pc.id,'0/lowest_save')]);
 assert.equal(getEnemyKnowledge(unseen.combatants.find(a=>a.side==='enemy')!).rkAskedQuestions.length,0);

}
