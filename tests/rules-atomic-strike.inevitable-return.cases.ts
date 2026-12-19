import {compiledEffectSpellRequest,executeCompiledEffectSpell,resumeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {directCaster} from './rules-atomic-strike.spell-transactions.cases';
import {endTurnRequest,executeEndTurn,resumeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {directSaveSpellRequest,executeDirectSaveSpell,resumeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {spellHero,spellSelection,spellGeometry,saveEnemy} from './rules-atomic-strike.spell-transactions.cases';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {INEVITABLE_RETURN,deathPlacementOwners,deathPlacementPendingIssue} from '../src/lib/rules/integration/ownedDeathReaction';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const draft=createRecommendedDraft('Necromancer',3);
const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:(draft.taggedClassChoices??[]).map(c=>c.flag==='fatalMethod'?{...c,value:'Puppeteer'}:c.flag==='grimFascination'?{...c,value:'Blood'}:c)});
const necro:Combatant={...hero,id:'necromancer-return',name:'Necromancer',className:'Necromancer',level:3,x:0,y:2,size:'Medium',feats:sheet.feats,focusSpells:sheet.focusSpells,spellcasters:sheet.spellcasters,focusPointsCurrent:1,weapons:[]};
assert.ok(necro.feats?.some(f=>f.publishedFeatSourceId===INEVITABLE_RETURN));
const victim:Combatant={...enemy,size:'Small',currentHp:5,maxHp:40};
const encounter={...geometry.encounter,id:'return-encounter'};
const g={...geometry,encounter,strike:{...geometry.strike,encounter,defensiveWindows:true}};
const init=initialCombatantSnapshot([hero,victim,necro]);
const req=strikeRequest('return-strike',hero.id,victim.id,'sword');
const pending=dispatchCombatAction(init,req,0,g,{next:()=>.75}).snapshot;
assert.ok(pending.pending,JSON.stringify(pending.receipts));
assert.equal(pending.state[1].currentHp,5);
assert.equal(pending.pending.workingState[1].defeated,true);
assert.equal(deathPlacementPendingIssue(pending),undefined);
{
 const candidates=(recipientId:string)=>deathPlacementOwners(init.state,pending.pending!.workingState,victim.id,'death-grant-scope',{
  ...g.strike,regeneration:{encounterId:encounter.id,recipientTurnIndices:new Map([[recipientId,0]]),
   grants:[{recipientId,sourceId:'fixture:regen',activation:'active',amount:5,deactivationTypes:['fire']}]}
 });
 assert.deepEqual(candidates(hero.id),[necro.id]);
 assert.deepEqual(candidates(victim.id),[]);
}
const prompt=pendingCombatPrompt(pending)!;
assert.equal(prompt.choices[0]?.actionId,INEVITABLE_RETURN);
const noRoll={next:()=>{throw Error('Return must not reroll damage');}};
const accept=combatPromptDecision(prompt,prompt.choices[0].id);
const restored=JSON.parse(JSON.stringify(pending));
const result=resumeCombatAction(restored,accept,pending.revision,g,noRoll).snapshot;
assert.equal(result.receipts.at(-1)?.status,'completed');
const caster=result.state.find(c=>c.id===necro.id)!;
assert.equal(caster.reactionAvailable,false);
assert.equal(caster.actionsRemaining,necro.actionsRemaining);
assert.equal(caster.focusPointsCurrent,1);
assert.equal(caster.thralls?.length,1);
assert.deepEqual([caster.thralls![0].x,caster.thralls![0].y,caster.thralls![0].size],[victim.x,victim.y,'Small']);
assert.equal(caster.thralls![0].duration.remaining,10);
assert.equal(result.state.length,3);
assert.deepEqual(resumeCombatAction(result,accept,result.revision,g,noRoll).snapshot,result);
const declined=resumeCombatAction(pending,combatPromptDecision(prompt,null),pending.revision,g,noRoll).snapshot;
assert.equal(declined.receipts.at(-1)?.status,'completed');
assert.equal(declined.state[2].reactionAvailable,true);
assert.equal(declined.state[2].thralls?.length??0,0);
const forged=structuredClone(pending);
forged.state[1].defeated=true;forged.state[1].currentHp=0;
assert.ok(deathPlacementPendingIssue(forged));
assert.equal(resumeCombatAction(forged,accept,forged.revision,g,noRoll).snapshot,forged);
for(const [id,target,reactor,nonlethal] of [
 ['nonlethal',victim,necro,true],
 ['large',{...victim,size:'Large'},necro,false],
 ['spent',victim,{...necro,reactionAvailable:false},false],
 ['unowned',victim,{...necro,feats:necro.feats?.filter(f=>f.publishedFeatSourceId!==INEVITABLE_RETURN)},false],
 ['summoned',{...victim,isSummoned:true},necro,false]
] as const){
 const start=initialCombatantSnapshot([hero,target,reactor]);
 const done=dispatchCombatAction(start,strikeRequest('return-'+id,hero.id,victim.id,'sword',nonlethal),0,g,{next:()=>.75}).snapshot;
 assert.equal(done.pending,undefined,id);
 assert.equal(done.state[2].thralls?.length??0,0,id);
}

 // A direct save spell uses the same owner, corpse placement and reaction
 // debit but the established recorded damage-decision replay protocol.
 {
 const victim:Combatant={...saveEnemy,size:'Medium',currentHp:5,maxHp:40};
 const g={...spellGeometry,defensiveWindows:true};
 const start=initialCombatantSnapshot([spellHero,victim,necro]);
 const req=directSaveSpellRequest('return-save',spellSelection,victim.id);
 let rolls=0;
 const pending=executeDirectSaveSpell(start,req,0,g,{next:()=>{rolls++;return .1;}});
 assert.equal(pending.status,'pending',JSON.stringify(pending));
 assert.equal(rolls,2);
 assert.equal(pending.snapshot.state[1].currentHp,5);
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.equal(prompt.choices[0].actionId,INEVITABLE_RETURN);
 assert.equal(deathPlacementPendingIssue(pending.snapshot),undefined);
 const accept=combatPromptDecision(prompt,prompt.choices[0].id);
 const result=resumeDirectSaveSpell(JSON.parse(JSON.stringify(pending.snapshot)),req,accept,g,noRoll);
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.equal(result.snapshot.state[1].defeated,true);
 assert.equal(result.snapshot.state[2].reactionAvailable,false);
 assert.deepEqual(result.snapshot.state[2].thralls?.map(t=>[t.x,t.y,t.size]),[[victim.x,victim.y,'Medium']]);
 const decline=resumeDirectSaveSpell(pending.snapshot,req,combatPromptDecision(prompt,null),g,noRoll);
 assert.equal(decline.status,'completed');
 assert.equal(decline.snapshot.state[2].reactionAvailable,true);
 assert.equal(decline.snapshot.state[2].thralls?.length??0,0);
 const nonlethal=initialCombatantSnapshot([spellHero,{...victim,currentHp:40},necro]);
 const safe=executeDirectSaveSpell(nonlethal,req,0,g,{next:()=>.1});
 assert.equal(safe.status,'completed');
 assert.equal(safe.snapshot.state[2].reactionAvailable,true);
 }

 // End-turn persistent damage uses the existing boundary replay owner.
 {
 const dead:Combatant={...victim,id:'persistent-enemy',currentHp:3,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'4'}],initiative:10};
 const actors=[hero,necro,dead],g={turnOwnerId:dead.id,round:1,encounterId:encounter.id,sizeGeometry:{encounter,tileMap:geometry.tileMap}};
 const init=initialCombatantSnapshot(actors),req=endTurnRequest('return-persistent',dead.id);
 const pending=executeEndTurn(init,req,g,0,{next:()=>.95});
 assert.equal(pending.status,'pending',JSON.stringify(pending));
 assert.equal(pending.snapshot.state[2].currentHp,3);
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.equal(prompt.choices[0].actionId,INEVITABLE_RETURN);
 assert.equal(deathPlacementPendingIssue(pending.snapshot),undefined);
 const result=resumeEndTurn(pending.snapshot,combatPromptDecision(prompt,prompt.choices[0].id),g,pending.snapshot.revision,noRoll);
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state.find(c=>c.id===dead.id)?.defeated,true);
 const owner=result.snapshot.state.find(c=>c.id===necro.id)!;
 assert.equal(owner.reactionAvailable,false);
 assert.equal(owner.thralls?.length,1);
 assert.equal(owner.thralls?.[0].x,dead.x);
 assert.equal(owner.thralls?.[0].size,dead.size);
 const decline=resumeEndTurn(pending.snapshot,combatPromptDecision(prompt,null),g,pending.snapshot.revision,noRoll);
 assert.equal(decline.status,'completed');
 assert.equal(decline.snapshot.state.find(c=>c.id===necro.id)?.thralls?.length??0,0);
 }

 // Compiled spell attacks keep the native check, damage and outcome owners.
 {
 const spell=resolveSpellEntry('Phase Bolt',0,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,focusSpells:[],spellcasters:[{...directCaster,slotsMax:{},slotsUsed:{},spells:[spell]}]};
 const dead:Combatant={...saveEnemy,size:'Medium',currentHp:2,maxHp:40};
 const init=initialCombatantSnapshot([caster,dead,necro]),option=buildCastOptions(caster).find(o=>o.spell.name==='Phase Bolt')!;
 const req=compiledEffectSpellRequest('return-primitive',{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},dead.id);
 const g={...spellGeometry,defensiveWindows:true};
 const pending=executeCompiledEffectSpell(init,req,0,g,{next:()=>.95});
 assert.equal(pending.status,'pending',JSON.stringify(pending));
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.equal(prompt.choices[0].actionId,INEVITABLE_RETURN);
 const result=resumeCompiledEffectSpell(JSON.parse(JSON.stringify(pending.snapshot)),combatPromptDecision(prompt,prompt.choices[0].id),pending.snapshot.revision,g,noRoll);
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[1].defeated,true);
 assert.equal(result.snapshot.state[2].reactionAvailable,false);
 assert.equal(result.snapshot.state[2].thralls?.[0].size,'Medium');
 const decline=resumeCompiledEffectSpell(pending.snapshot,combatPromptDecision(prompt,null),pending.snapshot.revision,g,noRoll);
 assert.equal(decline.status,'completed');
 assert.equal(decline.snapshot.state[2].reactionAvailable,true);
 assert.equal(decline.snapshot.state[2].thralls?.length??0,0);
 }

