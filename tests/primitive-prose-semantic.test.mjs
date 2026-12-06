import test from 'node:test';
import assert from 'node:assert/strict';
import {semanticProse} from '../scripts/primitive-prose-semantic.mjs';
import {translateProse,proseRequirements} from '../scripts/primitive-prose-translation.mjs';
const ctx={resolveRef:()=>({status:'blocked'}),getDocument:()=>null};
const scope={degree:null,heightened:null,section:null};
const parse=(text,sc=scope)=>semanticProse(text,sc,ctx,()=>null);
test('independent save grammar slots compose without paragraph-specific matchers',()=>{
 for(const [subject,actor] of [['The target','recipient'],['The creature','recipient'],['Each creature','each-recipient']])
 for(const [modal,optional] of [['must',false],['may',true],['can',true]])
 for(const statistic of ['Will','Fortitude','Reflex']){
  const p=parse(subject+' '+modal+' roll a basic '+statistic+' saving throw.');
  assert.equal(p.steps[0].input.actor,actor);
  assert.equal(p.steps[0].input.statistic,statistic.toLowerCase());
  assert.equal(p.steps[0].input.optional,optional);
  assert.equal(p.steps[0].input.basic,true);
 }
});
test('semantic event and outcome are nested under correct owner',()=>{
 const p=parse('The target may roll another Will save at the beginning of each of its turns, ending the spell on a success.');
 const event=p.steps[0].input;
 assert.equal(event.event,'turn-start');
 assert.equal(event.occurrence,'each-matching');
 assert.equal(event.then[0].input.checkBinding,'owning-effect-original-save-review');
 assert.equal(event.then[1].input.then[0].input.policy,'end-owning-effect');
});
test('source pronouns require antecedent and qualifiers cannot disappear',()=>{
 assert.equal(parse('It must roll a Will save.'),null);
 assert.equal(parse('The target must roll a Will save unless immune.'),null);
 assert.equal(parse('The target must roll a Will save. An unknown rule applies.'),null);
 assert.equal(parse('The target must roll a Will save at the end of their turn.'),null);
 const p=parse('The target is overtaken with uncontrollable laughter. It must roll a Will save.');
 assert.equal(p.steps[0].input.actor,'recipient');
 assert.equal(p.semantic.evidence[0].kind,'reviewed-narrative');
});
test('actual unresolved source examples pass through integrated parser',()=>{
 const rows=translateProse('<p>The target is overtaken with uncontrollable laughter. It must attempt a Will save.</p><p><strong>Heightened (2nd)</strong> The duration increases to 8 hours.</p><p><strong>Heightened (3rd)</strong> Attempt to counteract the affliction if it is a disease or poison.</p>',ctx);
 assert.ok(rows.every(r=>r.status==='candidate'));
 assert.equal(rows[0].steps[0].input.statistic,'will');
 assert.equal(rows[1].steps[0].input.duration.value,8);
 assert.deepEqual(rows[2].steps[0].input.when.selectedAffliction.anyTraits,['disease','poison']);
 assert.ok(proseRequirements(rows).includes('effect.counteract'));
});
test('semantic sequences preserve source span evidence and restrictions',()=>{
 const body="The target must roll a Will save. It can't use reactions.";
 const p=parse(body);
 assert.equal(p.steps[1].primitive,'composition.action-restriction');
 for(const e of p.semantic.evidence)assert.equal(body.slice(e.start,e.end),e.raw);
 assert.equal(parse('The target must roll a Will save. It cannot use reactions unless threatened.'),null);
});

test('numeric operations compose independent timing and quantity slots',()=>{
 const p=parse('The target suffers 2d6 + 3 fire damage at the beginning of its next turn.');
 assert.equal(p.steps[0].input.occurrence,'next');
 assert.equal(p.steps[0].input.then[0].input.formula,'2d6+3');
 const q=parse('Each creature recovers 2d8 Hit Points at the end of their turn.');
 assert.equal(q.steps[0].input.then[0].primitive,'vitality.healing');
 assert.ok(q.requires.includes('composition.target-fanout'));
 const c=parse('The target suffers 2 fire damage and recovers 3 Hit Points.');
 assert.deepEqual(c.steps.map(s=>s.primitive),['damage.combat-application','vitality.healing']);
 assert.equal(parse('The target suffers 2 fire damage and recovers 3 Hit Points unless immune.'),null);
 assert.equal(parse('The target may suffer 2 fire damage.'),null);
});

