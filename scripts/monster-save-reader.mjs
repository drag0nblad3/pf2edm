// Generic reader for Foundry creature save abilities (AGENTS.md plan step 3).
// Turns one bestiary action item into the ReviewedSaveAbility mechanics shape
// purely from its inline enrichers (@Check, @Damage, @Template, condition
// @UUID links) and degree-of-success paragraphs. No per-item translation.
//
// Fail closed: every sentence of the description must be consumed by a
// recognized clause, so an item is never run in part. Anything else (riders,
// lingering areas, immunity windows, Requirements, Strikes, afflictions,
// random tables, linked effect items) returns {reason} and stays manual.

// Mirrors of the runtime validators (reviewedSaveAbility.ts, spellSaveOutcomes.ts);
// tests/runtime-monster-save-abilities.test.ts proves every record passes them.
export const SAVE_TRAITS=new Set(['auditory','visual','mental','fear','concentrate','manipulate','incapacitation','magical','arcane','divine','occult','primal','emotion','fire','cold','electricity','acid','sonic','poison','air','water','earth','wood','metal','light','darkness','force','spirit','vitality','void','mindshift','psyche','psychic']);
export const DAMAGE_TYPES=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
const CONDITIONS=new Map([['drained','Drained'],['doomed','Doomed'],['frightened','Frightened'],['slowed','Slowed'],['stunned','Stunned'],['clumsy','Clumsy'],['enfeebled','Enfeebled'],['sickened','Sickened'],['stupefied','Stupefied'],['dazzled','Dazzled'],['blinded','Blinded'],['deafened','Deafened'],['fatigued','Fatigued'],['fleeing','Fleeing'],['prone','Prone'],['off-guard','Off-Guard'],['immobilized','Immobilized']]);
const VALUED=new Set(['Drained','Doomed','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied']);
// Conditions that end or recover by their own core rule; any other condition
// needs a stated duration, or the item stays manual.
const SELF_ENDING=new Set(['Frightened','Sickened','Stunned','Prone','Drained','Doomed']);
const MAGIC=new Set(['arcane','divine','occult','primal','magical']);

