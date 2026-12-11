import type {SpellEntry,SpellSaveOutcomes,ConditionName} from '../../types/pf2e';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import {isRecord} from '../rules/core/predicates';
import {primitiveProgramChoices,primitiveRankTargetMaximum} from '../rules/core/primitiveSpellProgramChoice.mjs';
import programs from '../../data/compendium/primitive-spell-actions.json';
/** A grouped attack is native-only until its full degree/packet behavior is
 * available in every fallback. Do not convert it to a single legacy packet. */
export function isPrimitiveGroupedAttack(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(step=>isRecord(step)&&step.primitive==='composition.branch'&&isRecord(step.input)&&isRecord(step.input.branches)&&Object.values(step.input.branches).some(branch=>Array.isArray(branch)&&branch.some(leaf=>isRecord(leaf)&&leaf.primitive==='damage.combat-application'&&isRecord(leaf.input)&&Array.isArray(leaf.input.packets))));
}
/** Native-only when displacement cannot be guaranteed by a fallback route. */
export function hasPrimitiveForcedMovement(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(step=>isRecord(step)&&(step.primitive==='movement.forced'||step.primitive==='composition.branch'&&isRecord(step.input)&&(hasPrimitiveForcedMovement(step.input.then)||isRecord(step.input.branches)&&Object.values(step.input.branches).some(hasPrimitiveForcedMovement))));
}
export function hasPrimitiveTemporaryHp(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&(s.primitive==='vitality.temporary-hp'||s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveTemporaryHp(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveTemporaryHp))));
}
export function hasPrimitiveTimedDefense(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&s.primitive==='effect.damage-defense');
}
export function hasPrimitiveRecurringHealing(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&(s.primitive==='effect.recurring-healing'||s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveRecurringHealing(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveRecurringHealing))));
}
/** Linked recovery and explicit recipient boundaries are native-owned. */
export function hasPrimitiveOwnedConditionTiming(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&(s.primitive==='condition.apply'&&isRecord(s.input)&&(s.input.lifetimeBinding!==undefined||isRecord(s.input.duration)&&s.input.duration.boundary!==undefined)||s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveOwnedConditionTiming(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveOwnedConditionTiming))));
}
function projectConditionTiming(d:unknown):Pick<import('../../types/pf2e').SpellSaveOutcomeCondition,'durationRounds'|'expiresOn'|'expiresAt'>|undefined{
 if(d===undefined)return {};
 if(!isRecord(d))return;
 if(d.unit==='round'&&typeof d.value==='number'&&Number.isSafeInteger(d.value)&&d.value>0&&Object.keys(d).length===2)return {durationRounds:d.value,expiresOn:'caster',expiresAt:'start'};
 if(d.turn==='next'&&Object.keys(d).length===3&&(d.owner==='origin'||d.owner==='recipient')&&(d.boundary==='start'||d.boundary==='end'))return {durationRounds:1,expiresOn:d.owner==='origin'?'caster':'target',expiresAt:d.boundary};
}
function projectedMovement(leaf:unknown):{direction:'away'|'toward';feet:number}|undefined{
 if(!isRecord(leaf)||leaf.primitive!=='movement.forced'||!isRecord(leaf.input)||leaf.input.recipient!=='recipient'||(leaf.input.direction!=='away'&&leaf.input.direction!=='toward')||typeof leaf.input.feet!=='number'||!Number.isSafeInteger(leaf.input.feet)||leaf.input.feet<5||leaf.input.feet>60||leaf.input.feet%5)return;
 return {direction:leaf.input.direction,feet:leaf.input.feet};
}
export function primitiveGroupedAttackDisplay(spell:SpellEntry,hit:CompendiumSpell,rank:number):SpellEntry{
 const row=programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===spell.name&&r.publication===hit.src);
 const steps=row&&(row.profiles as Record<string,unknown>)[String(rank)];
 if(!row||spell.isInnate||spell.ruleStatus==='custom'||!hit.atk||!isPrimitiveGroupedAttack(steps)||hit.a!==String(row.cost)||hit.rng!==row.rangeFt+' feet'||hit.tg!==row.targetText)return spell;
 return {...spell,manualOnly:false,isSpellAttack:true,targetType:'singleEnemy',rangeFt:row.rangeFt};
}
type ChoiceSpell=Pick<SpellEntry,'name'>&Partial<Pick<SpellEntry,'publishedSpellSourceId'|'sourceBook'|'rank'|'ruleStatus'|'isInnate'|'isFocus'|'isCantrip'|'actions'>>;
function actionTargetsRow(spell:ChoiceSpell){
 return programs.records.find(r=>'actionTargets' in r&&r.actionTargets===true&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate&&!!spell.isFocus===r.focus&&!!spell.isCantrip===r.cantrip);
}
export function requiresPrimitiveActionTargets(spell:ChoiceSpell):boolean{return !!actionTargetsRow(spell);}
export function reviewedPrimitiveActionTargetCount(spell:ChoiceSpell):number|undefined{
 return actionTargetsRow(spell)&&typeof spell.actions==='number'&&[1,2,3].includes(spell.actions)?spell.actions:undefined;
}
function choiceRow(spell:ChoiceSpell){
 return programs.records.find(r=>'castChoice' in r&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate&&!spell.isFocus&&!spell.isCantrip);
}
export function requiresPrimitiveSecondaryRecipient(spell:ChoiceSpell):boolean{
 return programs.records.some(r=>'secondaryRecipient' in r&&r.secondaryRecipient==='willing-ally'&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate&&!!spell.isFocus===r.focus&&!!spell.isCantrip===r.cantrip);
}
export function requiresPrimitiveCastChoice(spell:ChoiceSpell):boolean{return !!choiceRow(spell);}
export function primitiveCastChoices(spell:ChoiceSpell):{key:string;sourceLabel:string}[]|undefined{
 const row=choiceRow(spell);return row&&primitiveProgramChoices(row,spell.rank);
}
export function reviewedPrimitiveAllyMaximum(spell:ChoiceSpell):number|undefined{
 const row=choiceRow(spell);return row&&row.target==='ally'?primitiveRankTargetMaximum(row,spell.rank):undefined;
}
export function primitiveTargetMaximum(row:unknown,rank:number):number{
 if(!isRecord(row))return 1;
 if(row.targetRanks!==undefined)return primitiveRankTargetMaximum(row,rank)??1;
 if(typeof row.sharedTargets==='number'&&Number.isSafeInteger(row.sharedTargets)&&row.sharedTargets>=2)return row.sharedTargets;
 if(!isRecord(row.targetHeightening))return 1;
 const h=row.targetHeightening;
 return typeof h.rank==='number'&&typeof h.max==='number'&&rank>=h.rank?h.max:1;
}
/** Class-granted traditionless cantrips are projected only after the caller
 * has matched the actor's class acquisition schedule. This is not a picker. */
