import test from 'node:test';
import assert from 'node:assert/strict';
import {translateProse,proseRequirements,fragmentRequirements,makeClauseInventory} from '../scripts/primitive-prose-translation.mjs';
import {reviewKey,createReviewGroups} from '../scripts/primitive-content-dedup.mjs';
const ctx={resolveRef:ref=>ref==='exact'?{status:'exact-source',targetId:'condition:a'}:ref==='name'?{status:'name-review',targetId:'condition:a'}:{status:'blocked'},getDocument:id=>id==='condition:a'?{type:'condition',id,name:'Frightened'}:null};
test('source identity and actor location are kept separate from exact review grouping',()=>{
 const a={id:'s',name:'Spell',type:'spell',publication:{remaster:true},license:'ORC',system:{description:{value:'<p>Text.</p>'},traits:{value:['fire']},level:{value:1}}};
 const b={...a,id:'actor/item:s',parentId:'actor',sourceIdReference:'uuid',system:{...a.system,location:{value:'entry'}}};
 assert.equal(reviewKey(a),reviewKey(b));
 for(const patch of [{level:{value:2}},{traits:{value:['cold']}},{description:{value:'<p>Different.</p>'}},{rules:[{key:'RollOption'}]},{location:{value:'entry',signature:true}}])assert.notEqual(reviewKey(a),reviewKey({...b,system:{...b.system,...patch}}));
 assert.notEqual(reviewKey(a),reviewKey({...a,publication:{remaster:false}}));
 const groups=createReviewGroups();
 groups.add(b,{rootId:'actor',sourceFingerprint:'b',sourceFile:'b.jsonl'});groups.add(a,{rootId:'s',sourceFingerprint:'a',sourceFile:'a.jsonl'});
 const result=groups.finish();assert.equal(result.summary.repeatedRecords,1);assert.equal(result.groups[0].representative,'s');assert.equal(result.groups[0].aliases.find(x=>x.id===b.id).location.value,'entry');
});
test('whole paragraph lowering preserves degrees, heightening, unknown spans and exact evidence',()=>{
 const html='<p>Make an unusual choice.</p><hr /><p><strong>Critical Success</strong> The target is unaffected.</p><p><strong>Success</strong> The target takes half damage.</p><p><strong>Failure</strong> The target is @UUID[exact]{Frightened 2}.</p><p><strong>Critical Failure</strong> The creature moves 30 feet toward the center.</p><hr /><p><strong>Heightened (+1)</strong> You gain 5 temporary Hit Points for 1 minute.</p><ul><li>Unknown extra effect.</li></ul>';
 const r=translateProse(html,ctx);
 for(const row of r)assert.equal(html.slice(row.start,row.end),row.raw);
 assert.equal(r.find(x=>x.family==='damage-multiplier').scope.degree,'success');
 assert.equal(r.find(x=>x.family==='condition').steps[0].input.value,2);
 assert.equal(r.find(x=>x.family==='movement-outcome').steps[0].input.distanceFt,30);
 assert.equal(r.find(x=>x.family==='temporary-hp').scope.heightened,'Heightened (+1)');
 assert.ok(r.some(x=>x.kind==='list-boundary'&&x.status==='structural'));
 assert.ok(r.some(x=>x.scope.list&&x.status==='unresolved'));
 assert.ok(proseRequirements(r).includes('condition.apply'));
 assert.ok(proseRequirements(r).includes('composition.rank-mode'));
});
test('recognizes recurring explicit instructions across spell and ability prose',()=>{
 const rows=translateProse('<p>The target must attempt a @Check[reflex|dc:20] save.</p><p>The creature takes @Damage[2d6[fire]] damage.</p><p>You regain 2d8 Hit Points.</p><p>The target gains resistance 5 to fire damage.</p><p>You gain a +1 status bonus to AC for 1 minute.</p><p>The target is temporarily immune to this ability for 24 hours.</p><p>You can Stride.</p>',ctx);
 assert.deepEqual(rows.map(r=>r.family),['save-request','inline-damage','literal-healing','iwr','typed-modifier','immunity-window','subordinate-action']);
 assert.ok(rows.every(r=>r.status==='candidate'));
 assert.equal(rows[0].steps[0].input.dc,20);
 assert.equal(rows[4].steps[0].input.value,1);
 assert.equal(rows[5].steps[0].input.duration.value,24);
});
test('ambiguous qualifiers and unsupported references cannot become matches',()=>{
 const rows=translateProse('<p>The target takes 2d6 fire damage unless it is immune.</p><p>You gain a -1 status bonus to AC.</p><p>The target is @UUID[unknown]{Frightened 1}.</p><p>@Localize[PF2E.Unknown]</p><p>The target takes half damage.</p><p>You can <em>Stride</em>.</p><p>After you Strike, the target takes 3 fire damage.</p>',ctx);
 assert.ok(rows.every(r=>r.status==='unresolved'));
 assert.equal(rows[3].kind,'localization-reference');
});
test('clause review backlog counts distinct groups not copied instances',()=>{
 const rows=translateProse('<p>The target takes 2 fire damage.</p><p>Unresolved.</p>',ctx);
 const inv=makeClauseInventory();inv.add({id:'a',reviewKey:'g'},rows,true);inv.add({id:'b',reviewKey:'g'},rows,true);
 const r=inv.finish();assert.equal(r.summary.candidateOccurrences,2);assert.equal(r.summary.uniqueUnresolvedClauses,1);assert.equal(r.rows[0].groups,1);assert.equal(r.rows[0].lowGroups,1);
});

