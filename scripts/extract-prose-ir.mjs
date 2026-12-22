// Prose extraction (slice 3.3): reads a creature's save activity (a breath, a
// shriek, a gaze) from its pinned text into static mechanics. Works purely from
// the inline enrichers (@Check, @Damage, @Template, condition @UUID links),
// degree-of-success paragraphs and a few closed sentence forms, for any
// creature. compile-entries.ts decides DNI first and emits the result.
//
// Fail closed: every sentence of the description must be consumed by a
// recognized clause, so an item is never run in part. Anything else (lingering
// areas, Requirements, Strikes, afflictions, random tables, linked effect
// items) returns {reason} and stays uncompiled.

// Mirrors of the runtime validators (reviewedSaveAbility.ts, spellSaveOutcomes.ts);
// tests/save-activity-entries.test.ts proves every played entry passes them.
export const SAVE_TRAITS=new Set(['auditory','visual','mental','fear','concentrate','manipulate','incapacitation','magical','arcane','divine','occult','primal','emotion','fire','cold','electricity','acid','sonic','poison','air','water','earth','wood','metal','light','darkness','force','spirit','vitality','void','mindshift','psyche','psychic','nonlethal','holy','unholy']);
export const DAMAGE_TYPES=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
const CONDITIONS=new Map([['drained','Drained'],['doomed','Doomed'],['frightened','Frightened'],['slowed','Slowed'],['stunned','Stunned'],['clumsy','Clumsy'],['enfeebled','Enfeebled'],['sickened','Sickened'],['stupefied','Stupefied'],['dazzled','Dazzled'],['blinded','Blinded'],['deafened','Deafened'],['fatigued','Fatigued'],['fleeing','Fleeing'],['prone','Prone'],['off-guard','Off-Guard'],['immobilized','Immobilized'],['confused','Confused'],['paralyzed','Paralyzed']]);
const VALUED=new Set(['Drained','Doomed','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied']);
// Conditions that end or recover by their own core rule; any other condition
// needs a stated duration, or the item stays manual.
const SELF_ENDING=new Set(['Frightened','Sickened','Stunned','Prone','Drained','Doomed']);
const MAGIC=new Set(['arcane','divine','occult','primal','magical']);