test('parallel parser comparison evaluates operations rather than family names',()=>{
 const rows=translateProse('<p>The target takes 2 fire damage. You regain 2 Hit Points.</p><p>The target must attempt a Will save.</p><p>The target may roll a Will saving throw.</p>',ctx);
 assert.equal(rows[0].parserComparison.status,'equivalent-operations');
 assert.equal(rows[0].semantic.evidence.length,2);
 assert.equal(rows[1].parserComparison.status,'semantic-refinement');
 assert.equal(rows[1].steps[0].input.optional,false);
 assert.equal(rows[1].steps[0].input.dcBinding,'requires-review');
 assert.equal(rows[2].parserComparison.status,'semantic-only');
});

test('condition, modifier and damage grammar share composition without special cases',()=>{
 const docs={sickened:{id:'sickened',name:'Sickened',type:'condition'},slowed:{id:'slowed',name:'Slowed',type:'condition'}};
 const context={resolveRef:ref=>({status:'exact-source',targetId:ref}),getDocument:id=>docs[id]};
 const p=semanticProse('The target takes 2 fire damage and becomes @UUID[sickened]{Sickened 2} and gains a +1 status bonus to AC.',scope,context,()=>null);
 assert.deepEqual(p.steps.map(s=>s.primitive),['damage.combat-application','condition.apply','effect.check-modifier']);
 assert.equal(p.steps[1].input.value,2);
 assert.equal(p.steps[2].input.value,1);
 assert.equal(semanticProse('The target becomes @UUID[sickened]{Sickened}.',scope,context,()=>null),null);
});
test('trait predicates bind independently of consequences and preserve negation',()=>{
 const p=parse('If the target is undead, the target takes 2d6 vitality damage.');
 assert.equal(p.steps[0].primitive,'composition.branch');
 assert.equal(p.steps[0].input.when.recipient.trait,'undead');
 assert.equal(p.steps[0].input.then[0].input.formula,'2d6');
 const q=parse('The target recovers 2d8 Hit Points unless the target is undead.');
 assert.equal(q.steps[0].input.when.not.recipient.trait,'undead');
 assert.equal(parse('The target takes 2 fire damage if the moon is full.'),null);
 assert.equal(parse('The target takes 2 fire damage if the target is not a willing living creature.'),null);
});
test('duration qualifiers preserve source and recipient turn ownership',()=>{
 const p=parse('The target receives a +2 status bonus to AC until the beginning of your next turn.');
 assert.deepEqual(p.steps[0].input.duration,{boundary:'start',owner:'origin',turn:'next'});
 const q=parse("The target can't use reactions until the end of its next turn.");
 assert.deepEqual(q.steps[0].input.duration,{boundary:'end',owner:'recipient',turn:'next'});
 const e=parse('The spell ends after 1 round.');
 assert.deepEqual(e.steps[0].input.after,{value:1,unit:'round'});
 assert.equal(parse('The target receives a +2 status bonus to AC until the end of their next turn.'),null);
});
test('modifier predicate is not widened to a general saving throw bonus',()=>{
 const p=parse('The target receives a +2 status bonus to saving throws against mental effects for the duration.');
 assert.equal(p.steps[0].input.predicate.incomingEffectTrait,'mental');
 assert.equal(p.steps[0].input.durationBinding,'owning-effect');
 assert.equal(parse('The target receives a +2 status bonus to saving throws against unusual effects.'),null);
});