test('explicit compound outcomes and independent sequences lower without discarding qualifiers',()=>{
 const rows=translateProse('<p><strong>Failure</strong> The target takes full damage and is @UUID[exact]{Frightened 2}.</p><hr /><p>The target takes 2 fire damage. You regain 2 Hit Points.</p><p>The target takes 2 fire damage. You regain 2 Hit Points if it is living.</p><p>The target must attempt a @Check[reflex|basic] save.</p>',ctx);
 assert.equal(rows[0].family,'damage-and-condition');
 assert.deepEqual(rows[0].steps.map(x=>x.primitive),['damage.combat-application','condition.apply']);
 assert.equal(rows[2].family,'explicit-sequence');
 assert.equal(rows[3].status,'unresolved');
 assert.equal(rows[4].steps[0].input.basic,true);
});

test('bounded common clauses retain distinct outcome, owner and conditional semantics',()=>{
 const html='<p><strong>Frequency</strong> once per round</p><hr /><p><strong>Failure</strong> The target takes @Damage[1d6[persistent,fire]] damage.</p><p>The target is @UUID[name]{Frightened 2} until the end of your next turn.</p><p>The target takes a –2 status penalty to AC until the start of its next turn.</p><hr /><p>A monster with this ability regains the given number of Hit Points each round at the beginning of its turn.</p><p>The target must attempt a Will save or become @UUID[exact]{Frightened 1}.</p>';
 const rows=translateProse(html,ctx).filter(r=>r.status!=='structural');
 assert.deepEqual(rows.map(r=>r.family),['frequency','persistent-damage','condition-source-candidate','turn-boundary-modifier','periodic-healing','save-or-condition']);
 assert.equal(rows[2].steps[0].input.referenceStatus,'name-review');
 assert.equal(rows[2].steps[0].input.duration.owner,'origin');
 assert.equal(rows[3].steps[0].input.value,-2);
 assert.equal(rows[5].steps[1].input.branches.success.length,0);
 assert.ok(proseRequirements(rows).includes('damage.persistent-recovery'));
 assert.equal(translateProse('<p>The target takes 2d6 persistent fire damage if it moves.</p>',ctx)[0].status,'unresolved');
});