const DEGREES=[['Critical Success','criticalSuccess'],['Success','success'],['Failure','failure'],['Critical Failure','criticalFailure']];
// Any of these in text that no clause consumed means the item says something
// the reader cannot run.
const BLOCKED=/\d|\b(?:on the ground|unattended|living|undead|terrain|start|end|turns?|lasts?|remains?|minutes?|hours?|days?|rounds?|persistent|if|unless|except|instead|additional(?:ly)?|also|half|double|strikes?|grab(?:bed)?|restrained|temporar(?:y|ily)|penalty|bonus|speeds?|enters?|begins?|chooses?|either|or|spells?|effects?|immun(?:e|ity)|can['’]t|cannot|only|doesn['’]t|don['’]t|not|no|critical(?:ly)?|success|succeeds?|fail(?:s|ed|ure)?|hits?|push(?:es|ed)?|pull(?:s|ed)?|knock(?:s|ed)?|moves?|teleports?|all(?:y|ies)|enem(?:y|ies)|non|other|another|again|sustain(?:s|ed)?|until|while|heal(?:s|ing)?|hp|hit points|dies|die|dead|destroyed|roll(?:s|ed)?|regardless|can|may|hears?|see|sees|sight|adjacent|touch(?:es|ing)?|one|two|three|four|once|twice|second|first|swarm|space|weapon|reach|aura|resist(?:ance)?|weakness|exposed|affliction|stage|onset|disease|curse|poison(?:ed)?|unconscious|dying|wounded|grappled?|reaction|trigger|requirements?|frequency|effect)\b|@|\[\[|⟦/i;

const strip=html=>String(html).replace(/<\/p>|<br\s*\/?>|<hr\s*\/?>|<\/li>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').split('\n').map(s=>s.trim()).filter(Boolean);

/** Replace enrichers with ⟦Kn⟧ tokens so sentence splitting never cuts one. */
function tokenize(text,table){
 return text
  .replace(/\[\[\/gmr (1d(\d+)) #Recharge [^\]]*\]\](?:\{1d\d+ rounds?\}| rounds(?=\.))/g,(_,f,s)=>{table.push({k:'R',sides:Number(s)});return '⟦R'+(table.length-1)+'⟧';})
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
const spans={'1 minute':60,'10 minutes':600,'1 hour':3600,'24 hours':86400},span='('+Object.keys(spans).join('|')+')';
const everyDegree=['criticalSuccess','success','failure','criticalFailure'];
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** "Creatures are then temporarily immune for 1 minute." Unless the text limits
 * it to this creature's ability, it does not matter whose ability it was. */
function immuneClause(s,name){
 const to='(?: to (?:the effect|this ability|(?:further )?'+escape(name)+'s?|(this|that) [a-z -]+[\'’]s? '+escape(name)+'))?';
 const all=new RegExp('^(?:Regardless of (?:the|its|their) (?:results?|outcomes?)(?: of (?:the|its|their) (?:save|saving throw))?, )?(?:a|the|each|any|affected )?(?: ?(?:affected )?(?:creatures?|targets?|enemy))(?: that attempts? (?:the|this) save)? (?:is|are) (?:then )?temporarily immune'+to+' for '+span+'\\.$','i').exec(s);
 if(all)return {seconds:spans[all[2]],scope:all[1]?'same-caster':'all-casters',degrees:everyDegree};
 const saved=new RegExp('^(?:A|Any) creature that (critically )?succeeds(?: (?:at|on) (?:its|the|this) save)? is temporarily immune'+to+' for '+span+'\\.$').exec(s);
 if(saved)return {seconds:spans[saved[3]],scope:saved[2]?'same-caster':'all-casters',degrees:saved[1]?['criticalSuccess']:['criticalSuccess','success']};
}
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
/** "Prone (or 1 minute on a critical failure)": the same conditions for longer,
 * or other conditions with the first duration. */
function degreePair(text,table){
 const split=/^(.+?)(?: \((?:or )?(.+?) on a critical failure\))?( for [^.()]+)?$/.exec(text);
 if(!split)return;
 const tail=split[3]?duration(split[3]):undefined,own=/^(.+?)( for (?:1 round|\d+ rounds|1 minute))?$/.exec(split[1]);
 if(split[3]&&own[2])return;
 const d=own[2]?duration(own[2]):tail;
 const list=simpleConditionList(own[1],table),failure=list&&withDuration(list,d);
 if(!failure)return;
 if(!split[2])return {failure,criticalFailure:failure};
 const longer=/^(?:1 round|\d+ rounds|1 minute)$/.test(split[2]);
 const worse=longer?withDuration(list,duration('for '+split[2])):simpleConditionDuration(split[2],table,d);
 if(!worse)return;
 // "Dazzled and slowed 1 (or slowed 2 ...)" worsens one condition and keeps the
 // other. A list that shares only some names could mean either, so it is unread.
 const shared=worse.filter(c=>failure.some(x=>x.name===c.name)).length;
 if(shared&&shared<worse.length)return;
 return {failure,criticalFailure:shared?failure.map(c=>worse.find(x=>x.name===c.name)??c):worse};
}
function failClause(s,table){
 const p=/^(?:A creature|Creatures|Each creature|Any creature|Those|A target|The target) (?:that|who) (fails?|critically fails?)(?: (?:its|their|the|this) save)? also takes? ⟦D(\d+)⟧ damage\.$/.exec(s);
 if(p){
  const entry=table[Number(p[2])],m=/^([1-9]\d?d(?:4|6|8|10|12)|\d{1,3})\[persistent,([a-z]+)\]$/.exec(entry.body);
  if(!m||!DAMAGE_TYPES.has(m[2]))return;
  const persistent=[{formula:m[1],type:m[2]}];
  return {failure:[],criticalFailure:[],failurePersistent:/critically/.test(p[1])?undefined:persistent,criticalPersistent:persistent};
 }

 const m=/^(?:A creature|Creatures|Each creature|Any creature|Those|A target|The target) (?:that|who) (fails?|critically fails?)(?: (?:its|their|the|this) save)? (?:also )?(?:is |are |becomes? |falls? )(?:also )?(?:knocked )?(.+)\.$/.exec(s);
 const pair=m&&degreePair(m[2],table);
 if(!pair||/critically/.test(m[1])&&/ on a critical failure/.test(m[2]))return;
 return /critically/.test(m[1])?{failure:[],criticalFailure:pair.failure}:pair;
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
 const m=/^(Each creature|All creatures|Creatures|Each enemy|All enemies|Enemies|The (?:target|creature)) ?(in the (?:area|line|cone|burst|emanation)|in this area|within the mist|(?:in|within) (?:an? )?⟦T\d+⟧)? must (?:each )?succeed(?: at)? (?:a )?⟦C(\d+)⟧ (?:save|saving throw) or (?:become |be |fall )(?:knocked )?(.+)\.$/.exec(sentence);
 if(!m||!!m[2]===m[1].startsWith('The '))return;
 const check=parseCheck(table[Number(m[3])].body),pair=degreePair(m[4],table);
 if(!check||check.basic||!pair)return;
 return {check,...pair,area:!!m[2],enemies:/enem/i.test(m[1])};
}

const fixed=rounds=>({kind:'recharge',clock:'round',delay:{kind:'fixed',rounds}});
/** Read one Foundry creature action item. Returns {mechanics} or {reason}. */
export function readSaveActivity(item){
 const sys=item.system??{};
 if(item.type!=='action'||sys.actionType?.value!=='action'||![1,2,3].includes(sys.actions?.value))return {reason:'not-an-activity'};
 if(Array.isArray(sys.rules)&&sys.rules.length)return {reason:'has-rule-elements'};
 const traits=[...(sys.traits?.value??[])];
 if(!traits.every(t=>SAVE_TRAITS.has(t)))return {reason:'unsupported-trait'};
 // One use per period. Longer periods than a fight stay uncompiled except the
 // day, which has its own clock.
 const periods={round:{kind:'scope',scope:'round',limit:1},day:{kind:'scope',scope:'day',limit:1},PT1M:fixed(10),PT10M:fixed(100)};
 const spoken={round:'round',day:'day',PT1M:'minute',PT10M:'10 minutes'};
 let per=sys.frequency?.per,frequency='unlimited';
 if(sys.frequency){
  if(sys.frequency.max!==1||!Object.hasOwn(periods,per))return {reason:'unsupported-frequency'};
  frequency=periods[per];
 }
 const table=[];
 const lines=strip(sys.description?.value??'').map(l=>tokenize(l,table));
 if(table.some(t=>t.k==='Localize'||t.k==='X'))return {reason:'unread-macro'};
 const outcomes={},body=[];
 let immunity,enemies=false;
 /** Several clauses may grant one immunity; two different ones are unread. */
 const grant=g=>{
  if(!immunity){immunity=g;return true;}
  if(immunity.seconds!==g.seconds||immunity.scope!==g.scope||g.degrees.some(x=>immunity.degrees.includes(x)))return false;
  immunity={...immunity,degrees:everyDegree.filter(x=>immunity.degrees.includes(x)||g.degrees.includes(x))};return true;
 };
 for(let line of lines){
  if(/^Frequency /.test(line)){
   const said=Object.keys(periods).find(k=>line.replace(/\.$/,'')==='Frequency once per '+spoken[k]);
   if(!said||per&&per!==said)return {reason:'unsupported-frequency'};
   per=said;frequency=periods[said];continue;
  }
  if(/^(Requirements?|Trigger) /.test(line))return {reason:'requirement-or-trigger'};
  line=line.replace(/^Effect /,'');
  const d=DEGREES.find(([label])=>line.startsWith(label+' '));
  if(d){if(outcomes[d[1]])return {reason:'duplicate-degree'};
   const body=line.slice(d[0].length+1).trim(),immune=new RegExp('^(.+?) and (?:is |are )?temporarily immune(?: to '+escape(item.name)+')? for '+span+'\\.$').exec(body);
   if(immune&&!grant({seconds:spans[immune[2]],scope:'all-casters',degrees:[d[1]]}))return {reason:'unread-immunity'};
   outcomes[d[1]]=immune?immune[1]+'.':body;continue;}
  body.push(...sentences(line));
 }
 let check,damage,template,range,single=false,recharge,fail,conditional;
 for(let s of body){
  // A separate direct-target introduction can supply the range for a
  // following nonbasic condition-only save. Only complete, simple throws
  // are admitted here; resource requirements or other clauses stay manual.
  const direct=/^The [\w'’ -]+ throws (?:an?|the) [\w ,'-]+ at a creature within (\d+) feet\.$/.exec(s);
  if(direct){if(range||single||template)return {reason:'ambiguous-target'};range=Number(direct[1]);single=true;continue;}
  const after=new RegExp('^(.+?), after which (?:they are|it is) (temporarily immune.+)$').exec(s);
  const immune=immuneClause(after?'The creature is '+after[2]:s,item.name);
  if(immune){if(!grant(immune))return {reason:'unread-immunity'};if(!after)continue;s=after[1]+'.';}
  const clause=saveOrCondition(s,table);
  if(clause){if(check||conditional||Object.keys(outcomes).length)return {reason:'multiple-save-clauses'};check=clause.check;conditional=clause;enemies||=clause.enemies;
   const area=tokens(s,'T');
   if(area.length&&(template||!(template=parseTemplate(table[area[0]].body))))return {reason:'unread-template'};
   continue;}
  if(/⟦R\d+⟧/.test(s)){
   const r=tokens(s,'R');
   // "Can't use Blast or its ray attack" also locks something else.
   if(r.length!==1||recharge||/ or /.test(s)||!(/^[\w'’ ,()-]+? can(?:['’]t|not) (?:use )?[\w'’ -]+?(?: again)? for ⟦R\d+⟧\.$/.test(s)||/^[\w'’ ,()-]+ can use (?:this ability|[\w'’ -]+) once every ⟦R\d+⟧(?: rounds)?\.$/.test(s)))return {reason:'unread-recharge'};
   recharge=table[r[0]].sides;continue;
  }
  const wait=/^[\w'’ ,()-]+? can(?:['’]t|not) (?:use )?[\w'’ -]+? again for (1 round|[2-9] rounds|1 minute)\.$/.exec(s);
  if(wait){if(frequency!=='unlimited'||/ or /.test(s))return {reason:'unread-recharge'};frequency=fixed(wait[1]==='1 minute'?10:Number(wait[1][0]));continue;}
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
   const r=/\b(?:within|up to|to a range of|with a range of) (\d+) feet(?: of (?:it|itself|them|themself|him|her))?/.exec(rest);
   if(r){if(range)return {reason:'multiple-ranges'};range=Number(r[1]);rest=rest.replace(r[0],'');}
   if(/\b(?:a|one) (?:creature|target)\b/.test(rest))single=true;
   rest=rest.replace(/⟦[CDT]\d+⟧/g,'').replace(/\b(?:damage|save|saving throw|basic)\b/gi,'').replace(/\bmust attempt\b/gi,'');
  }
  // The area spares allies when the text says whom it affects: "each enemy in".
  const foes=tp.length||dm.length?/\b(?:each enemy|all enemies|(?:^|[^a-z])enemies) (?:in (?:the area|a|an)|within)?/i.exec(rest):null;
  if(foes){if(/\ball(?:y|ies)\b|creatures?/i.test(rest))return {reason:'unread-sentence'};enemies=true;rest=rest.replace(foes[0],'');}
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
 return {mechanics:{actions:sys.actions.value,traits,save:check.save,dc:check.dc,magical:traits.some(t=>MAGIC.has(t)),target,damage:damage??[],frequency,outcomes:table4,...(immunity?{immunity}:{}),...(enemies?{hostileOnly:true}:{}),...(target.kind==='area'&&traits.includes('visual')?{requiresVisualOrigin:true}:{})}};
}
