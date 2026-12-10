import {compileRankValue} from './foundry-effect-rank-values.mjs';
import {materializeSourceRank} from './foundry-spell-compiler.mjs';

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

// Restrict source heightening to target-only patches. The existing Foundry
// materializer owns cumulative rank layers. Never infer extra recipients
// from descriptive text or silently drop a changed mechanic.
export function compileDefenseTargetRanks(source){
 const sys=source?.system,base=sys?.level?.value,h=sys?.heightening;
 const count=target=>{
  const m=/^(1 creature|([2-9]|10) creatures)$/.exec(target??'');
  return m?Number(m[2]??1):undefined;
 };
 if(!Number.isSafeInteger(base)||base<1||base>10||!count(sys.target?.value)||
    Object.keys(sys.overlays??{}).length)return;
 if(h!=null&&(!exact(h,['type','levels'])||h.type!=='fixed'||!object(h.levels)||
    !Object.entries(h.levels).every(([rank,patch])=>/^(?:[1-9]|10)$/.test(rank)&&Number(rank)>base&&
      exact(patch,['target'])&&exact(patch.target,['value'])&&!!count(patch.target.value))))return;
 const profiles={};
 try{
  for(let rank=base;rank<=10;rank++){
   const {system}=materializeSourceRank(source,rank),max=count(system.target?.value);
   if(!max||rank>base&&max<profiles[rank-1])return;
   profiles[rank]=max;
  }
 }catch{return;}
 return profiles;
}

/** Source-reviewed ordinary finite allied spell subset. Caller must verify
 * exact source/dependency fingerprints and review the complete description
 * (including gear, exceptions and target disposition) before admission.
 * Emit the existing damage-defense primitive, not a new interpreter. */
export function compileSelectedDefenseSpell(source,effect){
 const sys=source?.system,d=effect?.system?.duration,base=sys?.level?.value;
 if(source?.type!=='spell'||source.parentId!==null||!source.publication?.remaster||
    effect?.type!=='effect'||effect.parentId!==null||!effect.publication?.remaster||
    typeof effect.name!=='string'||!effect.name.startsWith('Spell Effect: ')||
    !sys?.description?.value?.includes('@UUID[Compendium.pf2e.spell-effects.Item.'+effect.name+']')||
    !['1','2','3'].includes(sys.time?.value)||sys.area||sys.defense||sys.requirements||sys.cost?.value||
    sys.counteraction||sys.ritual||!Array.isArray(sys.rules)||sys.rules.length||
    !exact(sys.damage,[])||sys.duration?.sustained!==false||
    !d||d.sustained!==false||d.expiry!=='turn-start'||!['rounds','minutes'].includes(d.unit)||
    !Number.isSafeInteger(d.value)||d.value<1||d.value*(d.unit==='minutes'?10:1)>600)return;
 const rangeText=sys.range?.value,m=/^([1-9][0-9]*) feet$/.exec(rangeText??'');
 const rangeFt=rangeText==='touch'?5:m?Number(m[1]):0;
 if(!Number.isSafeInteger(rangeFt)||rangeFt<5||rangeFt>10000)return;
 const unit=d.unit==='rounds'?'round':'minute';
 if(sys.duration.value!==d.value+' '+unit+(d.value===1?'':'s'))return;
 const choices=compileSelectedDefenseRules(effect.system.rules,base),targetRanks=compileDefenseTargetRanks(source);
 if(!choices||!targetRanks)return;
 const profiles={};
 for(const [rank,alternatives] of Object.entries(choices.profiles)){
  profiles[rank]=Object.fromEntries(Object.entries(alternatives).map(([key,defense])=>[key,[
   {primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[defense],duration:{value:d.value,unit}}}
  ]]));
 }
 return {sourceId:source.id,dependencyId:effect.id,baseRank:base,cost:Number(sys.time.value),rangeText,rangeFt,
  targetRanks,choice:{flag:choices.flag,prompt:choices.prompt,rankSource:choices.rankSource,alternatives:choices.alternatives},profiles};
}

// Every alternative must compile through the existing registry. The resulting
// profile contains no executable default and no live expression.
export function selectedDefenseProgramRow(plan,compilePrimitiveSteps){
 if(!plan||typeof compilePrimitiveSteps!=='function')return;
 const profiles={};
 for(const [rank,alternatives] of Object.entries(plan.profiles)){
  for(const steps of Object.values(alternatives)){
   const compiled=compilePrimitiveSteps(steps);
   if(compiled.status!=='compiled-unbound'||compiled.issues.length)return;
  }
  profiles[rank]={alternatives};
 }
 return {baseRank:plan.baseRank,castChoice:plan.choice,targetRanks:plan.targetRanks,profiles};
}
