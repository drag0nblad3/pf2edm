import type {Predicate} from '../core/contracts';
import {isPredicate} from '../core/predicates';
import {formulaFacts} from '../core/foundryFormula';
import {translatePredicate} from './foundryTranslation.mjs';

/** Facts every owned-statistic consumer derives from the owner itself, so a
 * formula that reads only these is never missing a value at roll time. Ranks
 * use Foundry's 0–4 scale from the native proficiency bonus (0/2/4/6/8). */
type RankSource={level?:number;skillRanks?:Partial<Record<string,number>>;skills?:Partial<Record<string,number|{profRank?:number}>>};
export function ownerFormulaFacts(owner:RankSource):Record<string,number>{
 const facts:Record<string,number>={};
 if(Number.isSafeInteger(owner.level)&&owner.level!>=-1)facts['self:level']=owner.level!;
 const names=new Set([...Object.keys(owner.skillRanks??{}),...Object.keys(owner.skills??{})]);
 for(const s of names){
  const stat=owner.skills?.[s],rank=owner.skillRanks?.[s]??(typeof stat==='object'?stat.profRank:undefined);
  if(typeof rank==='number'&&[0,2,4,6,8].includes(rank))facts['self:skill:'+s+':rank']=rank/2;
 }
 return facts;
}
const ownerFact=(key:string)=>key==='self:level'||/^self:skill:[a-z]+:rank$/.test(key);

/** A literal integer, or a pinned formula whose every input is an owner fact.
 * Skill-rank inputs need the owner's rank: an owner without one fails closed. */
export function admissibleOwnedValue(value:unknown):boolean{
 if(typeof value==='number')return Number.isSafeInteger(value);
 try{return formulaFacts(value).every(ownerFact);}catch{return false;}
}

/** Slugs a sibling AdjustModifier targets inside the same source. */
export function linkedSlugs(rules:readonly Record<string,unknown>[]):Set<string>{
 return new Set(rules.filter(r=>r.key==='AdjustModifier'&&r.ignored!==true&&typeof r.slug==='string').map(r=>r.slug as string));
}

const modes=['add','subtract','multiply','upgrade','downgrade','override'];
/** Foundry AdjustModifier against a sibling slugged modifier of the same
 * source. Adjustments of native or foreign modifiers stay unbound. */
export function translateOwnedAdjustModifier(raw:Record<string,unknown>,rules:readonly Record<string,unknown>[],
 options:ReadonlyMap<string,string>,numericFacts?:ReadonlyMap<string,string>,nativeTarget=false){
 if(Object.keys(raw).some(k=>!['key','selector','slug','mode','value','predicate','ignored'].includes(k))||
    (raw.ignored!==undefined&&raw.ignored!==false)||typeof raw.slug!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(raw.slug)||
    typeof raw.mode!=='string'||!modes.includes(raw.mode))return {code:'unsupported-adjustment-shape'} as const;
 if(!nativeTarget&&!rules.some(r=>r!==raw&&r.key==='FlatModifier'&&r.ignored!==true&&r.slug===raw.slug))
  return {code:'unbound-adjustment-target'} as const;
 if(!admissibleOwnedValue(raw.value))return {code:'dynamic-value'} as const;
 const translated=translatePredicate(Object.hasOwn(raw,'predicate')?raw.predicate:[],new Map(options),new Map(numericFacts??[]));
 if(translated.status!=='candidate'||!('predicate' in translated)||!isPredicate(translated.predicate))
  return {code:translated.code??'unmapped-adjustment-predicate'} as const;
 return {predicate:translated.predicate as Predicate,data:{slug:raw.slug,mode:raw.mode,value:raw.value as number|string}} as const;
}

// Bound native candidates have distinct windows; their slugs are never
// matched against arbitrary sheet totals or sibling feat modifiers.
export type NativeAdjustmentWindow='bow-range-penalty'|'free-hand-fist-parry';
const nativeAdjustmentWindows={
 'bow-range-penalty':{selector:'strike-attack-roll',slug:'range-penalty',mode:'add',predicate:['item:group:bow'],option:'item:group:bow'},
 'free-hand-fist-parry':{selector:'ac',slug:'parry-bonus',mode:'upgrade',predicate:[{not:'hands-free:0'}],option:'hands-free:0'},
} as const;
export function translateNativeModifierAdjustment(raw:Record<string,unknown>){
 if(raw.key!=='AdjustModifier'||typeof raw.value!=='number'||!Number.isSafeInteger(raw.value)||raw.value<1||raw.value>4)return;
 for(const [window,b] of Object.entries(nativeAdjustmentWindows)){
  if(raw.selector!==b.selector||raw.slug!==b.slug||raw.mode!==b.mode||JSON.stringify(raw.predicate)!==JSON.stringify(b.predicate))continue;
  const t=translateOwnedAdjustModifier(raw,[],new Map([[b.option,b.option]]),undefined,true);
  if(!('code' in t))return {window:window as NativeAdjustmentWindow,...t};
 }
}
