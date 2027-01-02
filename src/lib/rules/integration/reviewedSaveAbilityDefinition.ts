import {metalJunctionTypes,type MetalJunctionType} from './kineticistJunctions';
import {EXTRACT_ELEMENT} from './kineticistExtractElement';
import type {Combatant,EnemyAbility,SaveKey,SpellSaveOutcomes,SpellEntry} from '../../../types/pf2e';
import type {Json,RuleSource} from '../core/contracts';
import {equalJson} from '../core/predicates';
import {validateExplicitSaveOutcomes,settleOutcomeDurations,validSpellOutcomeCondition} from './spellSaveOutcomes';
import {ITEM_ACTIVITY,thrownEmanation} from '../effects/compiledItemActivities';
import {validAbilityFrequency,type AbilityFrequency} from './abilityResources';
import {isCompiledSpeedPenaltyMember,type CompiledEffectDefinition} from '../effects/compiledEffects';
import {liveCompiledEffectIssue} from './liveCompiledEffects';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import type {DegreeOfSuccess} from '../../../types/pf2e';

type TargetSpec={kind:'single-hostile';rangeFt:number}|{kind:'multi-hostile';rangeFt:number;min:number;max:number}|{kind:'area';shape:'burst'|'cone'|'line'|'emanation';rangeFt:number;sizeFt:number;includeOrigin:boolean;/** A 10-foot-wide line, and the side its second row lies on. */secondRow?:1|-1};
/** Trusted, reviewed catalog input. Never deserialize a definition from an
 * ActionRequest. Exact native ability binding is a compatibility bridge
 * until Agent A's stable acquisition identity is available on monsters. */
