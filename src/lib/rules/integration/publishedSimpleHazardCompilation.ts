import type {HazardSaveEffect} from '../exploration/hazardSaveEffects';
import {compileEnvironmentalSaveProfile} from './environmentalSaveCompilation';
import {bindEnvironmentalSaveProfile} from './environmentalSaveBinding';
import {isRecord,isNonemptyString} from '../core/predicates';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';

type Trigger={kind:'touch-latch';target:'triggering-creature'}|{kind:'tripwire-entry';target:'fixed-square';sideFeet:number}|{kind:'tripwire-pull-or-sever';target:'source-radius';radiusFt:number}|{kind:'proximity';distanceFt:number;target:'living-source-radius';radiusFt:number};
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0;
const basicRows:HazardSaveEffect['rows']={criticalSuccess:{multiplier:0},success:{multiplier:.5},failure:{multiplier:1},criticalFailure:{multiplier:2}};
const plainDamage='(\\d+d(?:4|6|8|10|12|20)(?:\\+\\d+)?)\\[(acid|cold|electricity|fire|force|mental|poison|sonic|spirit|vitality|void|piercing|slashing|bludgeoning)\\]';
const check='\\(@Check\\[(fortitude|reflex|will)\\|dc:(\\d+)\\|basic\\] save\\)';
const single=new RegExp('^<p><strong>Trigger</strong> A creature grasps the door latch directly or with a tool</p>\\s*<hr />\\s*<p><strong>Effect</strong> The trap deals @Damage\\['+plainDamage+'\\] damage to the triggering creature '+check+'\\.</p>$');
const square=new RegExp('^<p><strong>Trigger</strong> A creature steps into the square with the web tripwire\\.</p>\\s*<hr />\\s*<p><strong>Effect</strong> All creatures in the trap\'s (\\d+)-foot square take @Damage\\['+plainDamage+'\\] damage '+check+'\\.</p>$');
const mixedSteam=/^<p><strong>Trigger<\/strong> The trip wire is pulled or severed, typically because a creature walked through the square with the trip wire<\/p>\s*<hr \/>\s*<p><strong>Effect<\/strong> Steam erupts from the pipes, dealing @Damage\[(\d+d\d+)\[bludgeoning\],(\d+d\d+)\[fire\]\]\{(\d+d\d+) bludgeoning damage and (\d+d\d+) fire damage\} \(@Check\[(reflex)\|dc:(\d+)\|basic\|name:Avoid the erupting steam\|traits:mechanical,trap,hazard\]\) to all creatures within (\d+) feet\. Creatures that critically fail their save are knocked @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Prone\]\.<\/p>$/;
const choirPattern=/^<p><strong>Trigger<\/strong> A creature moves within (\d+) feet of the section of floor from which the choir can arise<\/p><hr \/><p><strong>Effect<\/strong> The choir rises, and its song deals @Damage\[\((\d+d\d+\+\d+)\)\[mental\]\] damage to living creatures within (\d+) feet of the souls' spectral forms\. Affected creatures must each attempt a @Check\[will\|dc:(\d+)\|traits:damaging-effect\] save\.<\/p><hr \/><p><strong>Critical Success<\/strong> The creature is unaffected\.<\/p>\s*<p><strong>Success<\/strong> The creature takes half damage and becomes @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Frightened\]\{Frightened (\d+)\}\.<\/p>\s*<p><strong>Failure<\/strong> The creature takes full damage and becomes @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Frightened\]\{Frightened (\d+)\}\.<\/p>\s*<p><strong>Critical Failure<\/strong> The creature takes double damage\. It also becomes @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Frightened\]\{Frightened (\d+)\} and @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Fleeing\] for (\d+) round\.<\/p>$/;
/** Recognize complete one-shot save reaction clauses.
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
 const text=action.description.value,one=single.exec(text),area=square.exec(text),steam=mixedSteam.exec(text),choir=choirPattern.exec(text);
 if(!one&&!area&&!steam&&!choir)return;
 const match=one??area,offset=one?1:2;
 const formula=choir?choir[2]:steam?steam[1]:match![offset],damageType=choir?'mental':steam?'bludgeoning':match![offset+1],save=(choir?'will':steam?steam[5]:match![offset+2]) as HazardSaveEffect['save'],dc=Number(choir?choir[4]:steam?steam[6]:match![offset+3]);
 const sideFeet=area?Number(area[1]):0,radiusFt=choir?Number(choir[3]):steam?Number(steam[7]):0;
 if(!positive(dc)||!isReviewedAmountFormula(formula)||area&&(!positive(sideFeet)||sideFeet%5!==0||sideFeet>60)||
    steam&&(steam[1]!==steam[3]||steam[2]!==steam[4]||!isReviewedAmountFormula(steam[2])||!positive(radiusFt)||radiusFt%5!==0||radiusFt>60))return;
 if(choir&&(!positive(Number(choir[1]))||!positive(radiusFt)||radiusFt%5!==0||radiusFt>60||choir.slice(5).some(n=>!positive(Number(n)))))return;
 const trigger:Trigger=choir?{kind:'proximity',distanceFt:Number(choir[1]),target:'living-source-radius',radiusFt}:steam?{kind:'tripwire-pull-or-sever',target:'source-radius',radiusFt}:one?{kind:'touch-latch',target:'triggering-creature'}:{kind:'tripwire-entry',target:'fixed-square',sideFeet};
 const rows=structuredClone(basicRows);
 if(steam)rows.criticalFailure.prone=true;
 if(choir){
  rows.success.conditions=[{name:'Frightened',value:Number(choir[5])}];
  rows.failure.conditions=[{name:'Frightened',value:Number(choir[6])}];
  rows.criticalFailure.conditions=[{name:'Frightened',value:Number(choir[7])},{name:'Fleeing',durationRounds:Number(choir[8])}];
 }
 const profile:HazardSaveEffect={sourceId,traits:[...new Set([...sys.traits.value,...action.traits.value] as string[])],magical:sys.traits.value.includes('magical'),save,dc,formula,damageType,...(steam?{extraPackets:[{formula:steam[2],type:'fire'}]}:{}),rows};
 const compiled=compileEnvironmentalSaveProfile(profile);
 const bound=bindEnvironmentalSaveProfile(profile,compiled.steps);
 if(!bound)return;
 return {sourceId,triggerId:item.id,trigger,profile:bound,steps:compiled.steps,plan:compiled.plan,
  status:'effect-bound' as const,fullHazardExecutable:false,blockers:['detection-and-disable-authority','placement-and-trigger-dispatch','area-and-response-authority','transaction-owner']};
}