test('source metadata recognizes explicit glyph costs, saving throws, intervals and heightening',()=>{
 const html='<p><strong>Activate</strong> <span class="action-glyph">1</span> (manipulate)</p><p><strong>Activate</strong> <span class="action-glyph">A</span> Interact</p><p><strong>Activate</strong> Cast a Spell</p><p><strong>Maximum Duration</strong> 6 rounds</p><p><strong>Saving Throw</strong> @Check[fortitude|dc:18]</p><p><strong>Frequency</strong> once per 10 minutes</p><hr /><p><strong>Heightened (+1)</strong> The damage increases by 2d6.</p><p><strong>Heightened (3rd)</strong> You can target up to five creatures.</p>';
 const rows=translateProse(html,ctx).filter(r=>r.status!=='structural');
 assert.deepEqual(rows.map(x=>x.family),['activation-glyph','activation-glyph','activation-spell-cost','maximum-duration','save-declaration','interval-frequency','heightening-increment','heightened-target-count']);
 assert.equal(rows[0].steps[0].input.actions,1);
 assert.equal(rows[1].steps[0].input.kind,'unresolved-glyph');
 assert.equal(rows[4].steps[0].input.role,'declaration-not-trigger');
 assert.equal(rows[5].steps[0].input.period.value,10);
 assert.equal(rows[7].steps[0].input.max,5);
});
test('list wrapper syntax is not counted as unresolved prose; items keep ordinal context',()=>{
 const rows=translateProse('<ul><li>The creature takes 2 fire damage.</li><li>Choose one other effect.</li></ul>',ctx);
 assert.equal(rows[0].status,'structural');assert.equal(rows[3].status,'structural');
 assert.equal(rows[1].scope.list[0].item,1);
 assert.equal(rows[2].scope.list[0].item,2);
 assert.equal(rows[2].status,'unresolved');
 assert.equal(translateProse('<ul><li>Text.</li>',ctx)[0].status,'unresolved');
});
test('condition conjunction and reaction trigger retain conditional context',()=>{
 const rows=translateProse('<p><strong>Failure</strong> The target is @UUID[exact]{Frightened 2} and @UUID[name]{Frightened 1} for 1 round.</p><hr /><p><strong>Trigger</strong> A creature within the monster\'s reach uses a manipulate action or a move action, makes a ranged attack, or leaves a square during a move action it\'s using.</p><hr /><p><strong>Effect</strong> The monster attempts a melee Strike against the triggering creature. If the attack is a critical hit and the trigger was a manipulate action, the monster disrupts that action. This Strike doesn\'t count toward the monster\'s multiple attack penalty, and its multiple attack penalty doesn\'t apply to this Strike.</p>',ctx);
 assert.equal(rows[0].family,'condition-conjunction');
 assert.equal(rows[0].steps[0].input.durationAttachment.scopeBinding,'requires-review');
 assert.equal(rows[2].steps[0].input.any.length,4);
 assert.equal(rows[4].steps[0].input.map.increment,false);
 assert.ok(proseRequirements(rows).includes('action.disrupt'));
});

test('rank overrides and action modes preserve exact source conditions',()=>{
 const rows=translateProse('<p><strong>Heightened (+1)</strong> The amount of healing or damage increases by 1d8, and the extra healing for the 2-action version increases by 8.</p><p><strong>Heightened (4th)</strong> The spell lasts 1 minute, but it doesn\'t end if the target uses a hostile action.</p><p><strong>Heightened (8th)</strong> The duration lasts until the next time you make your daily preparations, and you can target up to 10 creatures.</p><hr /><p><span class="action-glyph">1</span> <strong>(somatic)</strong> The spell has a range of touch.</p><p><span class="action-glyph">2</span> (concentrate) The spell has a range of 30 feet. If you\'re healing a living creature, increase the Hit Points restored by 8.</p><p><span class="action-glyph">3</span> (concentrate) You disperse vital energy in a @Template[emanation|distance:30]. This targets all living and undead creatures in the burst.</p>',ctx).filter(x=>x.status!=='structural');
 assert.deepEqual(rows.map(r=>r.family),['rank-mode-multiple-increments','rank-duration-trigger-override','rank-preparation-expiry','mode-range','mode-conditional-healing','mode-area-targets']);
 assert.equal(rows[0].steps[0].input.changes[1].actions,2);
 assert.equal(rows[1].steps[0].input.events[0].input.policy,'remove-end-trigger');
 assert.equal(rows[2].steps[0].input.target.max,10);
 assert.deepEqual(rows[3].steps[0].input.sourceComponents,['somatic']);
 assert.equal(rows[4].steps[0].input.effect.input.when.recipientTrait,'living');
 assert.equal(rows[5].steps[0].input.geometryBinding,'conflicting-source-wording-review');
});
test('social attitude and awareness are distinct source-scoped effects',()=>{
 const rows=translateProse('<p><strong>Critical Success</strong> The target is unaffected and aware you tried to charm it.</p><p><strong>Success</strong> The target is unaffected but thinks your spell was something harmless instead of charm, unless it identifies the spell.</p><p><strong>Critical Failure</strong> The target\'s attitude becomes Helpful toward you, and it can\'t use hostile actions against you.</p><hr /><p>If you use hostile actions against the target, the spell ends.</p>',ctx).filter(x=>x.status!=='structural');
 assert.deepEqual(rows.map(x=>x.family),['unaffected-awareness','unaffected-conditional-awareness','attitude-restriction','hostile-action-expiry']);
 assert.equal(rows[2].steps[0].input.toward,'origin');
 assert.equal(rows[2].steps[1].input.against,'origin');
 assert.equal(rows[3].steps[0].input.actor,'origin');
 assert.ok(proseRequirements(rows).includes('composition.knowledge-state'));
 assert.equal(translateProse('<p>If you use hostile actions against the target, the spell ends unless it consents.</p>',ctx)[0].status,'unresolved');
});

