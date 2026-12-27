import type {SpellEntry} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import {creatureRevision as revision} from '../imports/creatureRevision';
import {compiledAuraSources} from '../imports/compiledEntries';
import {auraOf,membersOf,type SpellAura} from '../../compendium/compiledSpells';
import type {ReviewedPaidAuraCast} from './reviewedAuraCast';
import type {ReviewedAuraCounteractPolicy} from './reviewedAuraCounteract';

const EFFECTS='Compendium.pf2e.spell-effects.Item.';
const source=({id,name}:{readonly id:string;readonly name:string}):RuleSource=>({id,kind:'spell',name,origin:'archive@'+revision,edition:'remaster'});
/** How much larger an emanation is with an apparition dedicated to it. */
export const EXPANSION_FT=5;
/** The paid aura cast of a spell its compiled entry plays as an aura, or
 * undefined for any other spell or one cast in a way the entry does not state.
 * `dedicated` names the apparition that expands it. */
export function paidAuraReview(spell:SpellEntry,dedicated?:string):ReviewedPaidAuraCast|undefined{
 const aura=auraOf(spell.publishedSpellSourceId),a=aura?.data,row=a?.ranks.find(r=>r.rank===spell.rank);
 if(!aura||!a||!row||spell.name!==aura.action.source.name||spell.actions!==aura.action.costs[0].amount||spell.isCantrip||spell.manualOnly||spell.itemActivation||
  spell.targetType!=='emanation'||spell.rangeFt!==0||spell.areaRadiusFt!==a.radiusFt||spell.saveType!==a.save)return;
 // Foundry carries the aura on a linked effect, or leaves it to the text of the spell.
 const linked=a.source.path.startsWith('system.rules.'),referenceId=linked?a.source.id+'/rule:'+a.source.path.slice('system.rules.'.length)+'/ref:'+JSON.stringify(['effects',0,'uuid']):a.source.id+'/description/ref:'+a.effect.id;
 return {spell,...(dedicated?{dedicated}:{}),durationSeconds:a.seconds,...(a.sustained?{sustained:true}:{}),counteractPolicy:a.opposes?'opposing':'none',
  definition:{occurrence:{source:source(a.source),revision,path:a.source.path},sourceFingerprint:a.source.fingerprint,rawFingerprint:a.source.rule,reviewId:'spell-aura:'+spell.publishedSpellSourceId,radiusFt:a.radiusFt+(dedicated?EXPANSION_FT:0),
   ...(a.growth?{growth:a.growth}:{}),immunityTraits:a.immunities,...(a.save?{saveGate:{save:a.save,traits:aura.action.traits.action!.map(t=>t.id),timing:'initial-and-expansion'}}:{}),policy:'native-creature-sides-active-combatants',
   effects:[{target:{documentId:a.effect.id,fingerprint:a.effect.fingerprint,referenceId,identity:linked?'reviewed-name':'exact-id'},affects:a.affects,includesSelf:a.affects==='allies',events:['enter'],removeOnExit:true}]},
  bindings:[{referenceId,fingerprint:a.effect.fingerprint,revision,definition:{source:source(a.effect),duration:{kind:'until-removed'},members:row.grants.flatMap(g=>membersOf(a.effect.id,g,a.effect.rule,spell.rank))}}],
  ...(linked?{grantedEffect:{spellSourceId:spell.publishedSpellSourceId!,spellSourceFingerprint:a.spell,revision,effectSourceId:a.source.id,effectSourceFingerprint:a.source.fingerprint,reference:EFFECTS+a.source.name,identity:'reviewed-name'}}:{})};
}
/** Every pair of auras of which each can counteract the other, in both directions. */
export const opposingAuraPolicies:readonly ReviewedAuraCounteractPolicy[]=(()=>{
 const auras=compiledAuraSources.map(id=>({id,name:auraOf(id)!.action.source.name,aura:auraOf(id)!.data}));
 const spell=(a:{id:string;aura:SpellAura})=>({id:a.id,fingerprint:a.aura.spell,revision}),parent=({aura:{source:s}}:{aura:SpellAura})=>({id:s.id,fingerprint:s.fingerprint,revision});
 return auras.flatMap(a=>auras.filter(b=>a.aura.opposes===b.name&&b.aura.opposes===a.name).map(b=>({reviewId:a.id+' counteracts '+b.id,sourceSpell:spell(a),sourceParent:parent(a),targetSpell:spell(b),targetParent:parent(b)})));
})();