test('form lifecycle preserves source choice and acquisition limits',()=>{
 const p=parse("The monster changes its form indefinitely. It can use this action again to return to its natural form or adopt a new form. It does not gain any special abilities of the new form, only its physical form.");
 assert.deepEqual(p.steps.map(s=>s.primitive),['composition.transform','composition.choice','composition.transform','composition.transform']);
 assert.equal(p.steps[0].input.recipient,'origin');
 assert.equal(p.steps[3].input.grantNewFormAbilities,false);
 assert.equal(parse('It can use this action again to return to its natural form or adopt a new form.'),null);
});
test('hostile action event attaches consequences to the correct actor',()=>{
 const p=parse('When you take a hostile action against the target, the effect ends.');
 assert.equal(p.steps[0].input.actor,'origin');
 assert.equal(p.steps[0].input.against,'recipient');
 assert.equal(p.steps[0].input.then[0].input.policy,'end-owning-effect');
 const q=parse("If the target uses a hostile action, the target can't use reactions until the end of its next turn.");
 assert.equal(q.steps[0].input.then[0].input.duration.owner,'recipient');
 assert.equal(parse('If the target uses a hostile action, the effect ends unless it is immune.'),null);
});
test('observer-relative conditions stay scoped to observers',()=>{
 const context={resolveRef:ref=>({status:'exact-source',targetId:ref}),getDocument:id=>({id,type:'condition',name:'Hidden'})};
 const p=semanticProse('The target becomes @UUID[hidden]{Hidden} to you.',scope,context,()=>null);
 assert.equal(p.steps[0].primitive,'detection.observer-state');
 assert.equal(p.steps[0].input.observers,'origin');
 assert.equal(p.steps[0].input.subject,'recipient');
 assert.equal(semanticProse('The target becomes @UUID[hidden]{Invisible} to you.',scope,context,()=>null),null);
});
test('recovery events terminate only associated packets and effects',()=>{
 const p=parse('If the target recovers from being Sickened, the persistent damage ends and the spell ends.');
 assert.equal(p.steps[0].input.event,'condition-recovery');
 assert.equal(p.steps[0].input.then[0].input.packetBinding,'owning-persistent-packet-review');
 assert.equal(p.steps[0].input.then[1].input.policy,'end-owning-effect');
 assert.equal(parse('If the target recovers from being Sickened, the spell ends unless it is heightened.'),null);
});

test('conditional consequences reuse action policies, saves and termination',()=>{
 const p=parse('If the target is undead, it cannot use reactions.');
 assert.equal(p.steps[0].input.when.recipient.trait,'undead');
 assert.equal(p.steps[0].input.then[0].primitive,'composition.action-restriction');
 const q=parse('If the target is undead, the spell ends.');
 assert.equal(q.steps[0].input.then[0].input.policy,'end-owning-effect');
 const v=parse('If the target is undead, it must attempt a Will save.');
 assert.equal(v.steps[0].input.then[0].primitive,'check.roll');
});
test('action policy preserves permission scope and action costs',()=>{
 const p=parse('The target can use reactions.');
 assert.equal(p.steps[0].input.policy,'permit');
 assert.equal(p.steps[0].input.permissionBinding,'source-scope-and-action-cost-review');
 const q=parse('The target cannot use actions with the manipulate trait until the end of its next turn.');
 assert.equal(q.steps[0].input.predicate.actionTrait,'manipulate');
 assert.equal(q.steps[0].input.duration.owner,'recipient');
 assert.equal(parse('The target can use reactions against you.'),null);
});
test('hostile action triggers compose numeric consequences with correct ownership',()=>{
 const p=parse('When the target uses a hostile action, it takes 2d6 fire damage.');
 assert.equal(p.steps[0].input.actor,'recipient');
 assert.equal(p.steps[0].input.then[0].input.formula,'2d6');
 assert.equal(p.steps[0].input.then[0].input.recipient,'recipient');
 assert.equal(parse('When the target uses a hostile action, it takes 2 fire damage unless immune.'),null);
});