test('save events and damage settlement preserve recipient and outcome ownership',()=>{
 const rows=translateProse('<p>Each creature must attempt a basic Reflex save.</p><p>The target can attempt a new Fortitude save at the end of its turn.</p><p>On a success, the effect ends.</p><p>A creature that succeeds at the save is temporarily immune for 24 hours.</p><p>Each creature takes 2d6 fire damage (basic Reflex save).</p>',ctx);
 assert.deepEqual(rows.map(r=>r.family),['recipient-save-request','save-retry-event','successful-save-expiry','success-immunity-window','basic-save-damage']);
 assert.equal(rows[0].steps[0].input.actor,'each-recipient');
 assert.equal(rows[1].steps[0].input.then[0].input.statistic,'fortitude');
 assert.equal(rows[3].steps[0].input.then[0].input.duration.value,24);
 assert.ok(proseRequirements(rows).includes('composition.immunity-window'));
 assert.ok(proseRequirements(rows).includes('damage.basic-save'));
});
test('partial sentence translation preserves the unresolved parent and original offsets',()=>{
 const html='<p>A creature must choose an unusual option. The target takes 2 fire damage. The damage changes if it has a shield.</p>';
 const rows=translateProse(html,ctx);
 assert.equal(rows.length,1);assert.equal(rows[0].status,'unresolved');
 assert.equal(rows[0].partial.status,'context-review-required');
 const fragment=rows[0].partial.segments[1];
 assert.equal(fragment.status,'candidate-fragment');assert.equal(fragment.family,'literal-damage');
 assert.equal(html.slice(rows[0].start+rows[0].bodyOffset+fragment.start,rows[0].start+rows[0].bodyOffset+fragment.end),fragment.raw);
 assert.ok(fragmentRequirements(rows).includes('damage.combat-application'));
 assert.deepEqual(proseRequirements(rows),[]);
 const inv=makeClauseInventory();inv.add({id:'a',reviewKey:'g'},rows,true);
 const report=inv.finish();assert.equal(report.summary.candidateOccurrences,0);assert.equal(report.summary.partialCandidateFragments,1);assert.equal(report.summary.unresolvedOccurrences,1);
 const ambiguous=translateProse('<p>The target takes 2 fire damage unless the target is immune. No further effect.</p>',ctx);
 assert.equal(ambiguous[0].partial,undefined);
});

