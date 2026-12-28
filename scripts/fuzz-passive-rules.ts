// Differential check of compiled passive rules (slice 3.2). The oracle reads
// the raw pinned Rule Element with its own small predicate and formula reader,
// never the compiler's, and must agree with what the shared registry applies.
import {healSpellBonus,persistentRecovery,hoodFact,resonantFact} from '../src/lib/rules/imports/wornRules';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {CompiledEntry,Predicate,RandomSource} from '../src/lib/rules/core/contracts';
import type {SourceDoc} from './compile-entries';

const registry=new RuleRegistry();
type Facts={level:number;rank:number};

/** Foundry predicate semantics over a set of true roll options. */
export function sourcePredicate(raw:unknown,on:ReadonlySet<string>):boolean{
 if(raw===undefined)return true;
 if(typeof raw==='string')return on.has(raw);
 if(Array.isArray(raw))return raw.every(x=>sourcePredicate(x,on));
 const entries=Object.entries(raw as object),list=(v:unknown)=>(v as unknown[]).map(x=>sourcePredicate(x,on));
 if(entries.length===2&&'if' in (raw as object)){const r=raw as {if:unknown;then:unknown};return !sourcePredicate(r.if,on)||sourcePredicate(r.then,on);}
 const [[op,value]]=entries;
 switch(op){
  case 'not':return !sourcePredicate(value,on);
  case 'and':return list(value).every(Boolean);
  case 'or':return list(value).some(Boolean);
  case 'nand':return !list(value).every(Boolean);
  case 'nor':return !list(value).some(Boolean);
  case 'xor':return list(value).filter(Boolean).length===1;
  case 'lte':return on.has(String((value as unknown[])[0])); // in range
  case 'iff':return new Set(list(value)).size<2;
 }
 throw Error('No oracle for predicate operator '+op);
}

/** The arithmetic subset pinned formulas use. Reads nothing but the facts. */
export function sourceValue(raw:unknown,facts:Facts):number{
 if(typeof raw==='number')return raw;
 if(raw&&typeof raw==='object'&&Array.isArray((raw as {brackets?:unknown}).brackets)){
  const {field,brackets}=raw as {field?:string;brackets:{start?:number;end?:number;value:unknown}[]};
  if(field!==undefined&&field!=='actor|level'&&field!=='actor|system.details.level.value')throw Error('No oracle for bracket field '+field);
  const row=brackets.find(b=>(b.start??-Infinity)<=facts.level&&facts.level<=(b.end??Infinity));
  return row?sourceValue(row.value,facts):0;
 }
 const tokens=String(raw).match(/@[\w.]+|[a-z]+|\d+(?:\.\d+)?|[-+*/(),]|\S/g)??[];
 let at=0;
 const take=(t:string)=>{if(tokens[at++]!==t)throw Error('No oracle for formula '+String(raw));};
 const calls:Record<string,(...n:number[])=>number>={floor:Math.floor,ceil:Math.ceil,min:Math.min,max:Math.max,
  clamp:(v,low,high)=>Math.min(high,Math.max(low,v)),ternary:(test,yes,no)=>test?yes:no,
  gte:(a,b)=>+(a>=b),gt:(a,b)=>+(a>b),lte:(a,b)=>+(a<=b),lt:(a,b)=>+(a<b),eq:(a,b)=>+(a===b)};
 const atom=():number=>{
  const t=tokens[at++]??'';
  if(t==='-')return -atom();
  if(t==='('){const v=sum();take(')');return v;}
  if(/^\d/.test(t))return Number(t);
  if(t==='@actor.level')return facts.level;
  if(/^@actor\.system\.skills\.[a-z]+\.rank$/.test(t))return facts.rank;
  if(!Object.hasOwn(calls,t))throw Error('No oracle for formula '+String(raw));
  take('(');
  const args=[sum()];
  while(tokens[at]===','){at++;args.push(sum());}
  take(')');
  return calls[t](...args);
 };
 const product=():number=>{let v=atom();while(tokens[at]==='*'||tokens[at]==='/')v=tokens[at++]==='*'?v*atom():v/atom();return v;};
 const sum=():number=>{let v=product();while(tokens[at]==='+'||tokens[at]==='-')v=tokens[at++]==='+'?v+product():v-product();return v;};
 const value=sum();
 if(at!==tokens.length)throw Error('No oracle for formula '+String(raw));
 return value;
}

const optionsOf=(p:Predicate|undefined,found=new Set<string>()):Set<string>=>{
 if(!p)return found;
 if('option' in p)found.add(p.option);
 else if('not' in p)optionsOf(p.not,found);
 else for(const child of 'all' in p?p.all:'any' in p?p.any:[])optionsOf(child,found);
 return found;
};
const strings=(raw:unknown,found=new Set<string>()):Set<string>=>{
 if(typeof raw==='string')found.add(raw);
 else if(raw&&typeof raw==='object')for(const v of Object.values(raw))strings(v,found);
 return found;
};
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const statistics:Record<string,readonly string[]>={'saving-throw':['fortitude','reflex','will'],'skill-check':skills,'attack-roll':['attack']};

