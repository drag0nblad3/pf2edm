import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {blessAuraSourceReview,reviewedBlessAuraMembers} from '../src/lib/rules/integration/reviewedBlessSource';
/** Scope: source provenance and exact member translation only. No catalog
 * stage promotion or assertion of a playable published cast. */
export function verifyPublishedBlessSource(archive:ReturnType<typeof loadArchive>){
 const r=blessAuraSourceReview;
 assert.equal(archive.manifest.revision,r.revision);
 for(const stamp of [r.spell,r.effect,r.opposingSpell])assert.equal(archive.documentFingerprints.get(stamp.id),stamp.fingerprint);
 const spell=archive.spellSources.find(x=>x.id===r.spell.id)!;
 const bane=archive.spellSources.find(x=>x.id===r.opposingSpell.id)!;
 const effect=archive.spellEffectSources.find(x=>x.id===r.effect.id)!;
 assert.ok(spell&&bane&&effect);
 assert.equal(spell.publication.title,'Pathfinder Player Core');
 assert.equal(spell.publication.remaster,true);
 assert.deepEqual(spell.system.rules,[]);
 assert.deepEqual(spell.system.area,{type:'emanation',value:15});
 assert.equal(spell.system.level.value,r.rank);assert.equal(spell.system.time.value,String(r.actions));
 assert.deepEqual(spell.system.duration,{sustained:false,value:'1 minute'});
 assert.deepEqual(spell.system.traits.value,['aura','concentrate','manipulate','mental']);
 assert.equal(spell.system.counteraction,true);
 assert.ok(spell.system.description.value.includes(r.effectReference));
 assert.ok(spell.system.description.value.includes(r.counteractReference));
 assert.match(spell.system.description.value,/Once per round on subsequent turns/);
 assert.match(spell.system.description.value,/radius by 10 feet/);
 assert.equal(bane.system.counteraction,true);
 assert.deepEqual(bane.system.defense.save,{basic:false,statistic:'will'});
 assert.ok(bane.system.description.value.includes('Compendium.pf2e.spells-srd.Item.Bless'));
 assert.deepEqual(resolveReference(r.effectReference,archive),{status:'name-review',targetId:r.effect.id});
 assert.deepEqual(resolveReference(r.counteractReference,archive),{status:'name-review',targetId:r.opposingSpell.id});
 const raw=effect.system.rules;
 assert.deepEqual(raw,[
  {effects:[{affects:'allies',includesSelf:false,uuid:r.effectReference}],key:'Aura',predicate:['self:signature:{item|origin.signature}'],radius:'5 + @item.badge.value * 10'},
  {key:'FlatModifier',selector:'attack-roll',slug:'bless',type:'status',value:1}
 ]);
 const digest=(index:number)=>createHash('sha256').update(JSON.stringify([effect.id,effect.file,effect.name,effect.publication,effect.type,effect.parentId,effect.system.actionType??null,effect.system.usage??null,effect.system.traits??null,effect.system.description??null,raw,index])).digest('hex');
 assert.equal(digest(0),r.auraRuleFingerprint);assert.equal(digest(1),r.modifierRuleFingerprint);
 assert.equal(effect.system.badge.labels.at(-1),'105 ft.');
 const native=reviewedBlessAuraMembers();
 assert.equal(native.definition.occurrence.source.id,r.effect.id);
 assert.equal(native.definition.rawFingerprint,r.auraRuleFingerprint);
 assert.equal(native.definition.effects[0].target.identity,'reviewed-name');
 assert.equal(native.definition.effects[0].includesSelf,true);
 assert.equal(native.bindings[0].definition.members[0].id,r.effect.id+'/rule:1');
 console.log('Pinned Bless source: separate spell/effect roots, exact hashes, reviewed self-reference, caster member, 15+10 ft growth and explicit Bane counteraction; no activation claimed.');
}