const DEGREES=[['Critical Success','criticalSuccess'],['Success','success'],['Failure','failure'],['Critical Failure','criticalFailure']];
// Any of these in text that no clause consumed means the item says something
// the reader cannot run.
const BLOCKED=/\d|\b(?:terrain|start|end|turns?|lasts?|remains?|minutes?|hours?|days?|rounds?|persistent|if|unless|except|instead|additional(?:ly)?|also|half|double|strikes?|grab(?:bed)?|restrained|temporar(?:y|ily)|penalty|bonus|speeds?|enters?|begins?|chooses?|either|or|spells?|effects?|immun(?:e|ity)|can['’]t|cannot|only|doesn['’]t|don['’]t|not|no|critical(?:ly)?|success|succeeds?|fail(?:s|ed|ure)?|hits?|push(?:es|ed)?|pull(?:s|ed)?|knock(?:s|ed)?|moves?|teleports?|all(?:y|ies)|enem(?:y|ies)|non|other|another|again|sustain(?:s|ed)?|until|while|heal(?:s|ing)?|hp|hit points|dies|die|dead|destroyed|roll(?:s|ed)?|regardless|can|may|hears?|see|sees|sight|adjacent|touch(?:es|ing)?|one|two|three|four|once|twice|second|first|swarm|space|weapon|reach|aura|resist(?:ance)?|weakness|exposed|affliction|stage|onset|disease|curse|poison(?:ed)?|unconscious|dying|wounded|grappled?|reaction|trigger|requirements?|frequency|effect)\b|@|\[\[|⟦/i;

const strip=html=>String(html).replace(/<\/p>|<br\s*\/?>|<hr\s*\/?>|<\/li>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').split('\n').map(s=>s.trim()).filter(Boolean);

/** Replace enrichers with ⟦Kn⟧ tokens so sentence splitting never cuts one. */
function tokenize(text,table){
 return text
  .replace(/\[\[\/gmr (1d(\d+)) #Recharge [^\]]*\]\]\{1d\d+ rounds?\}/g,(_,f,s)=>{table.push({k:'R',sides:Number(s)});return '⟦R'+(table.length-1)+'⟧';})
  .replace(/@(Check|Damage|Template|UUID|Localize)\[((?:[^\[\]]|\[[^\[\]]*\])*)\](?:\{([^}]*)\})?/g,(_,k,body,label)=>{table.push({k,body,label});return '⟦'+k[0]+(table.length-1)+'⟧';})
  .replace(/\[\[[^\]]*\]\](?:\{[^}]*\})?/g,()=>{table.push({k:'X'});return '⟦X'+(table.length-1)+'⟧';});
}
const sentences=line=>line.split(/(?<=[.!?])\s+(?=[A-Z⟦(])/).map(s=>s.trim()).filter(Boolean);
const tokens=(s,k)=>[...s.matchAll(new RegExp('⟦'+k+'(\\d+)⟧','g'))].map(m=>Number(m[1]));

function parseCheck(body){
 const parts=body.split('|'),head=parts.shift().replace(/^type:/,'');
 if(!['fortitude','reflex','will'].includes(head))return;
 let dc,basic=false;
 for(const p of parts){
  if(p==='basic')basic=true;
  else if(/^dc:\d+$/.test(p))dc=Number(p.slice(3));
  else if(!/^(options|traits|name):/.test(p))return;
 }
 return dc?{save:head,dc,basic}:undefined;
}
function splitTop(s){const out=[];let depth=0,cur='';for(const c of s){if(c==='['||c==='(')depth++;if(c===']'||c===')')depth--;if(c===','&&depth===0){out.push(cur);cur='';}else cur+=c;}out.push(cur);return out;}
function parseDamage(body){
 const [formulaPart,...opts]=body.split('|');
 if(opts.some(o=>!/^options:/.test(o)))return;
 const out=[];
 for(const raw of splitTop(formulaPart)){
  const m=/^\(?([0-9d+ ]+)\)?\[([a-z]+)\]$/.exec(raw.trim());
  if(!m||!DAMAGE_TYPES.has(m[2]))return;
  const formula=m[1].replace(/\s/g,'');
  if(!/^(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})(?:\+(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})){0,3}$/.test(formula))return;
  out.push({formula,type:m[2]});
 }
 return out.length&&new Set(out.map(d=>d.type)).size===out.length?out:undefined;
}
function parseTemplate(body){
 const parts=body.split('|'),shape=parts.shift().replace(/^type:/,'');
 if(!['burst','cone','line','emanation'].includes(shape))return;
 let distance;
 for(const p of parts){if(/^distance:\d+$/.test(p))distance=Number(p.slice(9));else return;}
 return distance>0&&distance%5===0?{shape,distance}:undefined;
}
function parseCondition(entry){
 const m=/^Compendium\.pf2e\.conditionitems\.Item\.([A-Za-z-]+)$/.exec(entry.body);
 const name=m&&CONDITIONS.get(m[1].toLowerCase());
 if(!name)return;
 const label=(entry.label??m[1]).trim(),v=/^([A-Za-z-]+)(?: (\d+))?$/.exec(label);
 if(!v||v[1].toLowerCase()!==m[1].toLowerCase())return;
 const value=v[2]===undefined?undefined:Number(v[2]);
 if(VALUED.has(name)!==(value!==undefined))return;
 return value===undefined?{name}:{name,value};
}
function duration(text){
 if(!text)return;
 const m=/^for (1 round|(\d+) rounds|1 minute)$/.exec(text.trim());
 if(!m)return null;
 const rounds=m[1]==='1 round'?1:m[1]==='1 minute'?10:Number(m[2]);
 // A duration in rounds ends at the start of the source's turn (Player Core).
 return {durationRounds:rounds,expiresOn:'caster',expiresAt:'start'};
}
/** "⟦U1⟧", "⟦U1⟧ and ⟦U2⟧", "⟦U1⟧, ⟦U2⟧, and ⟦U3⟧" */
function conditionList(s,table){
 const ids=tokens(s,'U');
 if(!ids.length||s.replace(/⟦U\d+⟧/g,'#').replace(/,? and /g,', ').split(', ').some(x=>x!=='#'))return;
 const list=ids.map(i=>parseCondition(table[i]));
 return list.every(Boolean)&&new Set(list.map(c=>c.name)).size===list.length?list:undefined;
}
function withDuration(list,d){
 if(d===null)return;
 return list.map(c=>d?{...c,...d}:SELF_ENDING.has(c.name)?c:undefined).every(Boolean)?list.map(c=>d?{...c,...d}:c):undefined;
}
const SUBJECT='(?:The creature|The target|The affected creature)';
function degreeBody(body,table,hasDamage){
 let m;
 if(new RegExp('^(?:'+SUBJECT+' is unaffected|No effect|'+SUBJECT+' takes no damage)\\.$').test(body))return {damageMultiplier:0,conditions:[]};
 if(hasDamage&&(m=new RegExp('^'+SUBJECT+' takes (half|full|double) damage\\.$').exec(body)))return {damageMultiplier:{half:0.5,full:1,double:2}[m[1]],conditions:[]};
 if(hasDamage&&(m=new RegExp('^'+SUBJECT+' takes (half|full|double) damage and (?:is|becomes|falls) (.+?)( for [^.]+)?\\.$').exec(body))){
  const list=conditionList(m[2],table),conditions=list&&withDuration(list,duration(m[3]));
  return conditions&&{damageMultiplier:{half:0.5,full:1,double:2}[m[1]],conditions};
 }
 if((m=new RegExp('^'+SUBJECT+' (?:is|becomes|falls) (.+?)( for [^.]+)?\\.$').exec(body))){
  const list=conditionList(m[1],table),conditions=list&&withDuration(list,duration(m[2]));
  // A conditions-only degree of a damaging non-basic save would be ambiguous.
  return conditions&&!hasDamage?{damageMultiplier:0,conditions}:undefined;
 }
}
/** "A creature that fails its save is ⟦U⟧ (⟦U⟧ on a critical failure) for 1 minute." */
function failClause(s,table){
 const p=/^(?:A creature|Creatures|Each creature|Any creature|Those|A target|The target) (?:that|who) (fails?|critically fails?)(?: (?:its|their|the|this) save)? also takes? ⟦D(\d+)⟧ damage\.$/.exec(s);
 if(p){
  const entry=table[Number(p[2])],m=/^([1-9]\d?d(?:4|6|8|10|12)|\d{1,3})\[persistent,([a-z]+)\]$/.exec(entry.body);
  if(!m||!DAMAGE_TYPES.has(m[2]))return;
  const persistent=[{formula:m[1],type:m[2]}];
  return {failure:[],criticalFailure:[],failurePersistent:/critically/.test(p[1])?undefined:persistent,criticalPersistent:persistent};
 }

 const m=/^(?:A creature|Creatures|Each creature|Any creature|Those|A target|The target) (?:that|who) (fails?|critically fails?)(?: (?:its|their|the|this) save)? (?:also )?(?:is |are |becomes? |falls? |is also |are also )(.+?)(?: \((.+?) on a critical failure\))?( for [^.()]+)?\.$/.exec(s);
 if(!m)return;
 const d=duration(m[4]);
 const fail=conditionList(m[2],table),crit=m[3]?conditionList(m[3],table):fail;
 if(!fail||!crit)return;
 const failure=withDuration(fail,d),criticalFailure=withDuration(crit,d);
 if(!failure||!criticalFailure)return;
 return /critically/.test(m[1])?{failure:[],criticalFailure}:{failure,criticalFailure};
}

// A nonbasic save-or-condition clause is a complete four-degree table.
// Recognize only literal condition names/UUIDs and explicit duration syntax;
// unknown modifiers, immunity clauses and affliction riders remain unread.
function simpleConditionList(text,table){
 const pieces=text.split(/,? and |, /);
 const list=pieces.map(piece=>{
  const token=/^⟦U(\d+)⟧$/.exec(piece);
  if(token)return parseCondition(table[Number(token[1])]);
  const m=/^([A-Za-z-]+)(?: (\d+))?$/.exec(piece);
  const name=m&&CONDITIONS.get(m[1].toLowerCase());
  if(!name||VALUED.has(name)!==(m[2]!==undefined))return;
  return m[2]===undefined?{name}:{name,value:Number(m[2])};
 });
 return list.length&&list.every(Boolean)&&new Set(list.map(c=>c.name)).size===list.length?list:undefined;
}
function simpleConditionDuration(text,table,defaultDuration){
 const match=/^(.+?)( for (?:1 round|\d+ rounds|1 minute))?$/.exec(text);
 if(!match)return;
 const list=simpleConditionList(match[1],table);
 return list&&withDuration(list,match[2]?duration(match[2]):defaultDuration);
}
function saveOrCondition(sentence,table){
 const m=/^(Each creature (?:in the (?:area|line|cone|burst)|within the mist)|The (?:target|creature)) must succeed(?: at)? (?:a )?⟦C(\d+)⟧ (?:save|saving throw) or (?:become |be |fall )(.+)\.$/.exec(sentence);
 if(!m)return;
 const check=parseCheck(table[Number(m[2])].body);
 if(!check||check.basic)return;
 const split=/^(.+?)(?: \((?:or )?(.+) on a critical failure\))?$/.exec(m[3]);
 if(!split)return;
 const failure=simpleConditionDuration(split[1],table);
 if(!failure)return;
 const baseDuration=/ for (1 round|\d+ rounds|1 minute)$/.exec(split[1]);
 const d=baseDuration?duration('for '+baseDuration[1]):undefined;
 const criticalFailure=split[2]?( /^((?:1 round|\d+ rounds|1 minute))$/.test(split[2])?withDuration(failure.map(({name,value})=>value===undefined?{name}:{name,value}),duration('for '+split[2])):simpleConditionDuration(split[2],table,d)):failure;
 if(!criticalFailure)return;
 return {check,failure,criticalFailure,area:m[1].startsWith('Each creature')};
}

/** Read one Foundry creature action item. Returns {mechanics} or {reason}. */
export function readMonsterSaveAbility(item){
 const sys=item.system??{};
 if(item.type!=='action'||sys.actionType?.value!=='action'||![1,2,3].includes(sys.actions?.value))return {reason:'not-an-activity'};
 if(Array.isArray(sys.rules)&&sys.rules.length)return {reason:'has-rule-elements'};
 const traits=[...(sys.traits?.value??[])];
 if(!traits.every(t=>SAVE_TRAITS.has(t)))return {reason:'unsupported-trait'};
 let frequency='unlimited';
 if(sys.frequency){
  if(sys.frequency.max===1&&sys.frequency.per==='PT1M')frequency={kind:'recharge',clock:'round',delay:{kind:'fixed',rounds:10}};
  else return {reason:'unsupported-frequency'};
 }
 const table=[];
 const lines=strip(sys.description?.value??'').map(l=>tokenize(l,table));
 if(table.some(t=>t.k==='Localize'||t.k==='X'))return {reason:'unread-macro'};
 const outcomes={},body=[];
 for(let line of lines){
  if(/^Frequency /.test(line)){
   if(line==='Frequency once per minute'&&frequency==='unlimited'){frequency={kind:'recharge',clock:'round',delay:{kind:'fixed',rounds:10}};continue;}
   if(line==='Frequency once per minute'&&frequency.kind==='recharge'&&frequency.delay.rounds===10)continue;
   return {reason:'unsupported-frequency'};
  }
  if(/^(Requirements?|Trigger) /.test(line))return {reason:'requirement-or-trigger'};
  line=line.replace(/^Effect /,'');
  const d=DEGREES.find(([label])=>line.startsWith(label+' '));
  if(d){if(outcomes[d[1]])return {reason:'duplicate-degree'};outcomes[d[1]]=line.slice(d[0].length+1).trim();continue;}
  body.push(...sentences(line));
 }
 let check,damage,template,range,single=false,recharge,fail,conditional;
 for(let s of body){
  // A separate direct-target introduction can supply the range for a
  // following nonbasic condition-only save. Only complete, simple throws
  // are admitted here; resource requirements or other clauses stay manual.
  const direct=/^The [\w'’ -]+ throws (?:an?|the) [\w ,'-]+ at a creature within (\d+) feet\.$/.exec(s);
  if(direct){if(range||single||template)return {reason:'ambiguous-target'};range=Number(direct[1]);single=true;continue;}
  const clause=saveOrCondition(s,table);
  if(clause){if(check||conditional||Object.keys(outcomes).length)return {reason:'multiple-save-clauses'};check=clause.check;conditional=clause;continue;}
  if(/⟦R\d+⟧/.test(s)){
   const r=tokens(s,'R');
   if(r.length!==1||recharge||!(/^[\w'’ ,()-]+? can['’]t (?:use )?[\w'’ -]+? again for ⟦R\d+⟧\.$/.test(s)||/^[\w'’ ,()-]+ can use (?:this ability|[\w'’ -]+) once every ⟦R\d+⟧\.$/.test(s)))return {reason:'unread-recharge'};
   recharge=table[r[0]].sides;continue;
  }
  if(/^(?:A creature|Creatures|Each creature|Any creature|Those|A target|The target) (?:that|who) (?:critically )?fails?/.test(s)){
   if(fail)return {reason:'unread-sentence'};
   fail=failClause(s,table);if(!fail)return {reason:'unread-fail-clause'};continue;
  }
  const c=tokens(s,'C'),dm=tokens(s,'D'),tp=tokens(s,'T');
  if(tokens(s,'U').length)return {reason:'unread-link'};
  let rest=s;
  if(c.length||dm.length||tp.length){
   if(c.length>1||dm.length>1||tp.length>1||c.length&&check||dm.length&&damage||tp.length&&template)return {reason:'multiple-enrichers'};
   if(c.length&&!(check=parseCheck(table[c[0]].body)))return {reason:'unread-check'};
   if(dm.length&&!(damage=parseDamage(table[dm[0]].body)))return {reason:'unread-damage'};
   if(tp.length&&!(template=parseTemplate(table[tp[0]].body)))return {reason:'unread-template'};
   const r=/\b(?:within|up to) (\d+) feet(?: of (?:it|itself|them|themself|him|her))?/.exec(rest);
   if(r){if(range)return {reason:'multiple-ranges'};range=Number(r[1]);rest=rest.replace(r[0],'');}
   if(/\b(?:a|one) (?:creature|target)\b/.test(rest))single=true;
   rest=rest.replace(/⟦[CDT]\d+⟧/g,'').replace(/\b(?:damage|save|saving throw|basic)\b/gi,'').replace(/\bmust attempt\b/gi,'');
  }
  if(BLOCKED.test(rest))return {reason:'unread-sentence'};
 }
 if(!check)return {reason:'no-save'};
 if(conditional&&((conditional.area?!template:!single||!range||!!template)||damage||fail||Object.keys(outcomes).length))return {reason:'unsupported-conditional-target'};
 if(recharge){if(frequency!=='unlimited'||![4,6,8,10,12].includes(recharge))return {reason:'unsupported-frequency'};frequency={kind:'recharge',clock:'round',delay:{kind:'die',sides:recharge}};}
 // Target geometry
 let target;
 if(template){
  if(single)return {reason:'ambiguous-target'};
  if(template.shape==='burst'){if(!range)return {reason:'burst-without-range'};target={kind:'area',shape:'burst',rangeFt:range,sizeFt:template.distance,includeOrigin:false};}
  else{if(range)return {reason:'ambiguous-target'};target={kind:'area',shape:template.shape,rangeFt:template.distance,sizeFt:template.distance,includeOrigin:false};}
 }else{
  if(!single||!range)return {reason:'unread-target'};
  target={kind:'single-hostile',rangeFt:range};
 }
 // Degrees of success
 const none={damageMultiplier:0,conditions:[]};
 let table4;
 if(conditional){
  table4={criticalSuccess:none,success:none,failure:{damageMultiplier:0,conditions:conditional.failure},criticalFailure:{damageMultiplier:0,conditions:conditional.criticalFailure}};
 }else if(check.basic){
  if(Object.keys(outcomes).length)return {reason:'basic-with-degrees'};
  if(!damage)return {reason:'basic-without-damage'};
  table4={criticalSuccess:none,success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:fail?.failure??[],...(fail?.failurePersistent?{persistent:fail.failurePersistent}:{})},criticalFailure:{damageMultiplier:2,conditions:fail?.criticalFailure??[],...(fail?.criticalPersistent?{persistent:fail.criticalPersistent}:{})}};
 }else{
  if(fail)return {reason:'fail-clause-on-non-basic'};
  if(DEGREES.some(([,k])=>!outcomes[k]))return {reason:'missing-degrees'};
  table4={};
  for(const [,k] of DEGREES){
   const o=degreeBody(outcomes[k],table,!!damage);
   if(!o)return {reason:'unread-degree'};
   table4[k]=o;
  }
  if(DEGREES.every(([,k])=>table4[k].damageMultiplier===0&&!table4[k].conditions.length))return {reason:'no-outcome'};
 }
 return {mechanics:{actions:sys.actions.value,traits,save:check.save,dc:check.dc,magical:traits.some(t=>MAGIC.has(t)),target,damage:damage??[],frequency,outcomes:table4}};
}