const order=['criticalFailure','failure','success','criticalSuccess'];
/** A published change of degree, worked out from its words. */
function changedDegree(degree:string,change:string|undefined):string{
 if(!change)return degree;
 const at=order.indexOf(degree),steps=change.startsWith('two-')?2:1;
 return change.startsWith('to-')?order[['critical-failure','failure','success','critical-success'].indexOf(change.slice(3))]:order[Math.max(0,Math.min(3,at+(change.endsWith('better')?steps:-steps)))];
}
/** Each named statistic's own check, at every degree, and one it does not name. */
function checkDegrees(raw:Record<string,unknown>,rules:CompiledEntry['rules'],on:ReadonlySet<string>,targets:readonly string[]):void{
 for(const statistic of [...targets,targets.includes('perception')?'attack':'perception'])for(const degree of order){
  const adjustment=raw.adjustment as Record<string,string>,active=targets.includes(statistic)&&sourcePredicate(raw.predicate,on);
  const expected=active?changedDegree(degree,adjustment[degree]??adjustment.all):degree,mine=rules.filter(r=>r.data.selector===statistic);
  const kind=['fortitude','reflex','will'].includes(statistic)?'save':['perception','attack'].includes(statistic)?statistic as 'attack':'skill';
  const out=registry.collect(mine,{actorId:'owner',targetIds:[],actionId:'degree',source:rules[0].source,traits:{},options:[...on],facts:{},roll:{id:'degree',kind,selector:statistic,subjectId:'owner'}});
  const found=out.degreeAdjustments.filter(a=>(a.from as readonly string[]).includes(degree)),got=found.reduce((d,a)=>a.to??order[Math.max(0,Math.min(3,order.indexOf(d)+a.shift!))],degree);
  if(out.issues.length||found.length>1||got!==expected)throw Error('options ['+[...on].join(', ')+'], '+statistic+' '+degree+': expected '+expected+', got '+got);
 }
}
export interface PassiveResult {readonly rules:number;readonly cases:number;readonly failures:readonly string[]}
/** Every option combination up to 2^6, then a seeded sample, across levels and
 * ranks. Each statistic of the source rule must receive its value exactly when
 * the source predicate holds, and nothing else may be contributed. */
export function checkPassiveRules(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,samples=64):PassiveResult{
 const failures:string[]=[],byIndex=new Map<number,CompiledEntry['rules'][number][]>();
 let cases=0;
 for(const rule of entry.rules){
  const index=Number(/\/rule:(\d+):/.exec(rule.id.slice(entry.sourceId.length))?.[1]??NaN);
  byIndex.set(index,[...(byIndex.get(index)??[]),rule]);
 }
 for(const [index,rules] of byIndex){
  const raw=doc.system.rules?.[index] as Record<string,unknown>|undefined,label=entry.sourceId+' rule '+index;
  if(!raw){failures.push(label+': no source rule');continue;}
  // No roll collects a mark, a land-derived Speed, an attack, a Dexterity cap, what goggles
  // do for bombs, a resonance, or what a staff does for Heal and recovery; fuzz-worn-entries.ts checks what they do.
  if(['RollOption','BaseSpeed','DexterityModifierCap','EphemeralEffect','Strike'].includes(String(raw.key))||String(raw.selector).startsWith('alchemical-bomb-')||rules.some(r=>optionsOf(r.predicate).has(resonantFact)||optionsOf(r.predicate).has(hoodFact)))continue;
  if(rules.some(r=>r.type===healSpellBonus||r.type===persistentRecovery))continue;
  // Nor does a roll know what an item was made against.
  if(raw.key==='Resistance'&&String(raw.type).startsWith('{item|'))continue;
  // A range limit is one more yes-or-no fact: at the limit, or just past it.
  const limit=Number(/"lte":\["target:distance",(\d+)\]/.exec(JSON.stringify(raw.predicate??[]))?.[1]??0);
  try{
   const names=[...new Set([...strings(raw.predicate),...rules.flatMap(r=>[...optionsOf(r.predicate)])])];
   const all=names.length<=6,total=all?2**names.length:samples;
   const targets=[...new Set((raw.key==='FlatModifier'?[raw.selector].flat():[raw.type].flat()) as string[])].flatMap(s=>raw.key==='FlatModifier'?statistics[s]??[s]:[s]);
   const formula=typeof raw.value!=='number',ranked=JSON.stringify(raw.value??null).includes('.rank');
   for(let i=0;i<total;i++){
    const on=new Set(names.filter((_,bit)=>all?i&1<<bit:random.next()<0.5));
    if(raw.key==='AdjustDegreeOfSuccess'){cases++;checkDegrees(raw,rules,on,[...new Set([raw.selector].flat() as string[])].flatMap(s=>statistics[s]??[s]));continue;}
    for(let level=1;level<=(formula?20:1);level++)for(let rank=0;rank<=(ranked?4:0);rank++){
     cases++;
     const active=sourcePredicate(raw.predicate,on),value=active?sourceValue(raw.value,{level,rank}):0;
     // Foundry drops a zero modifier or defense, so it equals no contribution.
     const expected=value?targets.map(t=>[raw.key,t,raw.key==='FlatModifier'?raw.type??'untyped':'',value].join('|')).sort():[];
     const out=registry.collect(rules,{actorId:'owner',targetIds:[],actionId:entry.sourceId,source:rules[0].source,traits:{},options:[...on],
      facts:{'self:level':level,...(limit?{'target:distance':on.has('target:distance')?limit:limit+5}:{}),...Object.fromEntries(skills.map(s=>['self:skill:'+s+':rank',rank]))},
      roll:{id:entry.sourceId,kind:'damage',selector:'damage-mitigation',subjectId:'owner'}});
     const got=[...out.modifiers.map(m=>['FlatModifier',m.selector,m.type,m.value]),
      ...out.damageDefenses.map(d=>[d.kind==='resistance'?'Resistance':'Weakness',d.require.join('+'),'',d.value])].filter(r=>r[3]!==0).map(r=>r.join('|')).sort();
     if(out.issues.length||JSON.stringify(got)!==JSON.stringify(expected))
      throw Error('options ['+[...on].join(', ')+'], level '+level+', rank '+rank+': expected '+JSON.stringify(expected)+', got '+JSON.stringify(got)+(out.issues.length?' '+out.issues[0].message:''));
    }
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {rules:entry.rules.length,cases,failures};
}