test('source-bound quantities, action scaling and independent choices are distinct',()=>{
 const p=parse('The target takes the listed amount of fire damage.');
 assert.equal(p.steps[0].input.damageBinding,'source-instance-listed-value');
 assert.equal(p.steps[0].input.type,'fire');
 const q=parse('For each additional action you use when Casting the Spell, increase the number of missiles you shoot by one, to a maximum of three missiles for 3 actions.');
 assert.equal(q.steps[0].input.increment,1);
 assert.equal(q.steps[0].input.maximum,3);
 const v=parse('You choose the target for each missile individually.');
 assert.equal(v.steps[0].input.kind,'target-per-output');
});
test('compound sensory requirements preserve both range and movement',()=>{
 const p=parse('Tremorsense allows a monster to feel the vibrations through a solid surface caused by movement. It is an imprecise sense with a limited range (listed in the ability). Tremorsense functions only if the monster is on the same surface as the subject, and only if the subject is moving along (or burrowing through) the surface.');
 assert.equal(p.steps.length,3);
 assert.equal(p.steps[1].input.precision,'imprecise');
 assert.equal(p.steps[2].input.all[0].spatialRelation,'same-surface');
 const q=parse("A monster with telepathy can communicate mentally with any creatures within the listed radius, as long as they share a language. This doesn't give any special access to their thoughts, and communicates no more information than normal speech would.");
 assert.equal(q.steps[0].input.all[1].sharedLanguage,true);
 assert.equal(q.steps[1].input.prohibitMindReading,true);
});
test('source inheritance and historical predicates keep separate bindings',()=>{
 const p=parse('You must have seen an individual to replicate its appearance, and must have heard its voice to replicate its voice.');
 assert.equal(p.steps.length,2);
 assert.equal(p.steps[0].input.history.event,'seen');
 assert.equal(p.steps[1].input.history.event,'heard');
 const q=parse('The target treats no one as an ally.');
 assert.equal(q.steps[0].input.policy,'not-allies');
 const v=parse('The GM determines the maximum number of creatures the monster can swallow.');
 assert.equal(v.steps[0].input.maximumBinding,'GM-adjudication');
});
test('coordinated effects consume commas and preserve nested packet conjunctions',()=>{
 const context={resolveRef:x=>({status:'exact-source',targetId:x}),getDocument:id=>({id,type:'condition',name:'Sickened'})};
 const p=semanticProse('The target takes full initial and persistent damage, and the target is @UUID[sickened]{Sickened 1}. If the target recovers from being Sickened, the persistent damage ends and the spell ends.',{...scope,degree:'failure'},context,()=>null);
 assert.equal(p.steps.length,4);
 assert.equal(p.steps[1].primitive,'damage.persistent-apply');
 assert.equal(p.steps[2].primitive,'condition.apply');
 assert.equal(p.steps[3].input.event,'condition-recovery');
 assert.equal(parse('The target takes 2 fire damage, but cannot move unless immune.'),null);
});

test('rank eligibility retains distinct bulk caps and instance choices',()=>{
 const p=semanticProse('You can target a non-magical object of 2 Bulk or less, or a magical object of 1 Bulk or less.',{...scope,heightened:'Heightened (3rd)'},{},()=>null);
 assert.deepEqual(p.steps[0].input.predicate.any,[{magical:false,maxBulk:2},{magical:true,maxBulk:1}]);
 const q=parse('If you target multiple creatures, you can choose a different disguise for each target, but none can impersonate a specific individual. You can Dismiss each disguise individually or all collectively.');
 assert.equal(q.steps[0].input.kind,'form-per-target');
 assert.equal(q.steps[0].input.predicate.allowSpecificIndividual,false);
 assert.equal(q.steps[1].input.kind,'dismiss-scope');
 assert.equal(q.steps[2].input.targetBinding,'preceding-choice');
});
test('basic-save-bound damage keeps check and amount binding together',()=>{
 const p=parse('If the target is undead, you deal that amount of vitality damage to it, and it gets a basic Fortitude save.');
 assert.equal(p.steps[0].input.when.recipient.trait,'undead');
 assert.equal(p.steps[0].input.then[0].primitive,'check.roll');
 assert.equal(p.steps[0].input.then[0].input.basic,true);
 assert.equal(p.steps[0].input.then[1].input.multiplierBinding,'basic-save-degree');
 assert.equal(p.steps[0].input.then[1].input.formulaBinding,'preceding-amount-review');
 assert.equal(parse('You deal that amount of vitality damage to it, and it gets a basic Fortitude save.'),null);
});
test('rank override does not lose inherited source reference',()=>{
 const p=semanticProse('As 4th, but you can choose disguises that impersonate specific individuals.',{...scope,heightened:'Heightened (7th)'},{},()=>null);
 assert.equal(p.steps[0].input.sourceRank,4);
 assert.equal(p.steps[1].input.eligibility.allowSpecificIndividual,true);
});
