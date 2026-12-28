import type {ActionDefinition} from '../core/contracts';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {damageTypeImmunity} from '../../damagePackets';
import {ownedSenseSource} from './publishedSenseSource';
import {isDniEmbeddedAbility} from '../../compendium/contentDni';

type ImmuneTarget=Pick<Combatant,'immunities'>&Partial<Pick<Combatant,'traits'>>;
type EffectOrigin=Parameters<typeof ownsReviewedClassFeat>[0];
const deathSpeaker={source:'feats:Olqa9St9mtKsRKN6',name:'Death Speaker',className:'necromancer',level:1};
const normalize=(v:string)=>v.trim().toLowerCase().replace(/\s+/g,'-');
const immunitySet=(target:ImmuneTarget)=>new Set((target.immunities??[]).map(normalize));

/** The registered action shape, never the number of creatures actually hit,
 * distinguishes a bounded target list from a geometric area. */
export function actionEffectTargeting(action:Pick<ActionDefinition,'target'>):'limited'|'area'|undefined{
 const target=action.target;
 if(target.kind==='area')return 'area';
 if(['single','single-hostile','multi','creature'].includes(target.kind)&&Number.isSafeInteger(target.max)&&target.max>0&&target.max<Number.MAX_SAFE_INTEGER)return 'limited';
 return undefined;
}

/** Definite whole-effect immunities only, based on actual incoming traits.
 * Damage type is not evidence of a trait. Do not infer condition, spell or
 * material exceptions from a creature name or its creature traits. */
export function explicitEffectTraitImmunities(target:ImmuneTarget,traits:readonly string[]|undefined,targeting?:'limited'|'area',origin?:EffectOrigin):string[]{
 const immunities=immunitySet(target),incoming=new Set((traits??[]).map(normalize));
 const bypass=!!origin&&target.traits?.some(t=>normalize(t)==='undead')===true&&ownsReviewedClassFeat(origin,deathSpeaker,true);
 const pairs=[['emotion','emotion'],['mental','mental'],['poison','poison'],['disease','disease'],['death','death-effects'],['sleep','sleep'],['fear','fear'],['visual','visual']] as const;
 const result:string[]=pairs.filter(([trait,immunity])=>incoming.has(trait)&&immunities.has(immunity)).map(([,immunity])=>immunity);
 // Swarm Mind is a printed conditional immunity, not blanket mental immunity.
 // Only the executing action can establish that it selects a limited number.
 if(targeting==='limited'&&incoming.has('mental')&&immunities.has('swarm-mind'))result.push('swarm-mind');
 if(incoming.has('mental')&&!result.includes('mental')&&target.traits?.some(t=>normalize(t)==='mindless'))result.push('mindless');
 return bypass?result.filter(i=>!['mental','fear','emotion','mindless','swarm-mind'].includes(i)):result;
}

type ConditionImmuneTarget=ImmuneTarget&Pick<Combatant,'voidHealing'>&Partial<Pick<Combatant,'conditions'|'id'|'compiledEffects'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>>;

/** A printed conditional immunity whose default stance cannot change in
 * this campaign: Day of Rest is DNI and the creator is not an encounter
 * actor. Keep this on the exact acquired passive, never the creature name
 * or the construct trait. The DNI gate makes the assumed default explicit;
 * future creator/uncontrollable-state support must supply those facts. */
export function publishedConditionImmunities(target:ConditionImmuneTarget):readonly string[]{
 const root=ownedSenseSource(target);
 if(root?.id!=='pathfinder-monster-core-2:HZHEXtTSAxAC01N4'||isDniEmbeddedAbility(root.id,'Faithful')||!isDniEmbeddedAbility(root.id,'Day of Rest'))return [];
 const sources=root.abilities?.filter(v=>v.name==='Faithful'&&v.action==='passive'&&v.actions===null&&!v.traits.length)??[];
 const rows=target.abilities?.filter(v=>v.name==='Faithful')??[];
 const text="A golem faithfully serves its creator as long as it's not in an uncontrollable state (see above). While the golem is faithful, it follows the commands of its creator, even to its own detriment. While the golem remains faithful to its creator, the golem can't be @UUID[Compendium.pf2e.conditionitems.Item.Confused] or @UUID[Compendium.pf2e.conditionitems.Item.Controlled] by any creature other than its creator.";
 if(sources.length!==1||sources[0].text!==text||rows.length!==1||rows[0].type!=='passive'||rows[0].actions!=='free'||rows[0].traits?.length!==0||rows[0].description!=='Published rule (manual unless separately automated): '+text)return [];
 return ['confused','controlled'];
}

/** Match the explicitly applied condition, not the cause or its side effects.
 * In particular, unconscious is not synonymous with sleep or death. */
const directConditions=new Set(['off-guard','frightened','prone','grabbed','restrained','sickened','slowed','stunned','clumsy','enfeebled','dazzled','blinded','confused','controlled','deafened','doomed','drained','fascinated','fatigued','fleeing','immobilized','paralyzed','petrified','stupefied','unconscious']);
export function explicitConditionImmunity(target:ConditionImmuneTarget,condition:ConditionInstance,clock?:CompiledEffectClockContext):string|undefined{
 if(condition.name==='Persistent Damage'&&condition.damageType)return damageTypeImmunity(target,condition.damageType,clock);
 const name=normalize(condition.name);
 return directConditions.has(name)&&(immunitySet(target).has(name)||publishedConditionImmunities(target).includes(name))?name:undefined;
}