export function projectOwnedPsiDefense(spell:SpellEntry,hit:CompendiumSpell,rank:number):SpellEntry|undefined{
 const row=programs.records.find(r=>r.sourceId===hit.sourceId&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.cantrip&&!r.focus&&r.traditions.length===0&&(r.traits as readonly string[]).includes('psychic'));
 if(!row||!hasPrimitiveTimedDefense((row.profiles as Record<string,unknown>)[String(rank)]))return;
 const projected=projectPrimitiveSaveSpell(spell,hit,rank,true);
 return projected!==spell&&!projected.manualOnly?projected:undefined;
}
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
/** Project the same compiled immediate save program into the UI's existing
 * save-table shape. Leave already-reviewed legacy tables intact and refuse
 * unknown leaves rather than quietly advertise a partial legacy cast. */
export function projectPrimitiveSaveSpell(spell:SpellEntry,hit:CompendiumSpell,rank:number,ownedGrantedCantrip=false):SpellEntry{
 spell=primitiveGroupedAttackDisplay(spell,hit,rank);
 const direct=programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src&&(r.target==='ally'||r.target==='self'));
 const directSteps=direct&&(direct.profiles as Record<string,unknown>)[String(rank)];
 if(direct&&actionTargetsRow(spell)===direct&&hit.a==='1 to 3'&&hit.ar?.t==='emanation'&&hit.ar.v===direct.rangeFt&&hit.tg===direct.targetText&&!hit.sv&&!hit.atk&&Array.isArray(directSteps)&&directSteps.length===1){
  const leaf=directSteps[0],input=isRecord(leaf)&&isRecord(leaf.input)?leaf.input:undefined;
  if(isRecord(leaf)&&leaf.primitive==='vitality.healing'&&input?.recipient==='recipient'&&typeof input.formula==='string'&&input.recoveryPolicy==='preserve-wounded'){
   const healFormula=input.formula,rangeFt=direct.rangeFt;
   return {...spell,rank,manualOnly:false,ruleStatus:'automated',actions:'variable',targetType:'singleAlly',rangeFt,areaRadiusFt:undefined,targetCount:undefined,healFormula,castVariants:{rank,variants:([1,2,3] as const).map(actions=>({actions,targetType:'singleAlly' as const,rangeFt,healFormula,...(actions>1?{targetCount:{min:actions,max:actions}}:{})}))}};
  }
 }

 if(direct&&choiceRow(spell)===direct&&!hit.sv&&!hit.atk&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&hit.rng===('rangeText' in direct?direct.rangeText:direct.rangeFt+' feet')&&hit.tg===direct.targetText&&(direct.traditions as readonly string[]).includes(spell.tradition)&&primitiveProgramChoices(direct,rank)){
  const max=primitiveRankTargetMaximum(direct,rank);
  if(max)return {...spell,manualOnly:false,targetType:'singleAlly',rangeFt:direct.rangeFt,...(max>1?{targetCount:{min:1,max}}:{targetCount:undefined})};
 }
 if(direct&&(!direct.cantrip||direct.focus||direct.traditions.length>0||ownedGrantedCantrip)&&direct.cantrip===!!spell.isCantrip&&direct.focus===!!spell.isFocus&&!spell.isInnate&&spell.ruleStatus!=='custom'&&!hit.sv&&!hit.atk&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&(hit.rng??'')===('rangeText' in direct?direct.rangeText:direct.rangeFt+' feet')&&(hit.tg??'')===direct.targetText&&Array.isArray(directSteps)&&(directSteps.length===1&&(hasPrimitiveTemporaryHp(directSteps)||hasPrimitiveTimedDefense(directSteps)||hasPrimitiveRecurringHealing(directSteps))||directSteps.length===2&&directSteps.every(step=>isRecord(step)&&['effect.damage-defense','effect.recurring-healing'].includes(String(step.primitive)))&&hasPrimitiveTimedDefense(directSteps)&&hasPrimitiveRecurringHealing(directSteps)))return {...spell,manualOnly:false,targetType:direct.target==='self'||'linkedRecipient' in direct?'self':'singleAlly',rangeFt:direct.rangeFt,...(direct.manualFollowups?{description:spell.description+'\nManual adjudication: '+direct.manualFollowups.join(' ')}:{}),...(hasPrimitiveRecurringHealing(directSteps)?{conditionApplied:undefined,...(direct.castTraits?{traits:[...new Set([...direct.traits,...direct.castTraits])]}:{})}: {})};
 const ground=programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src&&'areaTerrain' in r&&r.areaTerrain===true);
 if(ground&&ground.area?.type==='burst'&&hit.rm===1&&!hit.sv&&!hit.atk&&!spell.isInnate&&spell.ruleStatus!=='custom'&&ground.focus===!!spell.isFocus&&ground.cantrip===!!spell.isCantrip&&hit.r===ground.baseRank&&hit.a===String(ground.cost)&&hit.ar?.t===ground.area.type&&hit.ar.v===ground.area.value&&hit.rng===ground.rangeFt+' feet'&&(hit.tg??'')===ground.targetText&&(ground.traditions as readonly string[]).includes(spell.tradition)&&Object.hasOwn(ground.profiles,String(rank)))return {...spell,manualOnly:false,targetType:'aoeBurst',rangeFt:ground.rangeFt,areaRadiusFt:ground.area.value};
 if(spell.isInnate||spell.ruleStatus==='custom'||!hit.sv)return spell;
 const row=programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src&&r.focus===!!spell.isFocus&&r.cantrip===!!spell.isCantrip&&(r.target==='enemy'||r.target==='area'));
 const area=row&&'area' in row?row.area:undefined;
 if(!row||hit.r!==row.baseRank||hit.a!==String(row.cost)||(area?hit.ar?.t!==area.type||hit.ar?.v!==area.value||(hit.rng??'')!==(area.type==='burst'?row.rangeFt+' feet':'')||(hit.tg??'')!==row.targetText:hit.rng!==('rangeText' in row?row.rangeText:row.rangeFt+' feet')||hit.tg!==row.targetText))return spell;
 const steps=(row.profiles as Record<string,unknown>)[String(rank)];
 if(!Array.isArray(steps)||steps.length<2)return spell;
 const max=primitiveTargetMaximum(row,rank);
 if(max>1)spell={...spell,targetType:'multiEnemy',targetCount:{min:1,max}};
 // A complete grouped save with one immediate packet can project every
 // degree, including persistent riders, into the existing casting UI.
 const groupedCheck=steps[0],groupedBranch=steps[1];
 if(steps.length===2&&isRecord(groupedCheck)&&groupedCheck.primitive==='check.roll'&&isRecord(groupedCheck.input)&&groupedCheck.input.kind==='save'&&groupedCheck.input.statistic===hit.sv&&groupedCheck.input.basic===!!hit.b&&isRecord(groupedBranch)&&groupedBranch.primitive==='composition.branch'&&isRecord(groupedBranch.input)&&groupedBranch.input.on==='save-degree'&&isRecord(groupedBranch.input.branches)&&isPrimitiveGroupedAttack(steps)){
  const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
  const branches=groupedBranch.input.branches;
  for(const degree of degrees){
   const branch=branches[degree];
   if(!Array.isArray(branch)||branch.length>3)return spell;
   if(!branch.length)continue;
   const before=isRecord(branch[0])&&branch[0].primitive==='condition.apply';
   const leaf=branch[before?1:0];
   if(!isRecord(leaf)||leaf.primitive!=='damage.combat-application'||!isRecord(leaf.input))return spell;
   const {packets,multiplier,persistent}=leaf.input;
   if(!Array.isArray(packets)||packets.length>1||packets.length===1&&(!isRecord(packets[0])||packets[0].formula!==spell.damageFormula||packets[0].type!==spell.damageType)||!packets.length&&(spell.damageFormula||multiplier!==1||!Array.isArray(persistent)||!persistent.length)||!(multiplier===.5||multiplier===1||multiplier===2)||persistent!==undefined&&(!Array.isArray(persistent)||!persistent.every(p=>isRecord(p)&&typeof p.formula==='string'&&typeof p.type==='string'&&(p.persistentMultiplier===undefined||p.persistentMultiplier===.5))))return spell;
   table[degree]={damageMultiplier:packets.length?multiplier:0,conditions:[],...(Array.isArray(persistent)?{persistent:persistent.map(p=>({formula:String(p.formula),type:String(p.type),...(p.persistentMultiplier===.5?{persistentMultiplier:.5 as const}:{})}))}:{})};
   const rider=branch[before?0:1],grant=branch.at(-1);
   const carriesLoss=branch.length===3;
   if(isRecord(grant)&&grant.primitive==='vitality.temporary-hp'){
    if(before||!isRecord(grant.input)||grant.input.recipient!=='origin'||typeof leaf.result!=='string')return spell;
    if(carriesLoss){
     if(hit.b||!isRecord(rider)||rider.primitive!=='condition.apply'||rider.using!==leaf.result||typeof rider.result!=='string'||grant.using!==rider.result||grant.input.valueBinding!=='prior-total-hp-lost'||!isRecord(rider.input)||rider.input.recipient!=='recipient'||rider.input.valueBinding!=='prior-hp-lost'||typeof rider.input.name!=='string'||typeof rider.input.value!=='number'||!Number.isSafeInteger(rider.input.value)||rider.input.value<=0||rider.input.duration!==undefined||rider.input.lifetimeBinding!==undefined)return spell;
     table[degree].conditions.push({name:rider.input.name as ConditionName,value:rider.input.value});
    }else if(branch.length!==2||grant.using!==leaf.result||!['prior-capped-damage','prior-hp-lost','prior-damage'].includes(String(grant.input.valueBinding)))return spell;
    continue;
   }
   if('secondaryRecipient' in row&&branch.length===2&&hit.b&&isRecord(grant)&&grant.primitive==='effect.recurring-healing'&&isRecord(grant.input)&&grant.input.recipient==='secondary'&&grant.input.valueBinding==='prior-positive-damage'&&grant.using===leaf.result)continue;
   // Two ordered condition riders: the latter consumes the former's reviewed lifetime.
   if(carriesLoss&&!before&&!hit.b&&isRecord(rider)&&rider.primitive==='condition.apply'&&isRecord(rider.input)&&isRecord(grant)&&grant.primitive==='condition.apply'&&isRecord(grant.input)){
    const p=rider.input,c=grant.input,link=c.lifetimeBinding;
    if(rider.using!==undefined||typeof rider.result!=='string'||grant.using!==rider.result||p.recipient!=='recipient'||c.recipient!=='recipient'||p.duration!==undefined||p.lifetimeBinding!==undefined||c.duration!==undefined||!['Frightened','Stunned','Prone','Sickened','Fatigued','Drained','Doomed'].includes(String(p.name))||typeof c.name!=='string'||!isRecord(link)||!['effective-condition','prior-condition'].includes(String(link.kind))||link.conditionId!==p.conditionId||link.name!==p.name||p.name===c.name||![p.value,c.value].every(v=>v===null||typeof v==='number'&&Number.isSafeInteger(v)&&v>0))return spell;
    table[degree].conditions.push({name:p.name as ConditionName,...(p.value===null?{}:{value:Number(p.value)})},{name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),...(link.kind==='effective-condition'?{expiresWhileCondition:p.name as ConditionName}:{expiresWithConditionName:p.name as ConditionName})});
    continue;
   }
   if(carriesLoss||hit.b)return spell;
   const priorLink=leaf.input.lifetimeBinding;
   if(before!== (priorLink!==undefined))return spell;
   if(rider!==undefined){
    if(!isRecord(rider)||rider.primitive!=='condition.apply'||!isRecord(rider.input)||rider.input.recipient!=='recipient'||typeof rider.input.name!=='string'||!(rider.input.value===null||typeof rider.input.value==='number'&&Number.isSafeInteger(rider.input.value)&&rider.input.value>0))return spell;
    const c=rider.input,d=c.duration,link=c.lifetimeBinding;
    if(before){
     if(link!==undefined||rider.using!==undefined||!isRecord(priorLink)||priorLink.kind!=='prior-condition'||priorLink.conditionId!==c.conditionId||priorLink.name!==c.name||typeof rider.result!=='string'||leaf.using!==rider.result||!table[degree].persistent?.length)return spell;
     table[degree].persistentRequiresCondition=c.name as ConditionName;
    }
    if(link!==undefined){
     if(d!==undefined||!isRecord(link)||link.kind!=='prior-persistent'||typeof link.damageType!=='string'||typeof leaf.result!=='string'||rider.using!==leaf.result||!table[degree].persistent?.some(p=>p.type===link.damageType))return spell;
     table[degree].conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),expiresWithPersistentType:link.damageType});
    }else{
     if(rider.using!==undefined)return spell;
     if(d===undefined){
      if(!['Frightened','Stunned','Prone','Sickened','Fatigued','Drained','Doomed'].includes(String(c.name)))return spell;
      table[degree].conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)})});
     }else{
      if(!isRecord(d)||d.unit!=='round'||typeof d.value!=='number'||!Number.isSafeInteger(d.value)||d.value<1)return spell;
      table[degree].conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),durationRounds:Number(d.value),expiresOn:'caster',expiresAt:'start'});
     }
    }
   }
  }
  return {...spell,manualOnly:false,saveType:hit.sv,saveOutcomes:table};
 }
 if(area&&hit.sv){
  const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:2,conditions:[]},failure:{damageMultiplier:1,conditions:[]},success:{damageMultiplier:.5,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
  // A reviewed living-only wrapper holds the save and its outcome table.
  const wrapper=steps[1],living=steps.length===2&&isRecord(wrapper)&&wrapper.primitive==='composition.branch'&&isRecord(wrapper.input)&&isRecord(wrapper.input.when)&&
   isRecord(wrapper.input.when.recipient)&&wrapper.input.when.recipient.trait==='living'&&Object.keys(wrapper.input.when.recipient).length===1&&Array.isArray(wrapper.input.then)&&wrapper.input.then.length===2&&wrapper.input.otherwise===undefined;
  const branch=living?(wrapper.input as {then:unknown[]}).then[1]:steps[row.areaTerrain?3:2];
  if(!isRecord(branch)||branch.primitive!=='composition.branch'||!isRecord(branch.input)||branch.input.on!=='save-degree'||!isRecord(branch.input.branches))return spell;
  for(const degree of degrees){
   const leaves=branch.input.branches[degree];
   if(!Array.isArray(leaves))return spell;
   for(const leaf of leaves){
    if(isRecord(leaf)&&leaf.primitive==='damage.combat-application'&&leaf.using==='shared-amount'&&isRecord(leaf.input)&&leaf.input.multiplier===table[degree].damageMultiplier){
     // Each recipient's persistent rider rides on its shared damage leaf.
     const rider=leaf.input.persistent;
     if(rider!==undefined){
      if(!Array.isArray(rider)||!rider.length||!rider.every(p=>isRecord(p)&&typeof p.formula==='string'&&typeof p.type==='string'))return spell;
      table[degree].persistent=rider.map(p=>({formula:String((p as {formula:string}).formula),type:String((p as {type:string}).type)}));
     }
     continue;
    }
    const move=projectedMovement(leaf);if(move){table[degree].forcedMovement=move;continue;}
    if(!isRecord(leaf)||leaf.primitive!=='condition.apply'||!isRecord(leaf.input)||leaf.input.recipient!=='recipient'||typeof leaf.input.name!=='string'||!(leaf.input.value===null||typeof leaf.input.value==='number'&&Number.isSafeInteger(leaf.input.value)))return spell;
    const c=leaf.input,d=c.duration;
    const timing=projectConditionTiming(d);if(!timing||leaf.using!==undefined||c.lifetimeBinding!==undefined)return spell;
    table[degree].conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),...timing});
   }
  }
  return {...spell,rangeFt:row.rangeFt,areaRadiusFt:area.value,manualOnly:false,saveType:hit.sv,saveOutcomes:table,...(row.areaTerrain&&row.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+row.manualFollowups.join(' ')}:{})};
 }
 if(spell.saveOutcomes&&!hasPrimitiveForcedMovement(steps))return spell;
 if('sharedTargets' in row&&row.sharedTargets&&hit.b&&hit.sv){
  return {...spell,manualOnly:false,saveType:hit.sv,saveOutcomes:{criticalFailure:{damageMultiplier:2,conditions:[]},failure:{damageMultiplier:1,conditions:[]},success:{damageMultiplier:.5,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}}};
 }
 const check=steps[0];
 if(!isRecord(check)||check.primitive!=='check.roll'||!isRecord(check.input)||check.input.kind!=='save'||check.input.statistic!==hit.sv||check.input.basic!==!!hit.b)return spell;
 const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
 for(const step of steps.slice(1)){
  if(!isRecord(step)||!isRecord(step.input))return spell;
  const input=step.input;
  if(step.primitive==='damage.combat-application'&&step.using==='save-degree'&&input.multiplierBinding==='basic-save-degree'&&input.formula===spell.damageFormula&&input.type===spell.damageType){
   table.criticalFailure.damageMultiplier=2;table.failure.damageMultiplier=1;table.success.damageMultiplier=.5;continue;
  }
  if(step.primitive!=='composition.branch'||input.on!=='save-degree'||!isRecord(input.when)||!degrees.includes(input.when.degree as typeof degrees[number])||!Array.isArray(input.then))return spell;
  const outcome=table[input.when.degree as typeof degrees[number]];
  const conditionResults=new Map<string,{id:unknown;name:ConditionName}>();
  for(const leaf of input.then){
   const move=projectedMovement(leaf);if(move){outcome.forcedMovement=move;continue;}
   if(!isRecord(leaf)||leaf.primitive!=='condition.apply'||!isRecord(leaf.input)||leaf.input.recipient!=='recipient'||typeof leaf.input.name!=='string'||!(leaf.input.value===null||typeof leaf.input.value==='number'&&Number.isSafeInteger(leaf.input.value)))return spell;
   const c=leaf.input,d=c.duration;
   const timing=projectConditionTiming(d);if(!timing)return spell;
   const link=c.lifetimeBinding;
   let dependency:Pick<import('../../types/pf2e').SpellSaveOutcomeCondition,'expiresWhileCondition'|'expiresWithConditionName'>={};
   if(link!==undefined){
    if(d!==undefined||typeof leaf.using!=='string'||!isRecord(link)||(link.kind!=='effective-condition'&&link.kind!=='prior-condition'))return spell;
    const parent=conditionResults.get(leaf.using);
    if(!parent||parent.id!==link.conditionId||parent.name!==link.name||parent.name===c.name)return spell;
    dependency=link.kind==='effective-condition'?{expiresWhileCondition:parent.name}:{expiresWithConditionName:parent.name};
   }else if(leaf.using!==undefined)return spell;
   if(typeof leaf.result==='string')conditionResults.set(leaf.result,{id:c.conditionId,name:c.name as ConditionName});
   outcome.conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),...timing,...dependency});
  }
 }
 return {...spell,manualOnly:false,saveOutcomes:table};
}