test('composable conditional energy effects and source-relative modifiers remain typed',()=>{
 const rows=translateProse('<p>If the target is a willing living creature, you restore 1d8 Hit Points.</p><p>If the target is undead, you deal that amount of vitality damage to it, and it gets a basic Fortitude save.</p><p>It must attempt a Will save, with a +4 circumstance bonus if you or your allies recently threatened it or used hostile actions against it.</p><p>The target regains 1d10+4 Hit Points when you Cast the Spell and gains a +2 status bonus to saves against mental effects for the duration.</p>',ctx);
 assert.deepEqual(rows.map(r=>r.family),['trait-gated-healing','trait-gated-basic-save-damage','history-predicated-save-modifier','healing-and-predicated-modifier']);
 assert.equal(rows[0].steps[0].input.when.recipient.willing,true);
 assert.equal(rows[1].steps[0].input.then[1].input.formulaBinding,'prior-amount-review');
 assert.equal(rows[2].steps[0].input.modifiers[0].input.predicate.history.window,'recently-source-review');
 assert.ok(proseRequirements(rows).includes('damage.basic-save'));
});
test('creature ability compositions preserve history, timing, and shared ownership',()=>{
 const rows=translateProse('<p><strong>Requirements</strong> The monster hit the same enemy with two consecutive Strikes of the listed type in the same round.</p><hr /><p><strong>Effect</strong> The monster automatically deals that Strike\'s damage again to the enemy.</p><p><strong>Effect</strong> The monster makes a melee Strike. This counts as two attacks when calculating the monster\'s multiple attack penalty. If this Strike hits, the monster deals an extra die of weapon damage.</p><hr /><p>A creature that first enters the area must attempt a Will save.</p><p>Regardless of the result of the saving throw, the creature is temporarily immune to this monster\'s Frightful Presence for 1 minute.</p>',ctx).filter(x=>x.status!=='structural');
 assert.deepEqual(rows.map(r=>r.family),['consecutive-attack-requirement','repeat-bound-strike-damage','strike-with-map-and-extra-die','first-entry-save','source-labeled-immunity']);
 assert.equal(rows[0].steps[0].input.history.consecutive,true);
 assert.equal(rows[1].steps[0].input.rollReuse,'requires-review');
 assert.equal(rows[2].steps[0].input.map.increment,2);
 assert.equal(rows[4].steps[0].input.outcomePolicy,'all-degrees');
});
test('regeneration composes a periodic event, cap and pre-damage suppression',()=>{
 const dyingCtx={resolveRef:x=>({status:'exact-source',targetId:'dying'}),getDocument:id=>({id,type:'condition',name:'Dying'})};
 const rows=translateProse('<p>This monster regains the listed number of Hit Points each round at the beginning of its turn. Its @UUID[dying]{Dying} condition never increases beyond Dying 3 as long as its regeneration is active. However, if it takes damage of a type listed in the regeneration entry, its regeneration deactivates until the end of its next turn. Deactivate the regeneration before applying any damage of a listed type, since that damage might kill the monster by bringing it to Dying 4.</p>',dyingCtx);
 assert.equal(rows[0].family,'damage-suppressed-periodic-healing');
 assert.equal(rows[0].steps[2].input.event,'pre-damage');
 assert.equal(rows[0].steps[2].input.then[0].input.order,'before-damage-application');
 assert.ok(proseRequirements(rows).includes('composition.suppression'));
});
test('observer state is not a global condition and command uses the target turn budget',()=>{
 const docs={hidden:{id:'hidden',type:'condition',name:'Hidden'},undetected:{id:'undetected',type:'condition',name:'Undetected'}};
 const context={resolveRef:x=>({status:'exact-source',targetId:x}),getDocument:id=>docs[id]};
 const r=translateProse('<p>This makes it @UUID[undetected] to all creatures, though the creatures can attempt to find the target, making it @UUID[hidden] to them instead.</p><hr /><p><strong>Failure</strong> For the first action on its next turn, the creature must use a single action to do as you command.</p><p><strong>Critical Failure</strong> The target must use all its actions on its next turn to obey your command.</p>',context);
 assert.equal(r[0].family,'observer-relative-detection');
 assert.equal(r[0].steps[1].input.then[0].input.observers,'event-observer');
 assert.equal(r[2].steps[0].input.actionSlots.count,1);
 assert.equal(r[3].steps[0].input.actionSlots.kind,'all-available');
});

test('recurring save requests retain event ownership and explicit success expiry',()=>{
 const rows=translateProse('<p>The target can attempt another Will save at the end of each of its turns, ending the effect on a success.</p><p>Each creature must attempt a basic Fortitude save at the start of their turn.</p>',ctx);
 assert.equal(rows[0].family,'periodic-save-until-success');
 const event=rows[0].steps[0].input;
 assert.equal(event.optional,true);
 assert.equal(event.occurrence,'each-matching');
 assert.equal(event.then[0].input.statistic,'will');
 assert.equal(event.then[1].input.when.degreeAtLeast,'success');
 assert.equal(event.then[1].input.then[0].input.policy,'end-owning-effect');
 assert.equal(rows[1].family,'turn-boundary-save');
 assert.equal(rows[1].steps[0].input.actor,'each-recipient');
 assert.equal(rows[1].steps[0].input.then[0].input.basic,true);
 assert.ok(proseRequirements(rows).includes('composition.target-fanout'));
 assert.equal(translateProse('The target must attempt a Will save at the end of its turn unless it is immune.',ctx)[0].status,'unresolved');
});

