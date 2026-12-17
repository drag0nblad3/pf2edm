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
