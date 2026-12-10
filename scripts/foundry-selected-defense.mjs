import {compileRankValue} from './foundry-effect-rank-values.mjs';

// Offline source-shape compilation only. The reviewed caller must still
// bind the exact linked effect, actual cast rank, duration and ownership.
// Never evaluate a Foundry flag or expression in the live resolver.
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=256;

/** A bounded choice of one fixed damage defense, with one reviewed
 * rank source. Additional rules or predicates remain uncompiled. */
export function compileSelectedDefenseRules(rules,baseRank){
 if(!Number.isSafeInteger(baseRank)||baseRank<1||baseRank>10||!Array.isArray(rules)||rules.length!==2)return;
 const choice=rules.find(r=>r?.key==='ChoiceSet');
 const defense=rules.find(r=>r?.key==='Resistance'||r?.key==='Weakness');
 if(!exact(choice,['key','flag','prompt','choices'])||!exact(defense,['key','type','value'])||
    !text(choice.flag)||!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(choice.flag)||!text(choice.prompt)||
    defense.type!=='{item|flags.system.rulesSelections.'+choice.flag+'}'||
    !Array.isArray(choice.choices)||choice.choices.length<2||choice.choices.length>damageTypes.size||
    !choice.choices.every(c=>exact(c,['label','value'])&&text(c.label)&&damageTypes.has(c.value))||
    new Set(choice.choices.map(c=>c.value)).size!==choice.choices.length)return;
 const amount=compileRankValue(defense.value);
 if(!amount)return;
 const kind=defense.key==='Resistance'?'resistance':'weakness';
 const alternatives=choice.choices.map(c=>({key:c.value,sourceLabel:c.label}));
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const value=amount.rankValues?amount.rankValues.find(r=>r.rank===rank)?.value:amount.value;
  if(!Number.isSafeInteger(value)||value<=0)return;
  profiles[rank]=Object.fromEntries(alternatives.map(c=>[c.key,{defense:kind,damageType:c.key,value}]));
 }
 return {flag:choice.flag,prompt:choice.prompt,rankSource:amount.rankSource??'fixed',alternatives,profiles};
}
