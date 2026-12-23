import type {Combatant,ConditionInstance,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import type {Json,RuleSource} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import {findCompiledEntry} from '../imports/compiledEntries';
import {canPlaceFootprint,getTileElevationFt,nearestLegalAnchor} from '../combat/gridGeometry';
import {resizeAnchor,type SizeGeometry} from '../combat/sizeEffects';
import {compiledMutagen} from '../effects/compiledMutagens';
import {resolveSpellDC} from './spellChecks';
import {grantCombatTemporaryHp} from './combatTemporaryHp';

/** Battle forms, as `scripts/entry-battle-form.ts` compiled them. */
interface FormStrike {readonly name:string;readonly ability:'str'|'dex';readonly attack:number;readonly dice:number;readonly die:number;readonly bonus:number;readonly type:string;readonly traits:readonly string[];readonly reachFt?:number;readonly rangeFt?:number;readonly rangeMaxFt?:number;readonly group:WeaponAttack['group'];readonly category:NonNullable<WeaponAttack['weaponCategory']>;readonly material?:string;
 readonly extra?:readonly {readonly formula:string;readonly type:string;readonly category?:'persistent'|'precision';readonly critical?:true}[]}
interface FormDefense {readonly type:string;readonly value:number;readonly exceptions?:readonly string[]}
interface FormRank {readonly rank:number;readonly ac:number;readonly temporaryHp:number;readonly size:NonNullable<Combatant['size']>;readonly speeds:Readonly<Partial<Record<'land'|'fly'|'climb'|'swim'|'burrow',number>>>;readonly skills:Readonly<Partial<Record<'acrobatics'|'athletics'|'stealth',number>>>;readonly fixedSkills?:readonly string[];readonly strikes:readonly FormStrike[];readonly resistances?:readonly FormDefense[];readonly weaknesses?:readonly FormDefense[];readonly breath?:FormBreath}
interface FormBreath {readonly name:string;readonly actions:number;readonly shape:'cone'|'line';readonly feet:number;readonly dice:string;readonly type:string;readonly save:'fortitude'|'reflex'|'will';readonly traits:readonly string[];readonly recharge:string}
interface Form {readonly matched?:{readonly tradition:string;readonly resistances:readonly FormDefense[]};readonly key:string;readonly name:string;readonly traits:readonly string[];readonly hands:boolean;readonly senses:Readonly<Record<string,number>>;readonly ranks:readonly FormRank[]}
/** What the form replaced, put back when the form ends. */
type Replaced=Pick<Combatant,typeof replaced[number]>;
const replaced=['ac','armorClassBasis','speedFt','alternateSpeeds','size','spaceSquares','traits','vision','senseRanges','weapons','skills','resistances','weaknesses','shield','shieldHeld','freeHands','heldWeaponHands','nativeClassLandSpeed','armorCheck'] as const;
export interface BattleFormState {readonly sourceId:string;readonly form:string;readonly rank:number;readonly applicationId:string;readonly hands:boolean;/** Skills that use the form's own modifier. */readonly skills:readonly string[];/** The caster entry it was cast from, whose spell DC its breath uses. */readonly casterIndex?:number;/** Cast from the form's own tradition, which adds resistances. */readonly matched?:true;readonly materialResistances?:readonly {type:string;value:number;exceptMaterials:readonly string[]}[];readonly before:Replaced}

const formsOf=(sourceId:string|undefined)=>{
 const action=findCompiledEntry(sourceId)?.actions[0],effect=action?.effects[0];
 return action&&effect?.type==='spell.battle-form'?{action,...effect.data as Json as unknown as {seconds:number;forms:readonly Form[]}}:undefined;
};
export const isBattleFormSpell=(spell:Partial<Pick<SpellEntry,'publishedSpellSourceId'|'ruleStatus'>>):boolean=>spell.ruleStatus!=='custom'&&!!formsOf(spell.publishedSpellSourceId);
/** The forms a caster picks from. A spell with one form asks nothing. */
export function battleFormChoices(spell:Partial<Pick<SpellEntry,'publishedSpellSourceId'|'ruleStatus'>>):{key:string;sourceLabel:string}[]|undefined{
 const forms=isBattleFormSpell(spell)?formsOf(spell.publishedSpellSourceId)!.forms:[];
 return forms.length>1?forms.map(f=>({key:f.key,sourceLabel:f.name})):undefined;
}
export interface BattleFormCast {readonly source:RuleSource;readonly form:Form;readonly at:FormRank;readonly rank:number;readonly casterIndex?:number;readonly condition:ConditionInstance}
/** The form a cast takes, or undefined when the choice is missing or not its own. */
export function battleFormCast(spell:SpellEntry,caster:Combatant,rank:number,choice:string|undefined,casterIndex?:number):BattleFormCast|undefined{
 const data=formsOf(spell.publishedSpellSourceId);
 if(!data||spell.name!==data.action.source.name||spell.manualOnly||spell.actions!==data.action.costs[0].amount||spell.targetType!=='self'||spell.rangeFt!==0)return;
 const form=data.forms.length===1?choice===undefined?data.forms[0]:undefined:data.forms.find(f=>f.key===choice),at=form?.ranks.filter(r=>r.rank<=rank).at(-1);
 // A breath needs the spell DC of the entry it was cast from.
 if(at?.breath&&(casterIndex===undefined||!caster.spellcasters?.[casterIndex]))return;
 return form&&at?{source:data.action.source,form,at,rank,...(casterIndex===undefined?{}:{casterIndex}),condition:{name:'Battle Form',note:form.name,sourceId:caster.id,durationRounds:data.seconds/6,expiresOnId:caster.id,expiresAt:'start',dismissibleBy:'source'}}:undefined;
}
/** Another polymorph on the same creature would have to be counteracted first. */
const polymorphs=new Set(['Battle Form','Enlarged','Shrunken','Pest Form','Mortal Shape','Phantom Visage','Oni Form']);
export function polymorphed(actor:Pick<Combatant,'conditions'|'battleForm'|'creatureForm'|'beastkinForm'>):boolean{
 return !!actor.battleForm||actor.beastkinForm==='hybrid'||actor.conditions.some(c=>c.sizeChange||polymorphs.has(c.name)||compiledMutagen(c.sourceId)?.family==='bestial');
}
export function battleFormIssue(state:readonly Combatant[],caster:Combatant,cast:BattleFormCast,geometry:SizeGeometry):string|undefined{
 if(polymorphed(caster))return 'Another polymorph effect must be counteracted first';
 if(caster.mountedOnId||caster.mountedRiderId)return 'Dismount before changing form';
 return resizeAnchor(caster,cast.at.size,undefined,state,geometry)?undefined:'Not enough space to expand into the battle form';
}

/** An unarmed attack the creature has of its own, if it is better than the form's. */
function ownAttack(actor:Combatant,ability:'str'|'dex'):number{
 const scores=actor.playerAttributes??actor.enemyAttributes;
 return Math.max(-Infinity,...actor.weapons.filter(w=>!w.isRanged&&w.traits.some(t=>t.toLowerCase()==='unarmed')&&!w.requiresStance&&!w.requiresBeastkinHybrid&&!w.bestialRageAttack).flatMap(w=>{
  const by=w.attackAttribute??'str';
  if(by===ability)return [w.attackBonus];
  const from=scores?.[by],to=scores?.[ability];
  return from===undefined||to===undefined?[]:[w.attackBonus-from+to];
 }));
}
const prefix='battle-form:';
export const isBattleFormWeapon=(w:Pick<WeaponAttack,'id'>):boolean=>w.id.startsWith(prefix);
/** One of the Strikes the creature's current form gives it. */
export const ownedFormStrike=(actor:Pick<Combatant,'battleForm'|'weapons'>,w:Pick<WeaponAttack,'id'>):boolean=>!!actor.battleForm&&isBattleFormWeapon(w)&&actor.weapons.some(own=>own.id===w.id);
function weaponsOf(actor:Combatant,form:Form,at:FormRank):WeaponAttack[]{
 return at.strikes.map((s,i)=>{
  // Only persistent damage prints a critical hit of its own.
  const critical=s.extra?.find(x=>x.critical),extra=(s.extra??[]).filter(x=>!x.critical).map(({formula,type,category})=>({formula,type,...(category?{category}:{})}));
  return {id:prefix+form.key+':'+i,name:s.name,group:s.group,weaponCategory:s.category,attackAttribute:s.ability,attackBonus:Math.max(s.attack,ownAttack(actor,s.ability)),
   striking:0,damageDice:s.dice,damageDie:s.die,damageBonus:s.bonus,damageType:s.type,propertyRunes:[],damageSourceInventory:{materials:s.material?[s.material]:[],propertyRunesKnown:true},
   ...(extra.length?{damageComponents:[{formula:s.dice+'d'+s.die+(s.bonus?'+'+s.bonus:''),type:s.type},...extra]}:{}),...(critical?{critPersistentDamage:{formula:critical.formula,type:critical.type}}:{}),
   isRanged:s.rangeFt!==undefined,...(s.rangeFt===undefined?{}:{rangeIncrementFt:s.rangeFt}),reachFt:s.reachFt??5,reload:0,loaded:true,handsRequired:0,attackHands:0,
   // Any Strikes granted by a polymorph effect are magical.
   traits:[...new Set(['unarmed','magical',...s.traits.filter(t=>t!=='propulsive'&&!t.startsWith('thrown')),...(s.rangeMaxFt?['range-'+s.rangeMaxFt]:[])])]} satisfies WeaponAttack;
 });
}
/** The statistics a creature has in the form, in place of its own. Gear is absorbed. */
function statisticsIn(actor:Combatant,form:Form,at:FormRank,matched:boolean):{statistics:Replaced;skills:string[];materialResistances?:BattleFormState['materialResistances']}{
 const better=Object.entries(at.skills).filter(([k,v])=>at.fixedSkills?.includes(k)||v>(actor.skills[k as 'athletics']??0));
 const {land,/** Read from the form itself by the burrow owner. */burrow:_burrow,...other}=at.speeds,sight=form.senses.darkvision!==undefined||actor.vision==='darkvision'?'darkvision':form.senses['low-light-vision']!==undefined||actor.vision==='low-light'?'low-light':actor.vision;
 const ranges={...actor.senseRanges};for(const [k,v] of Object.entries(form.senses))if(v)ranges[k as 'scent']=Math.max(v,ranges[k as 'scent']??0);
 const resists=[...(at.resistances??[]),...(matched?form.matched?.resistances??[]:[])],except=resists.flatMap(d=>d.exceptions?[{type:d.type,value:d.value,exceptMaterials:d.exceptions}]:[]);
 return {skills:better.map(([k])=>k),...(except.length?{materialResistances:except}:{}),statistics:{
  ac:at.ac+actor.level,armorClassBasis:undefined,armorCheck:undefined,speedFt:land??0,nativeClassLandSpeed:undefined,alternateSpeeds:other,size:at.size,spaceSquares:undefined,
  traits:[...new Set([...(actor.traits??[]),...form.traits])],vision:sight,senseRanges:ranges,weapons:weaponsOf(actor,form,at),skills:{...actor.skills,...Object.fromEntries(better)},
  resistances:[...(actor.resistances??[]),...resists.filter(d=>!d.exceptions)],weaknesses:[...(actor.weaknesses??[]),...(at.weaknesses??[])],
  shield:undefined,shieldHeld:undefined,heldWeaponHands:undefined,freeHands:form.hands?2:0}};
}
/** Become the form: its statistics replace the creature's until its condition ends. */
export function enterBattleForm(state:readonly Combatant[],casterId:string,cast:BattleFormCast,condition:ConditionInstance,geometry:SizeGeometry):Combatant[]{
 const actor=state.find(c=>c.id===casterId),place=actor&&resizeAnchor(actor,cast.at.size,undefined,state,geometry);
 if(!actor||!place||battleFormIssue(state,actor,cast,geometry)||!condition.applicationId)throw Error('Battle form unavailable');
 const {form,at,casterIndex}=cast,matched=casterIndex!==undefined&&!!form.matched&&actor.spellcasters?.[casterIndex]?.tradition===form.matched.tradition,{statistics,...kept}=statisticsIn(actor,form,at,matched);
 const before=Object.fromEntries(replaced.filter(k=>actor[k]!==undefined).map(k=>[k,actor[k]])) as unknown as Replaced;
 const next:Combatant={...actor,...place,...statistics,zFt:actor.zFt+getTileElevationFt(place.x,place.y,geometry.tileMap)-getTileElevationFt(actor.x,actor.y,geometry.tileMap),
  conditions:[...actor.conditions.filter(c=>c.name!=='Shield Raised'),condition],
  battleForm:{sourceId:cast.source.id,form:form.key,rank:cast.rank,applicationId:condition.applicationId,hands:form.hands,...(at.breath?{casterIndex}:{}),...(matched?{matched:true as const}:{}),...kept,before}};
 return state.map(c=>c.id!==casterId?c:at.temporaryHp?grantCombatTemporaryHp(next,at.temporaryHp,prefix+condition.applicationId,at.temporaryHp>next.tempHp,{name:condition.name,sourceId:condition.sourceId,applicationId:condition.applicationId}):next);
}
/** The creature with its own statistics, for whatever compares it with its sheet. */
export function beforeBattleForm<T extends Combatant>(actor:T):T{
 const form=actor.battleForm;
 return form?reconcileBattleForm({...actor,conditions:actor.conditions.filter(c=>c.applicationId!==form.applicationId)}):actor;
}
/** A saved form must be the one its spell gives this creature. */
export function battleFormCheckpointIssue(actor:Combatant):string|undefined{
 const saved=actor.battleForm,marks=actor.conditions.filter(c=>c.name==='Battle Form');
 if(!saved)return marks.length?'Battle Form condition without a form':undefined;
 const form=formsOf(saved.sourceId)?.forms.find(f=>f.key===saved.form),at=form?.ranks.filter(r=>r.rank<=saved.rank).at(-1);
 if(!form||!at||!saved.before||marks.length!==1||marks[0].applicationId!==saved.applicationId||(saved.casterIndex!==undefined)!==!!at.breath||at.breath&&!actor.spellcasters?.[saved.casterIndex!]||saved.matched&&actor.spellcasters?.[saved.casterIndex!]?.tradition!==form.matched?.tradition)return 'Battle form differs from its spell';
 if(actor.burrowDepthFt!==undefined&&!at.speeds.burrow)return 'This battle form cannot burrow';
 const {statistics,...kept}=statisticsIn(beforeBattleForm(actor),form,at,saved.matched===true),plain=(v:unknown)=>JSON.stringify(v);
 return saved.hands!==form.hands||plain(saved.skills)!==plain(kept.skills)||plain(saved.materialResistances)!==plain(kept.materialResistances)||replaced.some(k=>plain(actor[k])!==plain(statistics[k]))?'Battle form differs from its spell':undefined;
}
/** Every condition boundary calls this; the form ends with its condition. */
export function reconcileBattleForm<T extends Partial<Pick<Combatant,'battleForm'|'conditions'|'burrowDepthFt'>>>(actor:T):T{
 const form=actor.battleForm;
 if(!form||actor.conditions?.some(c=>c.name==='Battle Form'&&c.applicationId===form.applicationId))return actor;
 return {...actor,...Object.fromEntries(replaced.map(k=>[k,form.before[k]])),battleForm:undefined,/** Without the form's burrow Speed the creature surfaces. */burrowDepthFt:undefined};
}
/** A creature that grows back may no longer fit where it stood. */
export function settleRestoredSpace(before:Combatant,after:Combatant,state:readonly Combatant[],geometry?:SizeGeometry):Combatant{
 if(!before.battleForm||after.battleForm||after.defeated||!geometry||canPlaceFootprint(after,geometry.encounter,geometry.tileMap,state))return after;
 const place=resizeAnchor({...after,size:before.size,spaceSquares:before.spaceSquares},after.size,after.spaceSquares,state,geometry)??nearestLegalAnchor(after,geometry.encounter,geometry.tileMap,state);
 return place?{...after,...place,zFt:after.zFt+getTileElevationFt(place.x,place.y,geometry.tileMap)-getTileElevationFt(after.x,after.y,geometry.tileMap)}:after;
}
/** Only circumstance and status bonuses, and penalties, adjust a form's own statistics. */
export const formModifiers=<T extends NumericModifier>(actor:Pick<Combatant,'battleForm'>|null|undefined,candidates:readonly T[]):T[]=>actor?.battleForm?candidates.filter(m=>m.value<0||m.type==='status'||m.type==='circumstance'):[...candidates];
/** The attacker as a form's Strike sees them: its listed damage takes no class, ancestry or item extras. */
export function formAttacker(actor:Combatant,weapon:WeaponAttack):Combatant{
 return actor.battleForm&&isBattleFormWeapon(weapon)?{...actor,feats:[],className:undefined,playerSubclass:undefined,playerSpecials:undefined,playerAncestry:undefined,playerHeritage:undefined,rangerEdge:undefined,sneakAttackDice:0,wornSkillState:undefined,
  conditions:actor.conditions.filter(c=>c.name!=='Raging')}:actor;
}
/** Gear melds into the form: nothing worn or held can be used or activated. */
export const gearAbsorbed=(actor:Pick<Combatant,'battleForm'>|undefined):boolean=>!!actor?.battleForm;
/** What a battle form cannot do at all. */
export function battleFormRestriction(actor:Partial<Pick<Combatant,'battleForm'>>,action:{readonly traits?:readonly string[]}):string|undefined{
 if(!actor.battleForm)return;
 const traits=(action.traits??[]).map(t=>t.toLowerCase());
 if(traits.includes('polymorph'))return 'A battle form must end before another shape';
 if(traits.includes('linguistic'))return 'A battle form cannot speak';
 if(traits.includes('manipulate')&&!actor.battleForm.hands)return 'This battle form has no hands';
}
/** What the creature's current form lists at the rank it was cast. */
export const battleFormRank=(actor:Pick<Combatant,'battleForm'>)=>{const saved=actor.battleForm;return formsOf(saved?.sourceId)?.forms.find(f=>f.key===saved!.form)?.ranks.filter(r=>r.rank<=saved!.rank).at(-1);};
const basic=(damageMultiplier:0|0.5|1|2)=>({damageMultiplier,conditions:[]});
/** The breath of the creature's form, with its own spell DC as it is now. */
export function battleFormBreath(actor:Combatant){
 const saved=actor.battleForm,breath=battleFormRank(actor)?.breath,sc=saved?.casterIndex===undefined?undefined:actor.spellcasters?.[saved.casterIndex];
 if(!saved||!breath||!sc)return;
 const sides:4|6|undefined=breath.recharge==='1d4'?4:breath.recharge==='1d6'?6:undefined;
 return sides?{sourceId:saved.sourceId,name:breath.name,activity:{actions:breath.actions as 1|2|3,traits:[...breath.traits],save:breath.save,dc:resolveSpellDC(actor,sc.spellDC,sc.ability).total,magical:true,
  target:{kind:'area' as const,shape:breath.shape,rangeFt:breath.feet,sizeFt:breath.feet,includeOrigin:false},damage:[{formula:breath.dice,type:breath.type}],
  frequency:{kind:'recharge' as const,clock:'round' as const,delay:{kind:'die' as const,sides}},outcomes:{criticalSuccess:basic(0),success:basic(0.5),failure:basic(1),criticalFailure:basic(2)}}}:undefined;
}
