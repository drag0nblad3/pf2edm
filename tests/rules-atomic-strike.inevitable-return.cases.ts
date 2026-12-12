import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {INEVITABLE_RETURN,deathPlacementPendingIssue} from '../src/lib/rules/integration/ownedDeathReaction';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Necromancer',3));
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
