import type {HazardSaveEffect} from '../exploration/hazardSaveEffects';
import {compileEnvironmentalSaveProfile} from './environmentalSaveCompilation';
import {bindEnvironmentalSaveProfile} from './environmentalSaveBinding';
import {isRecord,isNonemptyString} from '../core/predicates';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';

type Trigger={kind:'touch-latch';target:'triggering-creature'}|{kind:'tripwire-entry';target:'fixed-square';sideFeet:number};
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0;
const basicRows:HazardSaveEffect['rows']={criticalSuccess:{multiplier:0},success:{multiplier:.5},failure:{multiplier:1},criticalFailure:{multiplier:2}};
const plainDamage='(\\d+d(?:4|6|8|10|12|20)(?:\\+\\d+)?)\\[(acid|cold|electricity|fire|force|mental|poison|sonic|spirit|vitality|void|piercing|slashing|bludgeoning)\\]';
const check='\\(@Check\\[(fortitude|reflex|will)\\|dc:(\\d+)\\|basic\\] save\\)';
const single=new RegExp('^<p><strong>Trigger</strong> A creature grasps the door latch directly or with a tool</p>\\s*<hr />\\s*<p><strong>Effect</strong> The trap deals @Damage\\['+plainDamage+'\\] damage to the triggering creature '+check+'\\.</p>$');
const square=new RegExp('^<p><strong>Trigger</strong> A creature steps into the square with the web tripwire\\.</p>\\s*<hr />\\s*<p><strong>Effect</strong> All creatures in the trap\'s (\\d+)-foot square take @Damage\\['+plainDamage+'\\] damage '+check+'\\.</p>$');
/** Recognize complete one-shot single-packet basic-save reaction clauses.
 * No name/ID dispatch. Unknown riders, extra actions, reset and complex
 * routines stay blocked. Detection/disable, placement, target geometry,
 * response windows and receipt ownership are intentionally not inferred.
 * The result is a partial source candidate, never a full hazard activation. */
export function compilePublishedSimpleHazard(sourceId:string,record:unknown){
 if(!sourceId.startsWith('hazards:')||!isRecord(record)||record.id!==sourceId||record.type!=='hazard'||!isRecord(record.system))return;
 const sys=record.system,details=sys.details;
 if(!isRecord(details)||details.isComplex!==false||details.reset!==''||details.routine!==''||!Array.isArray(record.items)||record.items.length!==1)return;
 const item=record.items[0];
 if(!isRecord(item)||item.type!=='action'||!isNonemptyString(item.id)||!item.id.startsWith(sourceId+'/item:')||!isRecord(item.system))return;
 const action=item.system;
 if(!isRecord(action.actionType)||action.actionType.value!=='reaction'||!Array.isArray(action.rules)||action.rules.length||
    !isRecord(action.description)||typeof action.description.value!=='string'||!isRecord(action.traits)||
    !Array.isArray(action.traits.value)||!action.traits.value.every(isNonemptyString)||!isRecord(sys.traits)||!Array.isArray(sys.traits.value)||!sys.traits.value.every(isNonemptyString))return;
 const text=action.description.value,one=single.exec(text),area=square.exec(text);
 if(!one&&!area)return;
 const match=one??area!,offset=one?1:2;
 const formula=match[offset],damageType=match[offset+1],save=match[offset+2] as HazardSaveEffect['save'],dc=Number(match[offset+3]);
 const sideFeet=area?Number(area[1]):0;
 if(!positive(dc)||!isReviewedAmountFormula(formula)||area&&(!positive(sideFeet)||sideFeet%5!==0||sideFeet>60))return;
 const trigger:Trigger=one?{kind:'touch-latch',target:'triggering-creature'}:{kind:'tripwire-entry',target:'fixed-square',sideFeet};
 const profile:HazardSaveEffect={sourceId,traits:[...new Set([...sys.traits.value,...action.traits.value] as string[])],magical:sys.traits.value.includes('magical'),save,dc,formula,damageType,rows:structuredClone(basicRows)};
 const compiled=compileEnvironmentalSaveProfile(profile);
 const bound=bindEnvironmentalSaveProfile(profile,compiled.steps);
 if(!bound)return;
 return {sourceId,triggerId:item.id,trigger,profile:bound,steps:compiled.steps,plan:compiled.plan,
  status:'effect-bound' as const,fullHazardExecutable:false,blockers:['detection-and-disable-authority','placement-and-trigger-dispatch','area-and-response-authority','transaction-owner']};
}
