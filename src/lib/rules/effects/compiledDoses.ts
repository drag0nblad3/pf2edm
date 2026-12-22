import type {CompiledEntry,EffectDefinition,Json} from '../core/contracts';
import {itemEntries} from '../imports/compiledEntries';

/** What a compiled timed drink grants, in the shape the live dose owner reads. */
export interface CompiledDose {
 formula?:string;bonus:number;seconds:number;traits:readonly string[];category:'potion'|'elixir';
 fortitudeOnly?:true;willBonus?:true;fearBonus?:number;fearSuccessUpgrade?:true;resistanceType?:string;landSpeed?:true;darkvision?:true;
 temporaryHp?:true;fastHealing?:true;perceptionBonus?:true;discoveryBonus?:number;climbSpeed?:number;swimSpeed?:number;swimEqualsLand?:true;flySpeed?:number;
}
type Grant=Readonly<Record<string,Json>>;
export const ITEM_HEAL='item.heal',ITEM_TIMED='item.timed-effect';

/** One key per distinct set of grants the live owner can play in full. Any
 * other set is refused, never played in part. */
function live(grants:readonly Grant[]):Omit<CompiledDose,'seconds'|'category'>|undefined{
 const [a,b,c]=grants,value=Number(a?.value),traits=(a?.traits??[]) as readonly string[],shape=grants.map(g=>[g.kind,g.save??g.movement??g.sense??''].join(':')).join();
 const plain={bonus:value,traits:[] as readonly string[]};
 switch(shape){
  case 'save-modifier:all':return traits.length?{bonus:value,traits}:undefined;
  case 'save-modifier:fortitude':return traits.length?{bonus:value,traits,fortitudeOnly:true}:undefined;
  case 'save-modifier:will,save-modifier:will':case 'save-modifier:will,save-modifier:will,save-degree:':
   return traits.length||JSON.stringify(b.traits)!=='["fear"]'?undefined:{...plain,willBonus:true,fearBonus:Number(b.value),...(c?{fearSuccessUpgrade:true}:{})};
  case 'resistance:':return {...plain,resistanceType:String(a.damageType)};
  case 'speed-modifier:':return a.type==='status'?{...plain,landSpeed:true}:undefined;
  case 'sense:darkvision':return {...plain,bonus:1,darkvision:true};
  case 'temporary-hp-each-turn:':return {...plain,temporaryHp:true};
  case 'fast-healing:':return {...plain,fastHealing:true};
  case 'perception-modifier:,perception-modifier:':return b.finding==='secret-doors-and-traps'?{...plain,perceptionBonus:true,discoveryBonus:Number(b.value)}:undefined;
  case 'speed:climb,skill-modifier:':return b.skill==='athletics'&&b.action==='climb'?{...plain,bonus:Number(b.value),climbSpeed:Number(a.feet)}:undefined;
  case 'speed:swim':return a.feet==='land-speed'?{...plain,bonus:1,swimEqualsLand:true}:{...plain,bonus:Number(a.feet),swimSpeed:Number(a.feet)};
  case 'speed:fly':return {...plain,bonus:Number(a.feet),flySpeed:Number(a.feet)};
 }
}
/** Healing, timed grant or both, from an item's one compiled use. */
export function compiledDose(effects:readonly EffectDefinition[],itemTraits:readonly string[]):{formula?:string;dose?:CompiledDose}|undefined{
 const heal=effects.find(e=>e.type===ITEM_HEAL),timed=effects.find(e=>e.type===ITEM_TIMED);
 if(!effects.length||effects.some(e=>e!==heal&&e!==timed)||heal&&typeof heal.data.formula!=='string')return;
 const formula=heal?String(heal.data.formula):undefined,healing=formula?{formula}:{};
 if(!timed)return healing;
 const grants=Array.isArray(timed.data.grants)?live(timed.data.grants as readonly Grant[]):undefined,category=(['potion','elixir'] as const).filter(t=>itemTraits.includes(t));
 if(!grants||category.length!==1||!Number.isSafeInteger(timed.data.seconds))return;
 return {...healing,dose:{...healing,...grants,seconds:Number(timed.data.seconds),category:category[0]}};
}
function doseOf(entry:CompiledEntry):[string,CompiledDose][]{
 const action=entry.actions.find(a=>a.automation==='automated');
 if(!action||action.target.kind!=='drinker')return [];
 const compiled=compiledDose(action.effects,(action.traits.action??[]).map(t=>t.id));
 if(!compiled)throw Error('Unsupported compiled dose: '+entry.sourceId);
 return compiled.dose?[[entry.sourceId,compiled.dose]]:[];
}
/** Every timed drink that plays from its compiled entry. */
export const compiledDoses:Readonly<Record<string,CompiledDose>>=Object.fromEntries(itemEntries.flatMap(doseOf));
