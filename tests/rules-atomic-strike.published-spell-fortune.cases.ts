import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell,resumeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {spellHero,directCaster,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
 // Actual admitted area spell: friendly-fire saves use the same native fortune
 // window, with only the recipient's Hero Point spent, not the caster's.
{
 const spell=resolveSpellEntry('Breathe Fire',1,'arcane',1);
 const caster:Combatant={...spellHero,x:1,y:1,heroPoints:1,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const ally:Combatant={...hero,id:'area-save-ally',x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:1,reactionAvailable:false};
 const initial=initialCombatantSnapshot([caster,ally]);
 const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
 const geom={...spellGeometry,outcomeWindows:true,defensiveWindows:true};
 const request=areaSaveSpellRequest('published-breathe-fire-fortune',selection,{x:2,y:1},initial.state,spell,geom);
 assert.ok(request);
 assert.deepEqual(request.targetIds,[ally.id]);
 assert.ok(previewDirectSaveSpell(initial,request,geom).allowed,JSON.stringify(previewDirectSaveSpell(initial,request,geom)));
 assert.equal(previewDirectSaveSpell(initial,request,{...geom,outcomeWindows:false}).allowed,false);
 const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.1});
 assert.equal(offered.status,'pending',JSON.stringify(offered));
 assert.deepEqual(offered.snapshot.state,initial.state);
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.reactorId,ally.id);
 assert.equal(prompt.choices[0].actionId,'fortune:hero-point');
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),keep=combatPromptDecision(prompt,null);
 const improved=resumeDirectSaveSpell(offered.snapshot,request,accept,geom,{next:()=>.99});
 const ordinary=resumeDirectSaveSpell(offered.snapshot,request,keep,geom,{next:()=>.1});
 assert.equal(improved.status,'completed',JSON.stringify(improved));
 assert.equal(ordinary.status,'completed',JSON.stringify(ordinary));
 assert.equal(improved.snapshot.state[0].actionsRemaining,1);
 assert.equal(improved.snapshot.state[0].heroPoints,1);
 assert.equal(improved.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.equal(improved.snapshot.state[1].heroPoints,0);
 assert.equal(improved.snapshot.state[1].currentHp,100);
 assert.equal(ordinary.snapshot.state[1].heroPoints,1);
 assert.ok(ordinary.snapshot.state[1].currentHp<100);
 assert.deepEqual(resumeDirectSaveSpell(improved.snapshot,request,accept,geom,{next:()=>{throw Error('No reroll on replay');}}).snapshot,improved.snapshot);
}
console.log('Admitted area spell recipient Hero Point choice, single spell payment and replay passed.');
