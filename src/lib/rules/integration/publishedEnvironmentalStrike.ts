import {isRecord,isNonemptyString} from '../core/predicates';
import {validEnvironmentalStrike,type EnvironmentalStrikeProfile} from './environmentalStrike';

export interface EnvironmentalStrikeComponent {componentId:string;strikeId:string;grooveLengthFt:number;profile:EnvironmentalStrikeProfile}
const triggerPattern=/^<p><strong>Trigger<\/strong> The trip wire is pulled or severed\.<\/p>\s*<hr \/>\s*<p><strong>Effect<\/strong> Both blades swing down, each one Striking all creatures under the ceiling grooves\.<\/p>$/;
const descriptionPattern=/^<p>Two blades, each hidden in a (\d+)-foot-long ceiling groove, are both connected to a trip wire\.<\/p>$/;
const resetPattern=/^<p>The trap resets after (\d+) minutes\.<\/p>$/;
/** Complete source-backed two-component fixed-strike shape. Each component's
 * board footprint, enabled state, trigger and reset owner remain obligations.
 * No names or IDs are used to dispatch, and unrecognized attack riders reject. */
export function compilePublishedBladeHazard(sourceId:string,record:unknown){
 if(!sourceId.startsWith('hazards:')||!isRecord(record)||record.id!==sourceId||record.type!=='hazard'||!isRecord(record.system)||!isRecord(record.system.details)||
 record.system.details.isComplex!==false||record.system.details.routine!==''||!Array.isArray(record.items)||record.items.length!==2)return;
 const details=record.system.details;
 const description=typeof details.description==='string'?descriptionPattern.exec(details.description):null;
 const reset=typeof details.reset==='string'?resetPattern.exec(details.reset):null;
 if(!description||!reset)return;
 const length=Number(description[1]),resetSeconds=Number(reset[1])*60;
 if(!Number.isSafeInteger(length)||length<5||length>60||length%5||!Number.isSafeInteger(resetSeconds)||resetSeconds<=0)return;
 const action=record.items.find(i=>isRecord(i)&&i.type==='action'),weapon=record.items.find(i=>isRecord(i)&&i.type==='melee');
 if(!isRecord(action)||!isRecord(weapon)||!isNonemptyString(action.id)||!isNonemptyString(weapon.id)||!action.id.startsWith(sourceId+'/item:')||!weapon.id.startsWith(sourceId+'/item:')||
 !isRecord(action.system)||!isRecord(weapon.system))return;
 const a=action.system,w=weapon.system;
 if(!isRecord(a.actionType)||a.actionType.value!=='reaction'||!isRecord(a.description)||typeof a.description.value!=='string'||!triggerPattern.test(a.description.value)||
 !Array.isArray(a.rules)||a.rules.length||!isRecord(a.traits)||!Array.isArray(a.traits.value)||a.traits.value.length||
 !isRecord(w.description)||w.description.value!=='<p>No multiple attack penalty</p>'||w.subjectToMAP!==false||!Array.isArray(w.rules)||w.rules.length||
 !isRecord(w.attackEffects)||!Array.isArray(w.attackEffects.value)||w.attackEffects.value.length||w.attackEffects.custom!==undefined&&w.attackEffects.custom!==''||
 !isRecord(w.bonus)||typeof w.bonus.value!=='number'||!isRecord(w.damageRolls)||Object.keys(w.damageRolls).length!==1||
 !isRecord(w.traits)||!Array.isArray(w.traits.value)||w.traits.value.length>1)return;
 const packet=Object.values(w.damageRolls)[0],trait=w.traits.value[0];
 if(!isRecord(packet)||typeof packet.damage!=='string'||typeof packet.damageType!=='string'||trait!==undefined&&(typeof trait!=='string'||!/^deadly-d(?:4|6|8|10|12)$/.test(trait)))return;
 const profile:EnvironmentalStrikeProfile={bonus:w.bonus.value,formula:packet.damage,damageType:packet.damageType,...(typeof trait==='string'?{deadlyDie:Number(trait.slice(8))}:{})};
 if(!validEnvironmentalStrike(profile))return;
 const components:EnvironmentalStrikeComponent[]=[0,1].map(index=>({componentId:sourceId+':blade:'+index,strikeId:weapon.id as string,grooveLengthFt:length,profile:{...profile}}));
 return {sourceId,triggerId:action.id,trigger:'tripwire-pull-or-sever' as const,components,resetSeconds,fullHazardExecutable:false as const,
 blockers:['component-geometry-and-trigger-owner','component-disable-and-rearm-owner','atomic-multi-strike-response-dispatch']};
}
