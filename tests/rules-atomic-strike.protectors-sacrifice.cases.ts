import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {hero,defensiveGeometry,enemy as attackerFixture,sword as bladeFixture} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
 // Protector's Sacrifice transfers already-mitigated damage, without using
 // the caster's IWR or applying the original Strike's critical effects.
{
 const protector:Combatant={...hero,id:'protector',name:'Protector',x:2,y:1,level:4,focusPointsMax:2,focusPointsCurrent:1,feats:[classifyImportedFeat('Blessed One Dedication','Archetype',2),classifyImportedFeat('Blessed Sacrifice','Archetype',4)],focusSpells:[resolveSpellEntry("Protector's Sacrifice",2,'divine',4,true)],resistances:[{type:'all',value:100}],weaknesses:[{type:'all',value:100}],immunities:['all']};
 const victim:Combatant={...hero,currentHp:100,maxHp:100,resistances:[{type:'slashing',value:2}]};
 const foe={...attackerFixture,x:1,y:0,weapons:[{...bladeFixture,attackBonus:10}]};
 const request=strikeRequest('protector-sacrifice',foe.id,victim.id,bladeFixture.id);
 const geom={...defensiveGeometry,strike:{...defensiveGeometry.strike,outcomeWindows:true}};
 const initial=initialCombatantSnapshot([foe,victim,protector]);
 const offered=dispatchCombatAction(initial,request,0,geom,{next:()=>.5});
 const ui=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(ui?.choices[0]?.actionId,'spells:rQYob0QMJ0I1U2sU');
 const settle=(choiceId:string|null)=>resumeCombatAction(JSON.parse(JSON.stringify(offered.snapshot)),combatPromptDecision(ui,choiceId),offered.snapshot.revision,geom,{next:()=>.5});
 const paid=settle(ui.choices[0].id),declined=settle(null);
 assert.ok(paid.route.route==='resolver'&&paid.route.result.status==='completed',JSON.stringify(paid.route));
 const get=(s:typeof paid.snapshot,id:string)=>s.state.find(c=>c.id===id)!;
 assert.equal(get(paid.snapshot,protector.id).focusPointsCurrent,0);
 assert.equal(get(paid.snapshot,protector.id).reactionAvailable,false);
 const redirected=protector.currentHp-get(paid.snapshot,protector.id).currentHp;
 assert.ok(redirected>0&&redirected<=6);
 assert.equal(get(paid.snapshot,victim.id).currentHp-get(declined.snapshot,victim.id).currentHp,redirected);
 assert.equal(get(declined.snapshot,protector.id).focusPointsCurrent,1);
 assert.equal(get(declined.snapshot,protector.id).currentHp,protector.currentHp);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([foe,victim,{...protector,x:20}]),request,0,geom,{next:()=>.5}).snapshot.pending,undefined);
}