export interface ReviewedSaveAbility {
 id:string;
 source:RuleSource;
 revision:string;
 fingerprint:string;
 creatureId:string;
 nativeAbility:EnemyAbility;
 /** Traits it has through a choice its text leaves open; its printed line lacks them. */
 gains?:readonly string[];
 /** Exact authored occurrence, bound from the live encounter, not a request. */
 authoredIndex?:number;
 review:'complete';
 frequency:AbilityFrequency;
 actions:1|2|3;
 traits:string[];
 save:SaveKey;
 dc:number;
 magical:boolean;
 target:TargetSpec;
 damage:{formula:string;type:string}[];
 /** What creatures with this trait take instead. */
 kindDamage?:{trait:string;damage:{formula:string;type:string}[]};
 outcomes:SpellSaveOutcomes;
 /** One equally weighted outcome table selected for the entire casting. */
 randomOutcomes?:readonly SpellSaveOutcomes[];
 /** Recipient-owned temporary immunity on specified resolved degrees. */
 immunity?:{seconds:number;scope:'all-casters'|'same-caster';degrees:readonly DegreeOfSuccess[]};
 /** Trusted linked effect applied only at the specified save degrees. */
 timedPenalty?:{definition:CompiledEffectDefinition;degrees:readonly DegreeOfSuccess[]};
 /** The creature's own venom or disease, met by whoever fails the save. */
 /** `anyResult`: whatever the save against the damage was. */
 exposure?:{sourceItemId:string;anyResult?:true};
 /** Explicit species exclusion in a reviewed area effect, keyed to the pinned creature root. */
 excludeSourceRoot?:string;
 /** The line ends at another creature of the same kind, aimed by its square. */
 toKin?:true;
 /** Its water fills the lungs of creatures that cannot breathe it. */
 drowns?:true;
 /** What a failure does lasts until the target Escapes against this DC. */
 escapeDC?:number;
 /** Added on a failure to creatures with this trait. It has traits of its
  * own, so immunity to those stops only this part. */
 onlyAgainst?:{trait:'holy'|'unholy';conditions:SpellSaveOutcomes['failure']['conditions'];traits:readonly string[]};
 /** Only recipients who can visually perceive the originating creature. */
 requiresVisualOrigin?:true;
 /** A published creature-family trait excluded from the area. */
 excludeRecipientTrait?:string;
 /** The text names enemies, so the area spares the creature's own side. */
 hostileOnly?:true;
 /** "Each living creature": undead, constructs and objects are left out. */
 livingOnly?:true;
 /** "Each creature on the ground": airborne creatures are left out. */
 groundedOnly?:true;
 /** Only creatures in the actor's own space, as a swarm attacks. */
 sharesSpace?:true;
 /** Only creatures this one is holding: Grabbed, or either grip. The size and
  * range of the target then have no use. */
 held?:'grabbed'|'hold';
 /** What stays in the area afterwards: a concealing cloud or difficult ground,
  * for so many rounds or until the activity's recharge has run out. */
 leaves?:{terrain:'concealment'|'difficult';rounds:number|'recharge'};
 /** The same activity at a higher action cost. The stat block prints one
  * ability, so every cost shares its uses and its immunity. */
 costOf?:string;
}
/** The one printed ability behind every action cost of a save activity. */
export const saveAbilityKey=(d:SaveAbility):string=>('costOf' in d?d.costOf:undefined)??d.id;
/** Limits on who an area reaches, each printed in the ability's own text. */
const recipientLimits=['livingOnly','groundedOnly','sharesSpace'] as const;
/** Prefix of an activity that a consumed item lends; its item's ID follows. */
export const LENT_ACTIVITY='item:lent-activity:';
/** Prefix of an activity that a worn or held item keeps; the ID of its use follows. */
export const WORN_ACTIVITY='item:worn-activity:';
/** Trusted player-derived definition; only a native ownership binder may supply one. */
export type OwnedDoseConsumption={sourceId:string;applicationId:string;expiresAtSeconds:number};
export type OwnedSaveAbility=Omit<ReviewedSaveAbility,'revision'|'fingerprint'|'creatureId'|'nativeAbility'|'review'|'authoredIndex'|'gains'>&{owner:'player';/** Its damage meets a weakness to silver. */countsAsSilver?:true;consumeDose?:OwnedDoseConsumption;/** The held item that this use spends. */consumeItem?:{itemId:string;sourceId:string};/** The worn or held item whose own limit this use counts against. */spendUse?:{itemId:string;useId:string};/** The feat's own limit: no second use for so many seconds. */spendFeat?:{key:string;seconds:number};/** Creatures with these traits are immune. */sparesTraits?:readonly string[];impulseJunction?:'fire'|'earth'|'wood'|'metal';metalJunctionType?:MetalJunctionType;/** A creature that fails is pushed out of the area by the shortest way. */clearsArea?:true};
export type SaveAbility=ReviewedSaveAbility|OwnedSaveAbility;
export const isEnemySaveSpell=(d:SaveAbility):d is ReviewedSaveAbility & {nativeAbility:EnemyAbility & {type:'spell';spell:SpellEntry}}=>'nativeAbility' in d&&!!d.nativeAbility&&d.nativeAbility.type==='spell'&&!!d.nativeAbility.spell;
/** Creature abilities may push or pull; of the player's, impulses do. */
export const saveAbilityMayMove=(d:SaveAbility):boolean=>isOwnedSaveAbility(d)?(d.traits.includes('impulse')||!!d.spendUse)&&Object.values(d.outcomes).some(o=>o.forcedMovement):!isEnemySaveSpell(d);
export const isOwnedSaveAbility=(d:SaveAbility):d is OwnedSaveAbility=>Object.hasOwn(d,'owner');
export type PlayerAbilityBinder=(actor:Combatant,state?:readonly Combatant[])=>OwnedSaveAbility|undefined;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:readonly string[])=>Object.keys(v).every(k=>keys.includes(k))&&keys.every(k=>Object.hasOwn(v,k));
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const str=(s:unknown):s is string=>typeof s==='string'&&s.trim()===s&&s.length>0;
const traits=new Set(['auditory','visual','mental','fear','concentrate','manipulate','incapacitation','magical','arcane','divine','occult','primal','emotion','fire','cold','electricity','acid','sonic','poison','air','water','earth','wood','metal','light','darkness','force','spirit','vitality','void','mindshift','psyche','psychic','disease',
 // Settled by the shared save outcome's nonlethal knockout (Daze).
 'nonlethal','impulse','kineticist','overflow',
 // Settled with the damage: the recipient's holy or unholy weakness applies.
 'holy','unholy']);