// You're Next (rogue/swashbuckler L1): after the striker reduces an enemy to
// 0 HP, a +2 Demoralize against another creature within 60 feet.
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {YOURE_NEXT} from '../src/lib/rules/integration/youreNext';
import {resolveDemoralizeCheck} from '../src/lib/rules/integration/combatDemoralize';
{
 const rogue:Combatant={...hero,id:'rogue-next',name:'Rogue',className:'Rogue',level:1,x:0,y:0,skills:{...(hero.skills??{}),intimidation:5},skillRanks:{intimidation:2},languages:['common'],
  feats:[{...classifyImportedFeat("You're Next",'Class',1),slot:'Level 1 Class'}]};
 const doomed:Combatant={...enemy,id:'next-victim',x:1,y:0,currentHp:1,maxHp:20,languages:['common']};
 const watcher:Combatant={...enemy,id:'next-watcher',name:'Watcher',x:6,y:0,currentHp:20,maxHp:20,saves:{fortitude:0,reflex:0,will:0},languages:['common']};
 const enc={...geometry.encounter,id:'youre-next'};
 const gg={...geometry,encounter:enc,strike:{...geometry.strike,encounter:enc,turnOwnerId:rogue.id,defensiveWindows:true}};
 const init=initialCombatantSnapshot([rogue,doomed,watcher]);
 const req=strikeRequest('next-strike',rogue.id,doomed.id,'sword');
 const pending=dispatchCombatAction(init,req,0,gg,{next:()=>.95}).snapshot;
 assert.ok(pending.pending,JSON.stringify(pending.receipts.at(-1)));
 const prompt=pendingCombatPrompt(pending)!;
 assert.deepEqual(prompt.choices.map(c=>[c.actionId,c.label]),[[YOURE_NEXT,"You're Next — Demoralize Watcher (+2)"]]);
 const accept=combatPromptDecision(prompt,prompt.choices[0].id);
 const done=resumeCombatAction(JSON.parse(JSON.stringify(pending)),accept,pending.revision,gg,{next:()=>.5}).snapshot;
 assert.equal(done.receipts.at(-1)?.status,'completed',JSON.stringify(done.receipts.at(-1)));
 const after=(id:string)=>done.state.find(c=>c.id===id)!;
 assert.equal(after(doomed.id).currentHp,0);
 assert.equal(after(rogue.id).reactionAvailable,false);
 assert.ok(after(rogue.id).demoralizedTargetIds?.includes(watcher.id));
 assert.equal(resolveDemoralizeCheck(init.state,rogue,watcher,()=>10,2).total,resolveDemoralizeCheck(init.state,rogue,watcher,()=>10).total+2);
 assert.ok((after(watcher.id).conditions.find(c=>c.name==='Frightened')?.value??0)>=1);
 assert.deepEqual(resumeCombatAction(done,accept,done.revision,gg,{next:()=>{throw Error('no reroll');}}).snapshot,done);
 const declined=resumeCombatAction(pending,combatPromptDecision(prompt,null),pending.revision,gg,{next:()=>.5}).snapshot;
 assert.equal(declined.state.find(c=>c.id===rogue.id)!.reactionAvailable,true);
 assert.ok(!declined.state.find(c=>c.id===watcher.id)!.conditions.some(c=>c.name==='Frightened'));
 // No window without the feat, without a reaction, or when the target survives.
 for(const actor of [{...rogue,feats:[]},{...rogue,reactionAvailable:false}]){
  const s=dispatchCombatAction(initialCombatantSnapshot([actor,doomed,watcher]),req,0,gg,{next:()=>.95}).snapshot;
  assert.equal(s.pending,undefined);
 }
 const tough=dispatchCombatAction(initialCombatantSnapshot([rogue,{...doomed,currentHp:200,maxHp:200},watcher]),req,0,gg,{next:()=>.95}).snapshot;
 assert.equal(tough.pending,undefined);
 // Legendary Intimidation: free action, reaction kept.
 const legend=dispatchCombatAction(initialCombatantSnapshot([{...rogue,skillRanks:{intimidation:8}},doomed,watcher]),req,0,gg,{next:()=>.95}).snapshot;
 const lp=pendingCombatPrompt(legend)!;
 const free=resumeCombatAction(legend,combatPromptDecision(lp,lp.choices[0].id),legend.revision,gg,{next:()=>.5}).snapshot;
 assert.equal(free.state.find(c=>c.id===rogue.id)!.reactionAvailable,true);
 console.log("You're Next: kill-triggered +2 Demoralize, reaction debit, legendary free action and replay passed.");
}
// Rapid Response: an enemy Strike drops a PC; the cleric ally Strides toward
// them (Speed +10 for this movement) as a reaction.
import {RAPID_RESPONSE} from '../src/lib/rules/integration/rapidResponse';
{
 const brute:Combatant={...enemy,id:'rr-brute',x:1,y:0,currentHp:30,maxHp:30};
 const fallen:Combatant={...hero,id:'rr-fallen',name:'Fallen',x:2,y:0,currentHp:1,maxHp:20};
 const cleric:Combatant={...hero,id:'rr-cleric',name:'Cleric',className:'Cleric',level:2,x:2,y:7,speedFt:25,feats:[{...classifyImportedFeat('Rapid Response','Class',2),slot:'Level 2 Class'}]};
 const enc={...geometry.encounter,id:'rapid-response'};
 const gg={...geometry,encounter:enc,strike:{...geometry.strike,encounter:enc,turnOwnerId:brute.id,defensiveWindows:true}};
 const req=strikeRequest('rr-strike',brute.id,fallen.id,'sword');
 const pending=dispatchCombatAction(initialCombatantSnapshot([brute,fallen,cleric]),req,0,gg,{next:()=>.95}).snapshot;
 assert.ok(pending.pending,JSON.stringify(pending.receipts.at(-1)));
 const prompt=pendingCombatPrompt(pending)!;
 // One choice per legal square, nearest first; the player picks.
 assert.ok(prompt.choices.length>1&&prompt.choices.every(c=>c.actionId===RAPID_RESPONSE));
 assert.match(prompt.choices[0].label,/to square/);
 const done=resumeCombatAction(JSON.parse(JSON.stringify(pending)),combatPromptDecision(prompt,prompt.choices[0].id),pending.revision,gg,{next:()=>{throw Error('no reroll');}}).snapshot;
 assert.equal(done.receipts.at(-1)?.status,'completed',JSON.stringify(done.receipts.at(-1)));
 const moved=done.state.find(c=>c.id===cleric.id)!;
 assert.equal(moved.reactionAvailable,false);
 // 30 of 35 feet (25 + 10): row 7 to row 1, adjacent to the fallen ally (25 ft alone stops at row 2).
 assert.equal(moved.y,1);
 assert.ok(Math.abs(moved.x-2)<=1);
 // A farther choice is honored too.
 const far=prompt.choices.at(-1)!,[, ,,fx,fy]=JSON.parse(far.id) as [string,string,string,number,number];
 const farDone=resumeCombatAction(JSON.parse(JSON.stringify(pending)),combatPromptDecision(prompt,far.id),pending.revision,gg,{next:()=>.5}).snapshot;
 assert.deepEqual([farDone.state.find(c=>c.id===cleric.id)!.x,farDone.state.find(c=>c.id===cleric.id)!.y],[fx,fy]);
 assert.ok(!moved.conditions.some(c=>c.name==='Movement Speed Bonus'));
 const declined=resumeCombatAction(pending,combatPromptDecision(prompt,null),pending.revision,gg,{next:()=>.5}).snapshot;
 assert.deepEqual([declined.state.find(c=>c.id===cleric.id)!.y,declined.state.find(c=>c.id===cleric.id)!.reactionAvailable],[7,true]);
 // Without the feat, the reaction, or a drop: no window.
 for(const c of [{...cleric,feats:[]},{...cleric,reactionAvailable:false}])
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([brute,fallen,c]),req,0,gg,{next:()=>.95}).snapshot.pending,undefined);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([brute,{...fallen,currentHp:200,maxHp:200},cleric]),req,0,gg,{next:()=>.95}).snapshot.pending,undefined);
 console.log('Rapid Response: ally-drop Stride window with +10 ft Speed, reaction debit, decline and replay passed.');
}
