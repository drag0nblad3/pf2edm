import type {RuleSource} from '../core/contracts';
import type {SpellEntry} from '../../../types/pf2e';
import type {ReviewedPaidAuraCast} from './reviewedAuraCast';
import type {ReviewedAuraDefinition} from './reviewedAuraMembership';
import type {ReviewedAuraChildBinding} from './reviewedAuraEffects';

/** Exact independently reviewed source cohort. Not an activation registry:
 * the spell has no rule elements; its granted effect owns the Aura and
 * FlatModifier. The native owner must still authorize the paid cast,
 * counteraction, application clock and checkpoint lifecycle. */
export const blessAuraSourceReview={
 revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',
 spell:{id:'spells:XSujb7EsSwKl19Uu',fingerprint:'b355d2f42aaffeace82a35d11b749fdace4e707391e1795a3800f54079f5f880'},
 effect:{id:'spell-effects:Gqy7K6FnbLtwGpud',fingerprint:'a0889ea49f9549d2c47a2207d0ef9debe86af2cbdf9308634106a6486019be2c'},
 opposingSpell:{id:'spells:7ZinJNzxq0XF0oMx',fingerprint:'6ec112a42ad8f1fc174c0604a56836b80aa7ba416fdf857604d27ea7cd3ac8d2'},
 auraRuleFingerprint:'75fcf352a8bb6494745ef660e41847a024fb738cb63f656fb7941a1667e29583',
 modifierRuleFingerprint:'f02ecc78be94258a6fa91be4163b623214bc26c6f98e630cb6d41f3aa141d14f',
 effectReference:'Compendium.pf2e.spell-effects.Item.Spell Effect: Bless',
 counteractReference:'Compendium.pf2e.spells-srd.Item.Bane',
 durationSeconds:60,
 actions:2,
 rank:1,
} as const;
/** Source review for the native equivalent of the self-signature guard.
 * The original granted effect contributes the caster's own modifier;
 * its self-referencing Aura grants the same modifier to other allies.
 * Collapse those into one exact member per eligible recipient; do not
 * recursively grant the Aura itself or activate the imported expression. */
export function reviewedBlessAuraMembers():{definition:ReviewedAuraDefinition;bindings:readonly ReviewedAuraChildBinding[]}{
 const r=blessAuraSourceReview;
 const source:RuleSource={id:r.effect.id,kind:'spell',name:'Spell Effect: Bless',origin:'archive@'+r.revision,edition:'remaster'};
 const referenceId=r.effect.id+'/rule:0/ref:'+JSON.stringify(['effects',0,'uuid']);
 const definition:ReviewedAuraDefinition={
  occurrence:{source,revision:r.revision,path:'system.rules.0'},
  sourceFingerprint:r.effect.fingerprint,rawFingerprint:r.auraRuleFingerprint,
  reviewId:'bless-effect-self-signature-native-members-v1',radiusFt:15,
  growth:{expandFt:10,maximumRadiusFt:105,frequency:'once-per-round'},
  immunityTraits:['mental'],policy:'native-creature-sides-active-combatants',
  effects:[{target:{documentId:r.effect.id,fingerprint:r.effect.fingerprint,referenceId,identity:'reviewed-name'},
   affects:'allies',includesSelf:true,events:['enter'],removeOnExit:true}]
 };
 const bindings:readonly ReviewedAuraChildBinding[]=[{referenceId,fingerprint:r.effect.fingerprint,revision:r.revision,
  definition:{source,duration:{kind:'until-removed'},members:[
   {id:r.effect.id+'/rule:1',kind:'modifier',selectors:['attack'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}
  ]}}];
 return {definition,bindings};
}
/** The owned remaster Bless entry, admitted to the native paid aura cast only
 * when its published shape matches the pinned review exactly. Its original cast DC can
 * be used by an opposing spell; actively counteracting Bane is not yet admitted. */
export function publishedBlessPaidAuraCast(spell:SpellEntry):ReviewedPaidAuraCast|undefined{
 const r=blessAuraSourceReview;
 if(spell.publishedSpellSourceId!==r.spell.id||spell.name!=='Bless'||spell.sourceBook!=='Pathfinder Player Core'||spell.rank!==r.rank||spell.actions!==r.actions||
  spell.isFocus||spell.isCantrip||spell.manualOnly||spell.targetType!=='emanation'||spell.rangeFt!==0||spell.areaRadiusFt!==15||
  [...(spell.traits??[])].sort().join('|')!=='aura|concentrate|manipulate|mental')return;
 const {definition,bindings}=reviewedBlessAuraMembers();
 return {spell,definition,bindings,durationSeconds:r.durationSeconds,counteractPolicy:'none',
  grantedEffect:{spellSourceId:r.spell.id,spellSourceFingerprint:r.spell.fingerprint,revision:r.revision,effectSourceId:r.effect.id,effectSourceFingerprint:r.effect.fingerprint,reference:r.effectReference,identity:'reviewed-name'}};
}
