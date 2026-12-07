import test from 'node:test';
import assert from 'node:assert/strict';
import {translateProse,proseRequirements,fragmentRequirements,makeClauseInventory} from '../scripts/primitive-prose-translation.mjs';
const ctx={resolveRef:ref=>ref==='exact'?{status:'exact-source',targetId:'condition:a'}:ref==='name'?{status:'name-review',targetId:'condition:a'}:{status:'blocked'},getDocument:id=>id==='condition:a'?{type:'condition',id,name:'Frightened'}:null};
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
 assert.equal(report.summary.unresolvedOccurrences,3);
 assert.equal(report.summary.descriptiveOccurrences,2);
 assert.equal(report.summary.uniqueDescriptiveClauses,2);
 assert.equal(report.summary.candidateOccurrences,0);
 for(const key of ['structured-overlap-review','mechanical-signal-review','explicit-rule-context'])assert.equal(report.summary.unresolvedTriage[key].occurrences,1);
 assert.ok(report.rows.every(r=>['unresolved','descriptive'].includes(r.status)));
 assert.equal(report.rows.filter(r=>r.status==='descriptive').length,2);
});
test('damage packet outcomes and rank increments preserve independent packet bindings',()=>{
 const context={resolveRef:x=>({status:'exact-source',targetId:x}),getDocument:id=>({id,type:'condition',name:'Sickened'})};
 const rows=translateProse('<p><strong>Success</strong> The target takes full initial damage but no persistent damage, and the spell ends immediately.</p><p><strong>Critical Failure</strong> As failure, but the target is @UUID[sickened]{Sickened 2}.</p><p><strong>Heightened (+1)</strong> The damage increases by 2d4 and the persistent damage by 1d4.</p>',context);
 assert.deepEqual(rows.map(r=>r.family),['separate-damage-packet-outcome','outcome-condition-inheritance','separate-packet-heightening']);
 assert.equal(rows[0].steps[1].input.policy,'omit-packet');
 assert.equal(rows[1].steps[0].input.patch.conditionReplacement[0].input.value,2);
 assert.equal(rows[2].steps[0].input.changes[1].formula,'1d4');
});

test('conceptual introductions and standalone descriptions have no mechanical requirements',()=>{
 const rows=translateProse('<p>The blade is ornate.</p><p>Wreathed in swirling shadows, the target takes 2 fire damage.</p><p>While the target is hidden, it takes 2 fire damage.</p><p>The target is pushed away.</p>',ctx);
 assert.equal(rows[0].status,'descriptive');
 assert.equal(rows[1].status,'candidate');
 assert.equal(rows[1].steps.length,1);
 assert.equal(rows[1].semantic.evidence[0].kind,'descriptive-prefix');
 assert.equal(rows[2].status,'unresolved');
 assert.equal(rows[3].status,'unresolved');
 assert.deepEqual(proseRequirements([rows[0]]),[]);
 const inventory=makeClauseInventory();
 inventory.add({id:'sample',reviewKey:'sample'},rows,true);
 const report=inventory.finish().summary;
 assert.equal(report.candidateOccurrences,1);
 assert.equal(report.unresolvedOccurrences,2);
 assert.equal(report.descriptiveOccurrences,1);
 assert.equal(report.descriptiveIntroductions,1);
});

test('direct authored data is exact-source and revision gated',()=>{
 const context={...ctx,sourceRevision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'};
 const raw='<p>Opening a door that bypasses normal space, you instantly transport yourself and any items you\'re wearing and holding from your current space to a clear space within range you can see. If this would bring another creature with you-even if you\'re carrying it in an extradimensional container-the spell is lost.</p>';
 const row=translateProse(raw,context)[0];
 assert.equal(row.family,'direct-authored');
 assert.equal(row.directTranslation.id,'teleport-cargo-eligibility');
 assert.equal(row.steps[1].input.when.includeExtradimensionalContents,true);
 assert.equal(row.steps[1].input.else[0].primitive,'composition.teleport');
 assert.equal(translateProse(raw,{...context,sourceRevision:'changed'})[0].status,'unresolved');
 assert.equal(translateProse(raw.replace('clear space','any space'),context)[0].status,'unresolved');
 assert.equal(translateProse('<p><strong>Failure</strong> '+raw.slice(3),context)[0].status,'unresolved');
 const descriptive=translateProse('<p>This long piece of wood can aid in walking and deliver a mighty blow.</p>',context)[0];
 assert.equal(descriptive.status,'descriptive');
 assert.equal(descriptive.steps.length,0);
});

test('direct role-aware declarations preserve source intent and ownership',()=>{
 const context={...ctx,sourceRevision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'};
 const heal='<p>You gain temporary Hit Points.</p>';
 const passive=translateProse(heal,context)[0];
 assert.equal(passive.directTranslation.role,'passive-effect');
 assert.equal(passive.steps[0].input.policy,'declaration-not-second-application');
 const shield="<p><strong>Trigger</strong> The monster has its shield raised and takes damage from a physical attack.</p>";
 const localized=translateProse(shield,{...context,directSourceScope:{sourceLayer:'localization',localizationKey:'PF2E.NPC.Abilities.Glossary.ShieldBlock'}})[0];
 assert.equal(localized.directTranslation.role,'reaction-trigger');
 assert.equal(localized.steps[0].primitive,'composition.predicate');
 assert.notEqual(translateProse(shield,context)[0].directTranslation?.id,'shield-block-trigger-native');
 const heightening=translateProse('<p><strong>Heightened (6th)</strong> The status bonus increases to +2.</p>',context)[0];
 assert.equal(heightening.directTranslation.role,'spell-rank-patch');
 assert.equal(heightening.steps[0].input.kind,'patch');
});

test('authored list options retain exact position and explicit branch intent',()=>{
 const context={...ctx,sourceRevision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'};
 const cook='<li><strong>Cook</strong> Cool, warm, or flavor 1 pound of nonliving material.</li>';
 const lift='<li><strong>Lift</strong> Slowly lift an unattended object of light Bulk or less 1 foot off the ground.</li>';
 const rows=translateProse('<ul>'+cook+lift+'</ul>',context).filter(r=>r.status!=='structural');
 assert.equal(rows.length,2);
 assert.deepEqual(rows.map(r=>r.directTranslation.role),['list-option','list-option']);
 assert.equal(rows[0].steps[0].input.option,'cook');
 assert.equal(rows[1].steps[0].input.option,'lift');
 assert.equal(rows[0].steps[0].input.exclusiveGroupBinding,rows[1].steps[0].input.exclusiveGroupBinding);
 const reordered=translateProse('<ul>'+lift+cook+'</ul>',context).filter(r=>r.status!=='structural');
 assert.ok(reordered.every(r=>r.family!=='direct-authored'));
 assert.ok(translateProse('<ul>'+cook+lift+'</ul>',{...context,sourceRevision:'changed'}).every(r=>r.family!=='direct-authored'));
});
