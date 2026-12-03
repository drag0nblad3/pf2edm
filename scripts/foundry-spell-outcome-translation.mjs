// Evidence-first, deliberately narrow grammar over exact Foundry outcome
// paragraphs and source-resolved condition UUIDs. Not a general prose parser.
import {resolveReference} from './foundry-content-automation.mjs';
const degrees=['criticalSuccess','success','failure','criticalFailure'];
const valued=new Set(['Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied']);
const unvalued=new Set(['Dazzled','Blinded','Deafened','Fatigued','Fleeing','Prone','Immobilized']);
const intrinsic=new Set(['Frightened','Stunned','Sickened','Prone']);
const degreeNames={'critical-success':'criticalSuccess',success:'success',failure:'failure','critical-failure':'criticalFailure'};

function durationSuffix(text){
 const rounds=/^ for (\d+) rounds?$/.exec(text);
 if(rounds&&Number.isSafeInteger(Number(rounds[1]))&&Number(rounds[1])>=1&&Number(rounds[1])<=100)
  return {durationRounds:Number(rounds[1]),expiresOn:'caster',expiresAt:'start'};
 const next=/^ until the (start|end) of (your|its|the target's) next turn$/.exec(text);
 if(next)return {durationRounds:1,expiresOn:next[2]==='your'?'caster':'target',expiresAt:next[1]};
}
function parseCondition(text,archive){
 const m=/^@UUID\[([^\]]+)\](?:\{([^}]+)\})?(.*)$/.exec(text);
 if(!m)return;
 const ref=resolveReference(m[1],archive),doc=archive.docs.get(ref.targetId);
 if(!doc||doc.pack!=='conditions'||doc.type!=='condition')return;
 const name=doc.name;
 if(!valued.has(name)&&!unvalued.has(name))return;
 const label=m[2]??name;
 let value;
 if(valued.has(name)){
  const parts=/^(.+) ([1-9]\d?)$/.exec(label);
  if(!parts||parts[1].toLowerCase()!==name.toLowerCase())return;
  value=Number(parts[2]);
 }else if(label.toLowerCase()!==name.toLowerCase())return;
 const suffix=m[3];
 const duration=suffix?durationSuffix(suffix):undefined;
 if(suffix&&!duration||!suffix&&!intrinsic.has(name))return;
 // Do not reinterpret intrinsic recovery rules as a fixed timed condition.
 if(duration&&intrinsic.has(name))return;
 return {condition:{name,...(value===undefined?{}:{value}),...duration},reference:m[1],targetId:doc.id,match:ref.status};
}

/** Match the entire outcome clause. Unknown words, extra sentences, choices,
 * effects, actions, or conditional branches reject the whole row. */
function parseClause(html,archive,hasDamage){
 const body=/^<strong>\s*(?:Critical Success|Success|Critical Failure|Failure)\s*<\/strong>\s*([^<>]+)\s*<\/p>\s*(?:<p>\s*)?$/i.exec(html.trim())?.[1]?.trim();
 if(!body)return;
 if(/^(?:The target|The creature) is unaffected\.$/.test(body))return {outcome:{damageMultiplier:0,conditions:[]},refs:[]};
 let rest=body.replace(/^(?:The target|The creature) /,'');
 if(rest===body)return;
 let multiplier=0;
 const damage=/^takes (half|full|double|the) damage(?:\.| and (?:is|becomes) )/.exec(rest);
 if(damage){
  if(!hasDamage)return;
  multiplier={half:.5,full:1,double:2,the:1}[damage[1]];
  rest=rest.slice(damage[0].length);
  if(!rest&&damage[0].endsWith('.'))return {outcome:{damageMultiplier:multiplier,conditions:[]},refs:[]};
  if(!rest||damage[0].endsWith('.'))return;
 }else{
  const prefix=/^(?:is|becomes) /.exec(rest);
  if(!prefix||hasDamage)return; // do not guess an omitted damage multiplier
  rest=rest.slice(prefix[0].length);
 }
 if(!rest.endsWith('.'))return;
 const terms=rest.slice(0,-1).split(' and ');
 if(terms.length>4||terms.some(t=>!t))return;
 const parsed=terms.map(t=>parseCondition(t,archive));
 if(parsed.some(x=>!x)||new Set(parsed.map(x=>x.condition.name)).size!==parsed.length)return;
 return {outcome:{damageMultiplier:multiplier,conditions:parsed.map(x=>x.condition)},refs:parsed.map(({condition,...ref})=>ref)};
}
export function compileSimpleSaveOutcomes(hints,archive,hasDamage){
 if(!Array.isArray(hints?.outcomes)||hints.outcomes.length!==4)return;
 const table={},refs=[];
 for(const section of hints.outcomes){
  const degree=degreeNames[section.degree];
  if(!degree||Object.hasOwn(table,degree))return;
  const parsed=parseClause(section.html,archive,hasDamage);
  if(!parsed)return;
  table[degree]=parsed.outcome;
  refs.push(...parsed.refs.map(ref=>({...ref,degree})));
 }
 if(!degrees.every(d=>Object.hasOwn(table,d)))return;
 return {table,refs,reviewRequired:['Check additional clauses outside the four outcome paragraphs','Verify each linked condition and duration against the source','Verify actual target and effect settlement']};
}

/** Numeric target declarations are evidence. "N creatures" alone is not a
 * minimum-count instruction: review whether fewer are permitted. */
export function explicitCreatureCount(target,description='',rank=0){
 if(typeof target!=='string')return;
 if(target.trim()==='1 or 2 creatures')return {min:1,max:2,basis:'explicit-range'};
 const explicit=/^up to ([2-9]|[1-9]\d) creatures$/.exec(target.trim());
 if(explicit)return {min:1,max:Number(explicit[1]),basis:'explicit-range'};
 const fixed=/^([2-9]|[1-9]\d) creatures$/.exec(target.trim());
 if(!fixed)return;
 const count=Number(fixed[1]),words=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
 // A fixed numeric target field is insufficient by itself. Accept only an
 // exact corroborating heightened sentence that is active at this cast rank.
 for(const m of String(description).matchAll(/<strong>Heightened \((\d+)(?:st|nd|rd|th)\)<\/strong>\s*You can target up to ([a-z]+|\d+) creatures\.\s*<\/p>/g)){
  const max=/^\d+$/.test(m[2])?Number(m[2]):words.indexOf(m[2]);
  if(Number(m[1])<=rank&&max===count)return {min:1,max:count,basis:'explicit-heightened-target-clause'};
 }
 return {count,basis:'count-review'};
}