test('turn-boundary damage is event-owned and preserves one-shot versus repeat cadence',()=>{
 const rows=translateProse('<p>The target takes 2d6 fire damage at the end of each of its turns.</p><p>The creature takes 3 cold damage at the start of its next turn.</p>',ctx);
 assert.deepEqual(rows.map(r=>r.family),['turn-boundary-damage','next-turn-damage']);
 assert.equal(rows[0].steps[0].primitive,'composition.event-trigger');
 assert.equal(rows[0].steps[0].input.occurrence,'each-matching');
 assert.equal(rows[0].steps[0].input.then[0].input.formula,'2d6');
 assert.equal(rows[1].steps[0].input.occurrence,'next');
 assert.equal(translateProse('The target takes 2 fire damage at the end of its next turn unless it moves.',ctx)[0].status,'unresolved');
});

test('census-derived save, reaction restriction and outcome inheritance clauses',()=>{
 const context={resolveRef:x=>({status:'exact-source',targetId:x}),getDocument:id=>({id,type:'condition',name:'Slowed'})};
 const rows=translateProse("<p>You plant fear in the target; it must attempt a Will save.</p><p><strong>Failure</strong> The target is @UUID[slowed]{Slowed 1} and can't use reactions.</p><p>As success, but the effect lasts 1 minute.</p>",context);
 assert.deepEqual(rows.map(r=>r.family),['narrative-save-declaration','condition-and-reaction-restriction','outcome-duration-inheritance']);
 assert.equal(rows[0].steps[0].input.statistic,'will');
 assert.equal(rows[1].steps[1].input.predicate.actionCost,'reaction');
 assert.equal(rows[2].steps[0].input.sourceDegree,'success');
 assert.equal(rows[2].steps[0].input.targetDegree,'failure');
 assert.equal(rows[2].steps[0].input.patch.duration.value,1);
 assert.equal(translateProse('<p><strong>Success</strong> As success, but the effect lasts 1 minute.</p>',context)[0].status,'unresolved');
 assert.equal(translateProse("You plant fear in the target; it must attempt a Will save unless immune.",context)[0].status,'unresolved');
});

test('backlog triage preserves unknown and descriptive spans without claiming translation',()=>{
 const rows=translateProse("<p>These blades come in a variety of shapes and styles, but they are typically 2 feet long.</p><p>This thin spear is well balanced for throwing but is not designed for melee use.</p><p>The room shimmers strangely.</p><p>The target must attempt a Will save unless immune.</p><p><strong>Failure</strong> Something unusual occurs.</p>",ctx);
 const inventory=makeClauseInventory();
 inventory.add({id:'a',reviewKey:'g'},rows,true);
 const report=inventory.finish();
 assert.equal(report.summary.unresolvedOccurrences,5);
 assert.equal(report.summary.candidateOccurrences,0);
 for(const key of ['descriptive-review','structured-overlap-review','unknown-review','mechanical-signal-review','explicit-rule-context'])assert.equal(report.summary.unresolvedTriage[key].occurrences,1);
 assert.ok(report.rows.every(r=>r.status==='unresolved'));
});
test('damage packet outcomes and rank increments preserve independent packet bindings',()=>{
 const context={resolveRef:x=>({status:'exact-source',targetId:x}),getDocument:id=>({id,type:'condition',name:'Sickened'})};
 const rows=translateProse('<p><strong>Success</strong> The target takes full initial damage but no persistent damage, and the spell ends immediately.</p><p><strong>Critical Failure</strong> As failure, but the target is @UUID[sickened]{Sickened 2}.</p><p><strong>Heightened (+1)</strong> The damage increases by 2d4 and the persistent damage by 1d4.</p>',context);
 assert.deepEqual(rows.map(r=>r.family),['separate-damage-packet-outcome','outcome-condition-inheritance','separate-packet-heightening']);
 assert.equal(rows[0].steps[1].input.policy,'omit-packet');
 assert.equal(rows[1].steps[0].input.patch.conditionReplacement[0].input.value,2);
 assert.equal(rows[2].steps[0].input.changes[1].formula,'1d4');
});
