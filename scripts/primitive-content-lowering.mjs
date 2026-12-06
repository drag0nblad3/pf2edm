// Review-only composition vocabulary, keyed to the master mechanical inventory.
// No handler dispatch or Foundry evaluation. Raw fields are evidence, not commands.
import {descriptionHints} from './foundry-spell-compiler.mjs';
const own=(x,k)=>Object.hasOwn(x??{},k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const sorted=x=>[...new Set(x)].sort();
const families={
 FlatModifier:['effect.check-modifier','modifier.typed-stacking'],
 AdjustModifier:['composition.check-adjustment','modifier.typed-stacking'],
 AdjustDegreeOfSuccess:['check.degree-adjustment'],
 RollTwice:['check.fortune-misfortune'], SubstituteRoll:['check.roll','check.fortune-misfortune'],
 RollOption:['composition.roll-option'], ActiveEffectLike:['composition.derived-mutation'],
 ItemAlteration:['composition.item-mutation'], GrantItem:['composition.grant','composition.source-reference'],
 Aura:['effect.aura','composition.zone','composition.event-trigger','composition.target-history','effect.duration'],
 ChoiceSet:['composition.choice'], DamageDice:['composition.damage-adjustment','damage.weapon'],
 DamageAlteration:['composition.damage-adjustment'], MultipleAttackPenalty:['attack.map'],
 TempHP:['damage.temporary-hp'], FastHealing:['vitality.healing','composition.event-trigger'],
 LoseHitPoints:['vitality.damage'], SpecialResource:['resource.cost','resource.recovery','composition.counter'],
 EphemeralEffect:['composition.source-reference','composition.event-trigger'],
 Resistance:['damage.iwr'], Weakness:['damage.iwr'], Immunity:['damage.iwr'],
 BaseSpeed:['movement.ground-plan','composition.derived-mutation'], Sense:['sense.precise-imprecise'],
 CreatureSize:['movement.footprint','target.reach'], DexterityModifierCap:['equipment.armor-penalty'],
 MartialProficiency:['modifier.proficiency'], Strike:['action.strike'],
 BattleForm:['composition.transform'], TokenImage:['composition.transform'],
 TokenLight:['sense.illumination'], TokenMark:['composition.instance-state'],
 ItemBonus:['modifier.typed-stacking'], Note:['composition.prose-review'],
 CriticalSpecialization:['composition.event-trigger','composition.branch'],
 RollNote:['composition.prose-review'], WeaponPotency:['modifier.typed-stacking'],
 AdjustStrike:['composition.item-mutation','action.strike']
};
export function selectContent(r){
 // Include every embedded ability/strike/spell/effect and all root feats,
 // actions, effect records and active equipment. Actor roots are included if
 // they have their own declarative rules; ordinary inventory is not an ability.
 const s=r.system??{};
 return ['spell','action','feat','effect','condition','melee','ability','affliction'].includes(r.type)
  || (r.parentId&&r.type==='weapon')
  || nonempty(s.actionType?.value)||own(s,'actions')||Array.isArray(s.rules)&&s.rules.length>0
  || /\bactivat(?:e|ion)\b/i.test(s.description?.value??'')&&['equipment','consumable','weapon','armor','shield','treasure'].includes(r.type)
  || ['bestiary-ability-glossary-srd','bestiary-family-ability-glossary','familiar-abilities'].includes(r.pack);
}
export function lowerContent(r,spell,resolveRef){
 const s=r.system??{},needs=new Set(),blockers=new Set(),operations=[],hints=descriptionHints(s.description?.value);
 const add=(primitive,input,evidence,status='structured-candidate')=>{
  needs.add(primitive);operations.push({primitive,input,evidence,status});
 };
 const require=(...ids)=>ids.forEach(id=>needs.add(id));
 const inspect=(primitive,input,evidence)=>add(primitive,input,evidence,'review-required');
 // Source-owned operations have no executable authority. Context/ownership,
 // predicate, timing, and numeric binding must be resolved by the native engine.
 if(r.type==='spell')require('spell.cast','resource.cost','composition.rank-mode');
 if(nonempty(s.actionType?.value)||own(s,'actions')||nonempty(s.time?.value)){
  const action=s.actionType?.value, cost=s.actions?.value??s.time?.value;
  inspect('resource.cost',{actionType:action??null,cost:cost??null},'system.actionType/actions/time');
  if(action==='reaction'||cost==='reaction')require('action.reaction-window','composition.event-trigger');
  if(nonempty(cost)&&! /^[123]$/.test(cost))require('composition.time-cost');
 }
 for(const [field,primitive] of [['target','composition.target-eligibility'],['range','target.reach'],['area','target.area'],['duration','effect.duration'],['heightening','composition.rank-mode'],['overlays','composition.rank-mode'],['requirements','composition.predicate'],['cost','resource.cost'],['frequency','resource.frequency'],['trigger','composition.event-trigger']]){
  const value=s[field];if(value==null||value===''||obj(value)&&Object.keys(value).length===1&&Object.values(value)[0]==='')continue;
  inspect(primitive,value,'system.'+field);
 }
 if(s.duration?.sustained){require('action.sustain','effect.sustain-clock','composition.instance-state');}
 if(s.counteraction===true)require('effect.counteract');
 if(s.defense?.save){inspect('check.roll',s.defense.save,'system.defense.save');require('check.dc','check.degree','composition.branch');if(s.defense.save.basic)require('damage.basic-save');}
 if(s.defense?.passive||s.traits?.value?.includes('attack'))require('check.roll','check.degree','attack.map');
 if(s.traits?.value?.includes('incapacitation'))require('spell.incapacitation','check.degree-adjustment');
 for(const [key,d] of Object.entries(s.damage??s.damageRolls??{})){
  if(!obj(d)){blockers.add('unrecognized-damage:'+key);continue;}
  const kinds=d.kinds??['damage'];
  for(const kind of kinds){
   if(kind==='healing')inspect('vitality.healing',d,'system.damage.'+key);
   else if(kind==='damage')inspect('damage.combat-application',d,'system.damage.'+key);
   else blockers.add('unknown-damage-kind:'+kind);
  }
  require('composition.value-binding');
  if(d.category==='persistent')require('damage.persistent-apply','damage.persistent-tick','damage.persistent-recovery');
  if(d.category==='splash')require('damage.splash');
 }
 for(const [i,raw] of (s.rules??[]).entries()){
  if(raw?.ignored===true)continue;
  const key=raw?.key,ids=typeof key==='string'&&own(families,key)?families[key]:null;
  if(!ids){inspect('composition.unknown-rule',raw,'system.rules.'+i);blockers.add('unmapped-rule:'+String(key));continue;}
  require(...ids,'composition.instance-state');
  if(own(raw,'predicate'))require('composition.predicate');
  // Multi-primitive families are an unresolved bundle, not multiple duplicated mutations.
  add(ids[0],{family:key,fields:raw,alsoRequires:ids.slice(1)},'system.rules.'+i,'review-required');
  blockers.add('rule-family-binding-review:'+key);
 }
 for(const ref of hints.references){
  const resolved=resolveRef(ref.reference);
  inspect('composition.source-reference',{...ref,...resolved},'description.UUID');
  if(resolved.status!=='exact-source')blockers.add('reference:'+resolved.status);
 }
 for(const roll of hints.rolls){
  const id={Damage:'damage.combat-application',Check:'check.roll',Template:'target.area'}[roll.kind];
  inspect(id,roll,'description.inline-helper');require('composition.value-binding');
 }
 for(const action of hints.actions)inspect('action.subordinate',action,'description.action-link');
 if(hints.outcomes.length)require('composition.branch','check.degree');
 // Prose indicators are intentionally hypotheses, NOT instruction lowering.
 const prose=(s.description?.value??'').replace(/<[^>]*>/g,' ');
 const signals=[
  [/\b(?:teleport|teleports|teleportation)\b/i,'composition.teleport'],
  [/\b(?:summon|summons|summoned|minion)\b/i,'composition.spawn'],
  [/\b(?:polymorph|transform|battle form)\b/i,'composition.transform'],
  [/\b(?:persistent damage|persistent [a-z]+ damage)\b/i,'damage.persistent-apply'],
  [/\b(?:counteract|counteracts)\b/i,'effect.counteract'],
  [/\b(?:immune for|temporary immunity|temporarily immune)\b/i,'composition.immunity-window'],
  [/\b(?:aura|enters the area|leaves the area)\b/i,'composition.zone'],
  [/\b(?:start of|end of|each round|each turn|when a creature)\b/i,'composition.event-trigger'],
  [/\b(?:affliction|onset|stage [1-9])\b/i,'affliction.stage'],
  [/\b(?:push|pull|forced movement)\b/i,'movement.forced'],
  [/\b(?:difficult terrain|greater difficult terrain)\b/i,'movement.difficult-terrain'],
  [/\b(?:can.t use|cannot use|can.t take|cannot take)\b/i,'composition.action-restriction'],
  [/\b(?:Sustain|Sustained)\b/i,'action.sustain'],
  [/\b(?:temporary Hit Points|temporary HP)\b/i,'damage.temporary-hp'],
  [/\b(?:create|destroy|consume) (?:an? |the )?item\b/i,'composition.inventory-mutation']
 ];
 for(const [re,id] of signals){const m=re.exec(prose);if(m)add(id,{matched:m[0]},'description.prose-signal','hypothesis');}
 if(prose.trim()){require('composition.prose-review');blockers.add('complete-prose-review');}
 const profiles=(spell?.rows??[]).map(row=>{
  const v=row.variant,required=new Set(),steps=[];
  const step=(primitive,input)=>{required.add(primitive);steps.push({primitive,input});};
  if(v){
   step('resource.cost',{actions:v.actions});
   step('composition.target-eligibility',{targetType:v.targetType,rangeFt:v.rangeFt,areaRadiusFt:v.areaRadiusFt,targetCount:v.targetCount});
   if(v.areaRadiusFt)required.add('target.area');
   if(v.saveType){
    step('check.roll',{kind:'save',statistic:v.saveType});required.add('check.degree');
    const branches={};
    for(const [degree,outcome] of Object.entries(v.saveOutcomes??{})){
     const branch=[];
     if(v.damageComponents?.length){branch.push({primitive:'damage.combat-application',input:{components:v.damageComponents,multiplier:outcome.damageMultiplier}});required.add('damage.combat-application');}
     for(const c of outcome.conditions??[]){branch.push({primitive:'condition.apply',input:c});required.add('condition.apply');}
     branches[degree]=branch;
    }
    step('composition.branch',{on:'defender-degree',branches});
   }else{
    if(v.isSpellAttack){step('check.roll',{kind:'spell-attack'});required.add('check.degree');required.add('damage.critical');}
    if(v.damageComponents?.length)step('damage.combat-application',{components:v.damageComponents,gate:v.isSpellAttack?'attack-degree':'review'});
    if(v.healFormula)step('vitality.healing',{formula:v.healFormula});
   }
   required.add('composition.sequence');required.add('composition.target-fanout');
   if(v.damageComponents?.length)required.add('composition.shared-roll');
  }
  require(...required);
  for(const b of row.blockers??[])blockers.add('spell-compiler:'+b);
  return {rank:row.rank,overlayId:row.overlayId,status:v?'structured-candidate':'blocked',steps,requirements:sorted(required),blockers:row.blockers??[],targetReview:row.targetReview??null};
 });
 if(spell){for(const l of spell.effectLinks??[])inspect('composition.source-reference',l,'spell-compiler.effect-link');}
 if(!operations.length&&!profiles.length)blockers.add('no-translated-mechanics');
 // No inference that review-free text means a complete action.
 blockers.add('source-and-runtime-review-required');
 return {id:r.id,name:r.name,pack:r.pack,type:r.type,parentId:r.parentId??null,level:s.level?.value??null,
  status:'review-required',requirements:sorted(needs),operations,profiles,blockers:sorted(blockers)};
}