const types=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
// A final signed flat adjustment is also used for acquired Weak/Elite
// offensive abilities. The same rollFormula parser settles it before DoS.
const formula=(s:unknown)=>typeof s==='string'&&/^(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})(?:\+(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})){0,3}(?:[+-]\d{1,3})?$/.test(s.replace(/\s/g,''));
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function reviewedSaveAbilityIssue(d:SaveAbility):string|undefined{
 const raw:unknown=d;
 if(!record(raw))return 'Incomplete or unknown ability fields';
 const common=['id','source','frequency','actions','traits','save','dc','magical','target','damage','outcomes',...(Object.hasOwn(raw,'randomOutcomes')?['randomOutcomes']:[]),...(Object.hasOwn(raw,'drowns')?['drowns']:[]),...(Object.hasOwn(raw,'immunity')?['immunity']:[]),...(Object.hasOwn(raw,'timedPenalty')?['timedPenalty']:[]),...(Object.hasOwn(raw,'exposure')?['exposure']:[]),...(Object.hasOwn(raw,'excludeSourceRoot')?['excludeSourceRoot']:[]),...(Object.hasOwn(raw,'requiresVisualOrigin')?['requiresVisualOrigin']:[]),...(Object.hasOwn(raw,'excludeRecipientTrait')?['excludeRecipientTrait']:[]),...['hostileOnly',...recipientLimits,'held','leaves','costOf','toKin','onlyAgainst','kindDamage','escapeDC'].filter(k=>Object.hasOwn(raw,k))];
 if(!exact(raw,isOwnedSaveAbility(d)?[...common,'owner',...['consumeDose','consumeItem','spendUse','spendFeat','sparesTraits','countsAsSilver'].filter(k=>Object.hasOwn(raw,k)),...(Object.hasOwn(raw,'impulseJunction')?['impulseJunction']:[]),...(Object.hasOwn(raw,'metalJunctionType')?['metalJunctionType']:[]),...(Object.hasOwn(raw,'clearsArea')?['clearsArea']:[])]:[...common,'revision','fingerprint','creatureId','nativeAbility','review',...(Object.hasOwn(d,'gains')?['gains']:[]),...(Object.hasOwn(d,'authoredIndex')?['authoredIndex']:[])]))return 'Incomplete or unknown ability fields';
 if(!str(d.id)||!d.source||!str(d.source.id)||!str(d.source.name)||d.id!==d.source.id)return 'Missing source provenance';
 if(isOwnedSaveAbility(d)?d.owner!=='player'||(d.consumeDose||d.consumeItem||d.spendUse||d.id.startsWith(LENT_ACTIVITY)?d.source.kind!=='item'||d.id.startsWith(LENT_ACTIVITY)&&d.id!==LENT_ACTIVITY+d.source.origin:d.source.kind!=='feat'):!str(d.revision)||!str(d.fingerprint)||!str(d.creatureId)||d.source.kind!=='creature'||!str(d.source.origin)||d.review!=='complete')return 'Missing source provenance';
 if(Object.hasOwn(raw,'costOf')&&(isOwnedSaveAbility(d)||!str(d.costOf)||d.actions<2||d.id!==d.costOf+'@'+d.actions||isEnemySaveSpell(d)||d.authoredIndex!==undefined))return 'Unbound action cost';
 if(isOwnedSaveAbility(d)&&Object.hasOwn(raw,'clearsArea')&&(d.clearsArea!==true||!d.traits?.includes('impulse')||d.target?.kind!=='area'||d.target.shape!=='line'))return 'Invalid cleared area';
 const spendsItem=isOwnedSaveAbility(d)&&d.consumeItem!==undefined;
 if(isOwnedSaveAbility(d)&&(spendsItem||d.id.startsWith(ITEM_ACTIVITY))){const p=d.consumeItem;if(!record(p)||!exact(p,['itemId','sourceId'])||!str(p.itemId)||!str(p.sourceId)||d.id!==ITEM_ACTIVITY+p.sourceId||d.source.origin!==p.sourceId||d.consumeDose||d.frequency!=='unlimited')return 'Invalid source-owned item use';}
 const worn=isOwnedSaveAbility(d)&&d.spendUse!==undefined;
 if(isOwnedSaveAbility(d)&&Object.hasOwn(raw,'spendFeat')){const p=d.spendFeat;if(!record(p)||!exact(p,['key','seconds'])||!str(p.key)||!p.key.startsWith('feats:')||!positive(p.seconds)||p.seconds%6||d.source.kind!=='feat'||spendsItem||worn)return 'Invalid feat limit';}
 if(isOwnedSaveAbility(d)&&Object.hasOwn(raw,'sparesTraits')&&(d.target.kind!=='area'||!Array.isArray(d.sparesTraits)||!d.sparesTraits.length||!d.sparesTraits.every(str)))return 'Invalid recipient trait exclusion';
 if(isOwnedSaveAbility(d)&&(worn||d.id.startsWith(WORN_ACTIVITY))){const p=d.spendUse;if(!record(p)||!exact(p,['itemId','useId'])||!str(p.itemId)||!str(p.useId)||d.id!==WORN_ACTIVITY+p.useId||d.consumeDose||d.consumeItem||d.frequency!=='unlimited')return 'Invalid source-owned item use';}
 if(isOwnedSaveAbility(d)&&d.consumeDose){const p=d.consumeDose;if(!record(p)||!exact(p,['sourceId','applicationId','expiresAtSeconds'])||!str(p.sourceId)||!str(p.applicationId)||!Number.isSafeInteger(p.expiresAtSeconds)||p.expiresAtSeconds<0||d.frequency!=='unlimited')return 'Invalid source-owned dose consumption';}
 if(d.traits?.includes('overflow')&&(!isOwnedSaveAbility(d)||!d.traits.includes('impulse')||!d.traits.includes('kineticist')))return 'Overflow requires a reviewed owned impulse';
 if(isOwnedSaveAbility(d)&&d.impulseJunction!==undefined&&(!['fire','earth','wood','metal'].includes(d.impulseJunction)||!d.traits?.includes('impulse')||!d.traits.includes(d.impulseJunction)||d.actions<2))return 'Invalid owned impulse junction';
 if(isOwnedSaveAbility(d)&&((d.impulseJunction==='metal')!==(d.metalJunctionType!==undefined)||d.metalJunctionType!==undefined&&!metalJunctionTypes.includes(d.metalJunctionType)))return 'Invalid Metal impulse choice';
 if(!validAbilityFrequency(d.frequency)||![1,2,3].includes(d.actions)||!['fortitude','reflex','will'].includes(d.save)||!positive(d.dc)||typeof d.magical!=='boolean')return 'Unsupported resource, check or review policy';
 if(!Array.isArray(d.traits)||!d.traits.every(t=>traits.has(t)||isEnemySaveSpell(d)&&t==='cantrip')||new Set(d.traits).size!==d.traits.length)return 'Unsupported ability traits';
 if(!(isOwnedSaveAbility(d))&&(!record(d.nativeAbility)||d.nativeAbility.actions!==(d.costOf===undefined?d.actions:1)||(!isEnemySaveSpell(d)&&(d.nativeAbility.spell!==undefined||d.nativeAbility.type==='spell'))||d.nativeAbility.type==='passive'||d.nativeAbility.saveType!==undefined&&d.nativeAbility.saveType!==d.save||d.nativeAbility.dc!==undefined&&d.nativeAbility.dc!==d.dc))return 'Native ability binding mismatch';
 if(isEnemySaveSpell(d)){
  const spell=d.nativeAbility.spell,prepared=d.id.startsWith('monster-save:prepared:'),nativeFrequency=d.nativeAbility.frequency,uses=prepared&&nativeFrequency&&nativeFrequency!=='unlimited'&&nativeFrequency.kind==='scope'&&nativeFrequency.scope==='day'?nativeFrequency.limit:spell.innateUsesPerDay;
  if((prepared?(spell.isInnate!==false||spell.isCantrip||uses===undefined):!spell.isInnate)||spell.isSpellAttack||spell.saveType!==d.save||!d.magical||
    (spell.isCantrip?spell.rank!==0||uses!==undefined||!d.id.startsWith('monster-save:cantrip:'):spell.rank<1||!Number.isSafeInteger(spell.rank)||(!prepared&&!d.id.startsWith('monster-save:innate:')))||
    (uses===undefined?d.frequency!=='unlimited':d.frequency==='unlimited'||d.frequency.kind!=='scope'||d.frequency.scope!=='day'||d.frequency.limit!==uses))return 'Unsupported native enemy spell policy';
 }
 if(!(isOwnedSaveAbility(d))&&d.nativeAbility.traits!==undefined&&(!Array.isArray(d.nativeAbility.traits)||!equalJson(json([...d.nativeAbility.traits].sort()),json(d.traits.filter(t=>!d.gains?.includes(t)).sort()))))return 'Native trait binding mismatch';
 if(!isOwnedSaveAbility(d)&&d.authoredIndex!==undefined&&(!Number.isSafeInteger(d.authoredIndex)||d.authoredIndex<0||d.frequency!=='unlimited'))return 'Invalid authored occurrence policy';
 if(!record(d.target)||!positive(d.target.rangeFt))return 'Invalid target geometry';
 if(d.target.kind==='single-hostile'){if(!exact(d.target,['kind','rangeFt']))return 'Unknown direct target fields';}
 else if(d.target.kind==='multi-hostile'){if(!isEnemySaveSpell(d)||!exact(d.target,['kind','rangeFt','min','max'])||d.target.min!==1||!positive(d.target.max)||d.target.max<2||d.target.max>5)return 'Unsupported multi-hostile geometry';}
 else if(d.target.kind==='area'){
   if(!exact(d.target,['kind','shape','rangeFt','sizeFt','includeOrigin',...(Object.hasOwn(d.target,'secondRow')?['secondRow']:[])])||d.target.secondRow!==undefined&&(d.target.shape!=='line'||![1,-1].includes(d.target.secondRow))||!['burst','cone','line','emanation'].includes(d.target.shape)||!positive(d.target.sizeFt)||typeof d.target.includeOrigin!=='boolean'||d.target.shape!=='burst'&&d.target.rangeFt!==d.target.sizeFt&&!(spendsItem&&thrownEmanation(d.target)&&d.target.rangeFt>d.target.sizeFt)||['cone','line'].includes(d.target.shape)&&d.target.includeOrigin)return 'Unsupported area geometry';
 }else return 'Unsupported target kind';
 if(!Array.isArray(d.damage)||d.damage.length>8||d.damage.some(x=>!record(x)||!exact(x,['formula','type'])||!formula(x.formula)||!(types.has(x.type)||isOwnedSaveAbility(d)&&d.id===EXTRACT_ELEMENT&&x.type==='untyped'))||new Set(d.damage.map(x=>x.type)).size!==d.damage.length)return 'Unsupported damage component';
 if(Object.hasOwn(raw,'immunity')){
  const p=d.immunity;
  if(!p||!record(p)||!exact(p,['seconds','scope','degrees'])||!positive(p.seconds)||!['all-casters','same-caster'].includes(p.scope)||!Array.isArray(p.degrees)||!p.degrees.length||new Set(p.degrees).size!==p.degrees.length||p.degrees.some(x=>!['criticalSuccess','success','failure','criticalFailure'].includes(x)))return 'Invalid save immunity policy';
 }
 if(Object.hasOwn(raw,'timedPenalty')){
   const p=d.timedPenalty;
   if(isOwnedSaveAbility(d)||!p||!record(p)||!exact(p,['definition','degrees'])||!Array.isArray(p.degrees)||!p.degrees.length||
    new Set(p.degrees).size!==p.degrees.length||p.degrees.some(x=>x!=='failure'&&x!=='criticalFailure')||
    p.definition?.source?.kind!=='creature'||p.definition.members?.length!==1||!isCompiledSpeedPenaltyMember(p.definition.members[0])||
    p.definition.duration?.kind!=='origin-start-or-elapsed'||liveCompiledEffectIssue(p.definition))return 'Unsupported linked save penalty';
 }
 if(Object.hasOwn(raw,'exposure')){
  const p=d.exposure,b=p&&publishedAfflictionByItem(p.sourceItemId);
  if(isOwnedSaveAbility(d)||!p||!record(p)||!exact(p,['sourceItemId',...(Object.hasOwn(p,'anyResult')?['anyResult']:[])])||p.anyResult!==undefined&&p.anyResult!==true||!b||!('abilityItemId' in b.source||'strikes' in b.source)||b.source.rootId!==d.source.origin)return 'Unbound affliction exposure';
 }
 if((!isOwnedSaveAbility(d)&&d.drowns===true)!==Object.values(d.outcomes).some(o=>o.conditions.some(c=>c.name==='Drowning'))||Object.hasOwn(raw,'drowns')&&(isOwnedSaveAbility(d)||d.drowns!==true||d.target.kind==='multi-hostile'||d.save!=='fortitude'))return 'Invalid water in the lungs';
 if(Object.hasOwn(raw,'escapeDC')&&(isOwnedSaveAbility(d)||!Number.isSafeInteger(d.escapeDC)||d.escapeDC!<=0||!d.outcomes.failure.conditions.some(c=>c.name==='Immobilized'&&c.durationRounds===undefined)))return 'Nothing to Escape from';
 if(Object.hasOwn(raw,'onlyAgainst')&&(isOwnedSaveAbility(d)||!['holy','unholy'].includes(d.onlyAgainst?.trait??'')||!d.onlyAgainst!.conditions.length||!d.onlyAgainst!.conditions.every(validSpellOutcomeCondition)||!d.onlyAgainst!.traits.length||!d.onlyAgainst!.traits.every(str)))return 'Invalid added condition';
 if(Object.hasOwn(raw,'kindDamage')){const k=d.kindDamage;if(!worn||!record(k)||!exact(k,['trait','damage'])||!/^[a-z][a-z-]*$/.test(k.trait)||!Array.isArray(k.damage)||!k.damage.length||!k.damage.every(p=>record(p)&&exact(p,['formula','type'])&&formula(p.formula)&&types.has(p.type)))return 'Invalid damage against a kind of creature';}
 if(Object.hasOwn(raw,'toKin')&&(isOwnedSaveAbility(d)||d.toKin!==true||d.target.kind!=='area'||d.target.shape!=='line'||!str(d.source.origin)))return 'Unbound line to its kin';
 if(Object.hasOwn(raw,'excludeSourceRoot')&&(isOwnedSaveAbility(d)||d.target.kind!=='area'||!str(d.excludeSourceRoot)||d.excludeSourceRoot!==d.source.origin))return 'Unbound species exclusion';
 if(Object.hasOwn(raw,'requiresVisualOrigin')&&(isOwnedSaveAbility(d)&&!worn||d.requiresVisualOrigin!==true||d.target.kind!=='area'||!d.traits.includes('visual')))return 'Invalid visual recipient requirement';
 if(Object.hasOwn(raw,'excludeRecipientTrait')&&(isOwnedSaveAbility(d)||d.target.kind!=='area'||!str(d.excludeRecipientTrait)||!(/^[a-z][a-z-]*$/).test(d.excludeRecipientTrait)))return 'Invalid recipient trait exclusion';
 if(d.traits.includes('holy')&&d.traits.includes('unholy'))return 'Contradictory sanctification';
 if(Object.hasOwn(raw,'hostileOnly')&&(isOwnedSaveAbility(d)&&!worn&&d.source.kind!=='feat'||d.hostileOnly!==true||d.target.kind!=='area'))return 'Invalid enemy-only area';
 for(const limit of recipientLimits)if(Object.hasOwn(raw,limit)&&(isOwnedSaveAbility(d)&&!((spendsItem||worn)&&limit==='livingOnly')||d[limit]!==true||d.target.kind!=='area'&&!(limit==='livingOnly'&&d.held)))return 'Invalid recipient limit';
 if(Object.hasOwn(raw,'held')&&(isOwnedSaveAbility(d)||isEnemySaveSpell(d)||!['grabbed','hold'].includes(d.held!)||d.sharesSpace||(d.target.kind==='area'?d.target.shape!=='emanation'||d.target.includeOrigin:d.target.kind!=='single-hostile')))return 'Invalid held recipients';
 if(Object.hasOwn(raw,'leaves')&&(isOwnedSaveAbility(d)&&!spendsItem&&!d.traits.includes('impulse')||isEnemySaveSpell(d)||d.target.kind!=='area'||d.held||d.sharesSpace||!record(d.leaves)||!exact(d.leaves,['terrain','rounds'])||!['concealment','difficult'].includes(d.leaves.terrain)||(d.leaves.rounds==='recharge'?d.frequency==='unlimited'||d.frequency.kind!=='recharge'||d.frequency.clock!=='round':!positive(d.leaves.rounds)||d.leaves.rounds>(spendsItem?600:10))))return 'Invalid lingering area';
 if(Object.hasOwn(raw,'sharesSpace')&&(d.target.kind!=='area'||d.target.shape!=='emanation'||d.target.sizeFt!==5||d.target.includeOrigin))return 'Invalid own-space area';
 if(d.randomOutcomes!==undefined&&(isEnemySaveSpell(d)||!Array.isArray(d.randomOutcomes)||![2,4,6,8,10,12,20].includes(d.randomOutcomes.length)||d.randomOutcomes.some(t=>validateExplicitSaveOutcomes(t)||Object.values(t as SpellSaveOutcomes).some(o=>o.damageMultiplier!==0||o.persistent?.length))))return 'Invalid random save outcome tables';
 const outcomeIssue=validateExplicitSaveOutcomes(settleOutcomeDurations(d.outcomes,()=>1),undefined,saveAbilityMayMove(d));
 if(outcomeIssue)return outcomeIssue;
 if(!d.damage.length&&Object.values(d.outcomes).some(o=>o.damageMultiplier!==0))return 'Missing outcome damage';
}
