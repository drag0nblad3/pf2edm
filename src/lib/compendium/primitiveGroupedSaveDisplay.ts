import {projectGroupedTimedDisplay} from './primitiveGroupedTimedDisplay';
import type {SpellEntry,SpellSaveOutcomes,ConditionName} from '../../types/pf2e';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import {isRecord} from '../rules/core/predicates';
import {projectConditionTiming} from './primitiveConditionTiming';
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
export function projectGroupedSaveSpell(spell:SpellEntry,hit:CompendiumSpell,steps:unknown[],row:object,grouped:(steps:unknown)=>boolean):SpellEntry|undefined{
 // A complete grouped save with one immediate packet can project every
 // degree, including persistent riders, into the existing casting UI.
 const groupedCheck=steps[0],groupedBranch=steps[1];
 if(steps.length===2&&isRecord(groupedCheck)&&groupedCheck.primitive==='check.roll'&&isRecord(groupedCheck.input)&&groupedCheck.input.kind==='save'&&groupedCheck.input.statistic===hit.sv&&groupedCheck.input.basic===!!hit.b&&isRecord(groupedBranch)&&groupedBranch.primitive==='composition.branch'&&isRecord(groupedBranch.input)&&groupedBranch.input.on==='save-degree'&&isRecord(groupedBranch.input.branches)&&grouped(steps)){
  const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
  const branches=groupedBranch.input.branches;
  let components:NonNullable<SpellEntry['damageComponents']>|undefined;
  if('groupedTimedModifiers' in row&&row.groupedTimedModifiers===true)return projectGroupedTimedDisplay(spell,hit,branches);
  for(const degree of degrees){
   const branch=branches[degree];
   if(!Array.isArray(branch)||branch.length>3)return spell;
   if(!branch.length)continue;
   // Nonbasic saves can inflict a timed condition without a damage packet.
   if(!hit.b&&branch.every(c=>isRecord(c)&&c.primitive==='condition.apply')){
    for(const c of branch){
     if(!isRecord(c)||c.using!==undefined||c.result!==undefined||!isRecord(c.input)||c.input.recipient!=='recipient'||typeof c.input.name!=='string'||!(c.input.value===null||typeof c.input.value==='number'&&Number.isSafeInteger(c.input.value)&&c.input.value>0)||!c.input.duration||c.input.lifetimeBinding!==undefined)return spell;
     const timing=projectConditionTiming(c.input.duration);if(!timing)return spell;
     table[degree].conditions.push({name:c.input.name as ConditionName,...(c.input.value===null?{}:{value:Number(c.input.value)}),...timing});
    }
    continue;
   }
   const before=isRecord(branch[0])&&branch[0].primitive==='condition.apply';
   const leaf=branch[before?1:0];
   if(!isRecord(leaf)||leaf.primitive!=='damage.combat-application'||!isRecord(leaf.input))return spell;
   const {packets,multiplier,persistent}=leaf.input;
   if(!Array.isArray(packets)||packets.length>1&&(!hit.dm||packets.length!==hit.dm.length||!packets.every((p,i)=>isRecord(p)&&typeof p.formula==='string'&&p.type===hit.dm![i].t&&!hit.dm![i].p&&!hit.dm![i].h))||packets.length>=1&&(!isRecord(packets[0])||packets[0].formula!==spell.damageFormula||packets[0].type!==spell.damageType)||!packets.length&&(spell.damageFormula||multiplier!==1||!Array.isArray(persistent)||!persistent.length)||!(multiplier===.5||multiplier===1||multiplier===2)||persistent!==undefined&&(!Array.isArray(persistent)||!persistent.every(p=>isRecord(p)&&typeof p.formula==='string'&&typeof p.type==='string'&&(p.persistentMultiplier===undefined||p.persistentMultiplier===.5||p.persistentMultiplier===2))))return spell;
   if(packets.length>1){
    const projected=packets.map(p=>({formula:String(p.formula),type:String(p.type)}));
    if(components&&JSON.stringify(components)!==JSON.stringify(projected))return spell;
    components=projected;
   }else if(components)return spell;
   table[degree]={damageMultiplier:packets.length?multiplier:0,conditions:[],...(Array.isArray(persistent)?{persistent:persistent.map(p=>({formula:String(p.formula),type:String(p.type),...(p.persistentMultiplier===.5||p.persistentMultiplier===2?{persistentMultiplier:p.persistentMultiplier}:{})}))}:{})};
   const rider=branch[before?0:1],grant=branch.at(-1);
   const carriesLoss=branch.length===3;
   // A branch with only its damage leaf (e.g. mixed-packet basic saves) is
   // fully described by the multiplier and packets above.
   if(branch.length===1&&!before)continue;
   if('manualConditionRemoval' in row&&row.manualConditionRemoval===true&&!before&&!hit.b){
    const conditions=branch.slice(1);
    for(const c of conditions){
     if(!isRecord(c)||c.primitive!=='condition.apply'||c.using!==undefined||!isRecord(c.input)||c.input.recipient!=='recipient'||!['Blinded','Dazzled'].includes(String(c.input.name))||c.input.value!==null||c.input.lifetimeBinding!==undefined)return spell;
     const timing=c.input.duration===null&&c.input.interactRecovery==='self'?{}:projectConditionTiming(c.input.duration);if(!timing)return spell;
     table[degree].conditions.push({name:c.input.name as ConditionName,...timing});
    }
    continue;
   }
   if(isRecord(grant)&&grant.primitive==='vitality.temporary-hp'){
    if(before||!isRecord(grant.input)||grant.input.recipient!=='origin'||typeof leaf.result!=='string')return spell;
    if(carriesLoss){
     if(hit.b||!isRecord(rider)||rider.primitive!=='condition.apply'||rider.using!==leaf.result||typeof rider.result!=='string'||grant.using!==rider.result||grant.input.valueBinding!=='prior-total-hp-lost'||!isRecord(rider.input)||rider.input.recipient!=='recipient'||rider.input.valueBinding!=='prior-hp-lost'||typeof rider.input.name!=='string'||typeof rider.input.value!=='number'||!Number.isSafeInteger(rider.input.value)||rider.input.value<=0||rider.input.duration!==undefined||rider.input.lifetimeBinding!==undefined)return spell;
     table[degree].conditions.push({name:rider.input.name as ConditionName,value:rider.input.value});
    }else if(branch.length!==2||grant.using!==leaf.result||!['prior-capped-damage','prior-hp-lost','prior-damage'].includes(String(grant.input.valueBinding)))return spell;
    continue;
   }
   if('secondaryRecipient' in row&&branch.length===2&&hit.b&&isRecord(grant)&&grant.primitive==='effect.recurring-healing'&&isRecord(grant.input)&&grant.input.recipient==='secondary'&&grant.input.valueBinding==='prior-positive-damage'&&grant.using===leaf.result)continue;
   // Independent intrinsic/timed condition riders do not need a lifetime link.
   if(carriesLoss&&!before&&!hit.b&&[rider,grant].every(c=>isRecord(c)&&c.primitive==='condition.apply'&&c.using===undefined&&c.result===undefined&&isRecord(c.input)&&c.input.recipient==='recipient'&&c.input.lifetimeBinding===undefined)){
    const conditions:SpellSaveOutcomes[typeof degree]['conditions']=[];
    for(const c of [rider,grant]){
     if(!isRecord(c)||!isRecord(c.input)||typeof c.input.name!=='string'||!(c.input.value===null||typeof c.input.value==='number'&&Number.isSafeInteger(c.input.value)&&c.input.value>0))return spell;
     if(c.input.duration===undefined&&!['Frightened','Stunned','Prone','Sickened','Fatigued','Drained','Doomed'].includes(c.input.name))return spell;
     const timing=projectConditionTiming(c.input.duration);if(!timing)return spell;
     conditions.push({name:c.input.name as ConditionName,...(c.input.value===null?{}:{value:Number(c.input.value)}),...timing});
    }
    table[degree].conditions.push(...conditions);continue;
   }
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
      const timing=projectConditionTiming(d);if(!timing)return spell;
      table[degree].conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),...timing});
     }
    }
   }
  }
  return {...spell,manualOnly:false,saveType:hit.sv,saveOutcomes:table,...('manualFollowups' in row&&Array.isArray(row.manualFollowups)&&row.manualFollowups.length>0&&spell.persistentDamage&&!Object.values(table).some(outcome=>outcome.persistent?.length)?{persistentDamage:undefined}:{}),...(components?{damageComponents:components}:{})};
 }
}
