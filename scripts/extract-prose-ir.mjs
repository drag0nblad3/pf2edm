// Prose extraction (slice 3.3): reads a creature's save activity (a breath, a
// shriek, a gaze) from its pinned text into static mechanics. Works purely from
// the inline enrichers (@Check, @Damage, @Template, condition @UUID links),
// degree-of-success paragraphs and a few closed sentence forms, for any
// creature. compile-entries.ts decides DNI first and emits the result.
//
// Fail closed: every sentence of the description must be consumed by a
// recognized clause, so an item is never run in part. Anything else (areas that
// keep harming, other Requirements, Strikes, afflictions, random tables, linked effect
// items) returns {reason} and stays uncompiled.

// Mirrors of the runtime validators (reviewedSaveAbility.ts, spellSaveOutcomes.ts);
// tests/save-activity-entries.test.ts proves every played entry passes them.
export const SAVE_TRAITS=new Set(['auditory','visual','mental','fear','concentrate','manipulate','incapacitation','magical','arcane','divine','occult','primal','emotion','fire','cold','electricity','acid','sonic','poison','air','water','earth','wood','metal','light','darkness','force','spirit','vitality','void','mindshift','psyche','psychic','nonlethal','holy','unholy']);
export const DAMAGE_TYPES=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
const CONDITIONS=new Map([['drained','Drained'],['doomed','Doomed'],['frightened','Frightened'],['slowed','Slowed'],['stunned','Stunned'],['clumsy','Clumsy'],['enfeebled','Enfeebled'],['sickened','Sickened'],['stupefied','Stupefied'],['dazzled','Dazzled'],['blinded','Blinded'],['deafened','Deafened'],['fatigued','Fatigued'],['fleeing','Fleeing'],['prone','Prone'],['off-guard','Off-Guard'],['immobilized','Immobilized'],['grabbed','Grabbed'],['restrained','Restrained'],['confused','Confused'],['paralyzed','Paralyzed']]);
const VALUED=new Set(['Drained','Doomed','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied']);
// Conditions that end or recover by their own core rule; any other condition
// needs a stated duration, or the item stays manual.
const SELF_ENDING=new Set(['Frightened','Sickened','Stunned','Prone','Drained','Doomed']);
// "Stunned for 1 round" has no value and lasts as long as it says.
const selfEnding=c=>SELF_ENDING.has(c.name)&&(c.name!=='Stunned'||c.value!==undefined);
const MAGIC=new Set(['arcane','divine','occult','primal','magical']);

export const DEGREES=[['Critical Success','criticalSuccess'],['Success','success'],['Failure','failure'],['Critical Failure','criticalFailure']];
// Any of these in text that no clause consumed means the item says something
// the reader cannot run.
export const BLOCKED=/\d|\b(?:on the ground|unattended|living|undead|terrain|start|end|turns?|lasts?|remains?|minutes?|hours?|days?|rounds?|persistent|if|unless|except|instead|additional(?:ly)?|also|half|double|strikes?|grab(?:bed)?|restrained|temporar(?:y|ily)|penalty|bonus|speeds?|enters?|begins?|chooses?|either|or|spells?|effects?|immun(?:e|ity)|can['’]t|cannot|only|doesn['’]t|don['’]t|not|no|critical(?:ly)?|success|succeeds?|fail(?:s|ed|ure)?|hits?|push(?:es|ed)?|pull(?:s|ed)?|knock(?:s|ed)?|moves?|teleports?|all(?:y|ies)|enem(?:y|ies)|non|other|another|again|sustain(?:s|ed)?|until|while|heal(?:s|ing)?|hp|hit points|dies|die|dead|destroyed|roll(?:s|ed)?|regardless|can|may|hears?|see|sees|sight|adjacent|touch(?:es|ing)?|one|two|three|four|once|twice|second|first|swarm|space|weapon|reach|aura|resist(?:ance)?|weakness|exposed|affliction|stage|onset|disease|curse|poison(?:ed)?|unconscious|dying|wounded|grappled?|reaction|trigger|requirements?|frequency|effect|plus|venom)\b|@|\[\[|⟦/i;

export const strip=html=>String(html).replace(/<\/p>|<br\s*\/?>|<hr\s*\/?>|<\/li>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').split('\n').map(s=>s.trim()).filter(Boolean);

/** Replace enrichers with ⟦Kn⟧ tokens so sentence splitting never cuts one. */
export function tokenize(text,table){
 return text
  .replace(/\[\[\/(?:gm)?r (1d(\d+)) #Recharge [^\]]*\]\](?:\{1d\d+ rounds?\}| rounds(?=\.))/g,(_,f,s)=>{table.push({k:'R',sides:Number(s)});return '⟦R'+(table.length-1)+'⟧';})
  .replace(/@(Check|Damage|Template|UUID|Localize)\[((?:[^\[\]]|\[[^\[\]]*\])*)\](?:\{([^}]*)\})?/g,(_,k,body,label)=>{table.push({k,body,label});return '⟦'+k[0]+(table.length-1)+'⟧';})
  .replace(/\[\[[^\]]*\]\](?:\{[^}]*\})?/g,()=>{table.push({k:'X'});return '⟦X'+(table.length-1)+'⟧';});
}
export const sentences=line=>line.split(/(?<=[.!?])\s+(?=[A-Z⟦(])/).map(s=>s.trim()).filter(Boolean);
export const tokens=(s,k)=>[...s.matchAll(new RegExp('⟦'+k+'(\\d+)⟧','g'))].map(m=>Number(m[1]));

export function parseCheck(body){
 const parts=body.split('|'),head=parts.shift().replace(/^type:/,'');
 if(!['fortitude','reflex','will'].includes(head))return;
 let dc,basic=false;
 for(const p of parts){
  if(p==='basic')basic=true;
  else if(/^dc:\d+$/.test(p))dc=Number(p.slice(3));
  else if(!/^(options|traits|name|showDC):/.test(p))return;
 }
 return dc?{save:head,dc,basic}:undefined;
}
function splitTop(s){const out=[];let depth=0,cur='';for(const c of s){if(c==='['||c==='(')depth++;if(c===']'||c===')')depth--;if(c===','&&depth===0){out.push(cur);cur='';}else cur+=c;}out.push(cur);return out;}
export function parseDamage(body){
 const [formulaPart,...opts]=body.split('|');
 if(opts.some(o=>!/^options:/.test(o)))return;
 const out=[],persistent=[];
 for(const raw of splitTop(formulaPart)){
  const m=/^\(?([0-9d+ ]+)\)?\[(persistent,)?([a-z]+)\]$/.exec(raw.trim());
  if(!m||!DAMAGE_TYPES.has(m[3]))return;
  const formula=m[1].replace(/\s/g,'');
  if(!/^(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})(?:\+(?:[1-9]\d?d(?:4|6|8|10|12|20)|\d{1,3})){0,3}$/.test(formula))return;
  // Bleed is always persistent, however it is written.
  (m[2]||m[3]==='bleed'?persistent:out).push({formula,type:m[3]});
 }
 return out.length+persistent.length&&[out,persistent].every(l=>new Set(l.map(d=>d.type)).size===l.length)?{now:out,persistent}:undefined;
}
export function parseTemplate(body){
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
 if(VALUED.has(name)!==(value!==undefined)&&(name!=='Stunned'||value!==undefined))return;
 return value===undefined?{name}:{name,value};
}
function duration(text){
 if(!text)return;
 // Until this creature's next turn starts; "its next turn" would be the target's.
 if(/^until the start of the (?!target|creature)[\w -]+['’]s next turn$/.test(text.trim()))return duration('for 1 round');
 const own=/^until the (start|end) of (?:its|their|the (?:target|creature)['’]s) next turn$/.exec(text.trim());
 if(own)return {durationRounds:1,expiresOn:'target',expiresAt:own[1]};
 if(/^until the end of the (?!target|creature)[\w -]+['’]s next turn$/.test(text.trim()))return {durationRounds:1,expiresOn:'caster',expiresAt:'end'};
 // Rolled when the creature fails, once for each creature.
 const die=/^for 1d(\d+) rounds$/.exec(text.trim());
 if(die)return {durationDie:Number(die[1]),expiresOn:'caster',expiresAt:'start'};
 const m=/^for (\d+) (round|minute|hour)s?$/.exec(text.trim());
 if(!m)return null;
 const rounds=Number(m[1])*{round:1,minute:10,hour:600}[m[2]];
 if(rounds>600)return null;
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
 // "Frightened 3 and fleeing for 1 round" times only the fleeing.
 const timed=c=>d&&!(selfEnding(c)&&list.some(x=>!selfEnding(x)));
 return list.every(c=>timed(c)||selfEnding(c))?list.map(c=>timed(c)?{...c,...d}:c):undefined;
}
const SUBJECT='(?:The creature|The target|The affected creature)';
const spans={'1 minute':60,'10 minutes':600,'1 hour':3600,'24 hours':86400},span='('+Object.keys(spans).join('|')+')';
const everyDegree=['criticalSuccess','success','failure','criticalFailure'];
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** "Creatures are then temporarily immune for 1 minute." Unless the text limits
 * it to this creature's ability, it does not matter whose ability it was. */
function immuneClause(s,name){
 const to='(?: to (?:the effect|this ability|(?:further )?'+escape(name)+'s?|(this|that|the) [a-z -]+[\'’]s? '+escape(name)+'))?';
 const all=new RegExp('^(?:Regardless of (?:the|its|their) (?:save )?(?:results?|outcomes?)(?: of (?:the|its|their) (?:save|saving throw))?, )?(?:a|the|each|any|affected )?(?: ?(?:affected )?(?:creatures?|targets?|enemy))(?: that attempts? (?:the|this) save)? (?:is|are) (?:then )?temporarily immune'+to+' for '+span+'\\.$','i').exec(s);
 if(all)return {seconds:spans[all[2]],scope:all[1]?'same-caster':'all-casters',degrees:everyDegree};
 const saved=new RegExp('^(?:A|Any) creature that (critically )?succeeds(?: (?:at|on) (?:its|the|this) save)? is temporarily immune'+to+' for '+span+'\\.$','i').exec(s);
 if(saved)return {seconds:spans[saved[3]],scope:saved[2]?'same-caster':'all-casters',degrees:saved[1]?['criticalSuccess']:['criticalSuccess','success']};
}
const TIME='(?:for (?:\\d+ (?:round|minute|hour)s?|1d\\d+ rounds)|until the (?:start|end) of (?:its|their|the [\\w -]+[\'’]s) next turn)';
/** "Dazzled for 1 minute and stunned 1": each list with its own duration. */
const LINK='(?:for )?as long as (?:it|they)[\'’](?:s|re) ([a-z-]+)';
function timedConditions(text,table){
 // Cut after each time, so every list keeps its own.
 const parts=text.split(new RegExp('(?<= '+TIME+')(?:,? and |, )(?:(?:is |are |becomes? |falls? )(?:also )?)?')).map(part=>{
  // "Frightened 4 and fleeing for as long as it's frightened": one condition carries the others.
  const link=new RegExp('^(.+?) '+LINK+'$').exec(part);
  if(link){
   const list=simpleConditionList(link[1].replace(/ and (?:is|becomes) /g,' and '),table),parent=CONDITIONS.get(link[2]);
   return list?.length>1&&selfEnding(list[0])&&list[0].name===parent?list.map((c,i)=>i?{...c,expiresWhileCondition:parent}:c):undefined;
  }
  const m=new RegExp('^(.+?)(?: ('+TIME+'))?$').exec(part),list=m&&simpleConditionList(m[1],table);
  return list&&withDuration(list,duration(m[2]));
 });
 if(!parts.every(Boolean))return;
 const all=parts.flat();
 return new Set(all.map(c=>c.name)).size===all.length?all:undefined;
}
/** Take "pushed 10 feet (or 20 feet on a critical failure)" out of a list of
 * results. The rest is an ordinary list of conditions, possibly empty. */
function takeMovement(text){
 const found=[...text.matchAll(/(?:^|(?: and|,) )(pushed|pulled|drawn)(?: back)? (\d+) feet(?: (?:directly )?(?:away from|toward) (?:it|them|you|the [\w '’-]+?))?(?: \((?:or )?(\d+) feet on a critical(?:ly)? fail(?:ure|ed save)\))?(?=$| and |,)/g)];
 if(!found.length)return {text};
 if(found.length>1)return;
 const [all,verb,feet,more]=found[0],move=n=>({direction:verb==='pushed'?'away':'toward',feet:Number(n),...(verb==='drawn'?{center:true}:{})});
 if((verb==='drawn')!==/ toward the center(?= and |,|$)/.test(all))return;
 if([feet,more??feet].some(n=>Number(n)<5||Number(n)>60||Number(n)%5))return;
 return {text:text.replace(all,'').replace(/^ and (?:knocked )?/,''),failure:move(feet),criticalFailure:move(more??feet)};
}
const moved=(conditions,forcedMovement)=>({damageMultiplier:0,conditions,...(forcedMovement?{forcedMovement}:{})});
export function degreeBody(raw,table,hasDamage,failure){
 const body=raw.replace(/\.?$/,'.');
 let m;
 if(new RegExp('^(?:'+SUBJECT+' is unaffected|No effect|'+SUBJECT+' takes no damage)\\.$').test(body))return moved([]);
 if(/^As failure, but for 1 minute\.$/.test(body))return failure?.conditions.length&&failure.conditions.every(c=>c.durationRounds)?{...failure,conditions:failure.conditions.map(c=>({...c,durationRounds:10}))}:undefined;
 // "As failure, but frightened 3" worsens or adds; everything else stays.
 if((m=new RegExp('^As failure,? (?:but|and|except|plus)(?: with)? (?:(?:'+SUBJECT+'|it) (?:is|becomes|falls) |also )?(?:also )?(.+)\\.$','i').exec(body))){
  if(!failure||!failure.conditions.length)return;
  const more=timedConditions(m[1],table)??simpleConditionList(m[1],table);
  if(!more)return;
  const kept=failure.conditions.map(c=>{const n=more.find(x=>x.name===c.name);return n?{...c,...n}:c;}),added=more.filter(c=>!failure.conditions.some(x=>x.name===c.name));
  return added.every(c=>c.durationRounds||c.durationDie||selfEnding(c))?{...failure,conditions:[...kept,...added]}:undefined;
 }
 const multipliers={no:0,half:0.5,full:1,double:2};
 // "takes full damage and 1d6 persistent fire damage", "and no persistent damage".
 const damage=hasDamage?new RegExp('^'+SUBJECT+' takes (no|half|full|double) (?:initial )?damage(?:(?:,? and|,|,? but|,? plus) (?:takes )?(?:(no|half|full|double)? ?(persistent) (?:[a-z]+ )?damage|⟦D(\\d+)⟧(?: damage)?))?(?:\\.$|(?:,? and|,) (?:it )?(?:(?:is|becomes|falls) (?:also )?)?(.+)\\.$)').exec(body):null;
 // "takes 2d8 persistent void damage and becomes drained 1", with no other damage.
 const lasting=!hasDamage&&new RegExp('^'+SUBJECT+' takes ⟦D(\\d+)⟧(?: damage)?(?:\\.$| and (?:(?:is|becomes|falls) )?(.+)\\.$)').exec(body);
 if(lasting){
  const read=parseDamage(table[Number(lasting[1])].body),conditions=lasting[2]?timedConditions(lasting[2],table):[];
  return read&&!read.now.length&&conditions?{...moved(conditions),persistent:read.persistent}:undefined;
 }
 const said=damage?damage[5]??'':new RegExp('^'+SUBJECT+' (?:is|becomes|falls) (.+)\\.$').exec(body)?.[1];
 // A conditions-only degree of a damaging non-basic save would be ambiguous.
 if(said===undefined||hasDamage&&!damage)return;
 const added=damage?.[4]&&parseDamage(table[Number(damage[4])].body);
 if(damage?.[4]&&(!added||added.now.length))return;
 const move=takeMovement(said);
 if(!move)return;
 const conditions=move.text?timedConditions(move.text.replace(/^(?:knocked|falls|is|and is) /,''),table):[];
 return conditions&&{...moved(conditions,move.failure),damageMultiplier:damage?multipliers[damage[1]]:0,...(damage?.[3]?{lingering:damage[2]?multipliers[damage[2]]??0:1}:{}),...(added?{persistent:added.persistent}:{})};
}
/** "A creature that fails its save is ⟦U⟧ (⟦U⟧ on a critical failure) for 1 minute." */
/** "Prone (or 1 minute on a critical failure)": the same conditions for longer,
 * or other conditions with the first duration. */
function degreePair(all,table){
 const move=takeMovement(all);
 if(!move)return;
 const text=move.text,moves=move.failure?{failureMove:move.failure,criticalMove:move.criticalFailure}:{};
 if(!text)return {failure:[],criticalFailure:[],...moves};
 const pair=conditionPair(text.replace(/^knocked /,''),table);
 return pair&&{...pair,...moves};
}
function conditionPair(text,table){
 const split=/^(.+?)(?: \((?:or )?(.+?) on a critical failure\))?( (?:for|until) [^.()]+)?$/.exec(text);
 if(!split)return;
 const tail=split[3]?duration(split[3]):undefined,own=new RegExp('^(.+?)( '+TIME+')?$').exec(split[1]);
 if(split[3]&&own[2])return;
 const d=own[2]?duration(own[2]):tail;
 const list=simpleConditionList(own[1],table),failure=list&&withDuration(list,d);
 if(!failure)return;
 if(!split[2])return {failure,criticalFailure:failure};
 const longer=/^(?:\d+ (?:round|minute|hour)s?|1d\d+ rounds)$/.test(split[2]);
 const worse=longer?withDuration(list,duration('for '+split[2])):simpleConditionDuration(split[2],table,d)??timedConditions(split[2],table);
 if(!worse)return;
 // "Dazzled and slowed 1 (or slowed 2 ...)" worsens one condition and keeps the
 // other. A list that shares only some names could mean either, so it is unread.
 const shared=worse.filter(c=>failure.some(x=>x.name===c.name)).length;
 if(shared===failure.length&&worse.length>shared)return {failure,criticalFailure:worse};
 if(shared&&shared<worse.length)return;
 return {failure,criticalFailure:shared?failure.map(c=>worse.find(x=>x.name===c.name)??c):worse};
}
export function failClause(raw,table){
 // "... as they slip in the greasy blood": colour, when nothing in it is a rule.
 const tail=/ (?:as (?:it|they) |from the )[^.⟦]+(?=\.$)/.exec(raw),s=tail&&!BLOCKED.test(tail[0])?raw.replace(tail[0],''):raw;
 const p=/^(?:A creature|Creatures|Each creature|Any creature|Those|A target|The target) (?:that|who) (fails?|critically fails?)(?: (?:its|their|the|this)(?: (?:Fortitude|Reflex|Will))? (?:saves?|saving throws?)(?: against the [\w ’'-]+?(?= are | is ))?)? (?:also takes?|are covered in burning oil and take|catch fire, taking) ⟦D(\d+)⟧(?: damage)?\.$/.exec(s);
 if(p){
  const read=parseDamage(table[Number(p[2])].body);
  if(!read||read.now.length)return;
  const persistent=read.persistent;
  return {failure:[],criticalFailure:[],failurePersistent:/critically/.test(p[1])?undefined:persistent,criticalPersistent:persistent};
 }

 const m=/^(?:A creature|Creatures|Each creature|Any creature|Those|A target|The target) (?:that|who) (fails?|critically fails?)(?: (?:its|their|the|this)(?: (?:Fortitude|Reflex|Will))? (?:saves?|saving throws?)(?: against the [\w ’'-]+?(?= are | is ))?)? (?:also )?(?:is |are |becomes? |falls? )(?:also )?(.+)\.$/.exec(s);
 const pair=m&&degreePair(m[2],table);
 if(!pair||/critically/.test(m[1])&&/ on a critical failure/.test(m[2]))return;
 return /critically/.test(m[1])?{failure:[],criticalFailure:pair.failure,...(pair.failureMove?{criticalMove:pair.failureMove}:{})}:pair;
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
  if(!name||VALUED.has(name)!==(m[2]!==undefined)&&(name!=='Stunned'||m[2]!==undefined))return;
  return m[2]===undefined?{name}:{name,value:Number(m[2])};
 });
 return list.length&&list.every(Boolean)&&new Set(list.map(c=>c.name)).size===list.length?list:undefined;
}
function simpleConditionDuration(text,table,defaultDuration){
 const match=/^(.+?)( for \d+ (?:round|minute|hour)s?)?$/.exec(text);
 if(!match)return;
 const list=simpleConditionList(match[1],table);
 return list&&withDuration(list,match[2]?duration(match[2]):defaultDuration);
}
function saveOrCondition(said,table){
 // "Any creature within X becomes Y unless they succeed at a Z save" says the same.
 const unless=/^Any creature within (⟦T\d+⟧) becomes (.+) unless (?:they|it) succeeds? at a (⟦C\d+⟧) save\.$/.exec(said);
 const sentence=unless?'Each creature within '+unless[1]+' must succeed at a '+unless[3]+' save or become '+unless[2]+'.':said;
 const m=/^(Each creature|All creatures|Creatures|Any creature|Each enemy|All enemies|Enemies|The (?:target|creature)) ?(in the (?:area|line|cone|burst|emanation)|in this area|within the mist|(?:in|within) (?:an? )?⟦T\d+⟧)? must (?:each )?(?:succeed(?: at)?|attempt) (?:a )?⟦C(\d+)⟧ (?:save|saving throw) or (?:become |be |fall )(.+)\.$/.exec(sentence);
 if(!m||!!m[2]===m[1].startsWith('The '))return;
 const check=parseCheck(table[Number(m[3])].body),pair=degreePair(m[4],table);
 if(!check||check.basic||!pair)return;
 return {check,...pair,area:!!m[2],enemies:/enem/i.test(m[1])};
}

const fixed=rounds=>({kind:'recharge',clock:'round',delay:{kind:'fixed',rounds}});
/** Whom the text leaves out. Each limit it names is recorded and removed, so
 * the sentence then reads like one about every creature. */
function takeRecipients(sentence,limits,item,root){
 const traits=item.system.traits?.value??[],own=root?.system.traits?.value??[];
 let unread=false;
 const s=sentence
  // A troop's or swarm's attack also reaches foes inside its own space.
  .replace(/ in (?:its|their) space and (?=in a )/,' ').replace(/ in their squares or (?=within a )/,' ')
  .replace(/ in (?:its|their|the (?:[\w-]+ )?swarm['’]s) (?:space|area)\b/,()=>{limits.sharesSpace=true;return '';})
  .replace(/\b([Ee]ach|[Aa]ll|[Aa]ny) living (?=creature)/,(_,q)=>{limits.livingOnly=true;return q+' ';})
  .replace(/\bto living creatures\b/,()=>{limits.livingOnly=true;return 'to creatures';})
  .replace(/\b(?:([Ee]ach|[Aa]ll|[Aa]ny) )?([Nn])on-([a-z]+)( creatures?)?\b/,(_,q,n,kind,noun)=>{
   // The creature's own trait, or else its own kind of creature.
   const trait=own.includes(kind);
   if(limits.excludeRecipientTrait||limits.excludeSourceRoot||!trait&&root?.name.toLowerCase()!==kind){unread=true;return '';}
   if(trait)limits.excludeRecipientTrait=kind;else limits.excludeSourceRoot=root.id;
   return q?q+(noun??' creature'):(n==='N'?'C':'c')+(noun??' creature').slice(2);
  })
  .replace(/\b(creatures?|enem(?:y|ies)) on the ground\b/,(_,noun)=>{limits.groundedOnly=true;return noun;})
  .replace(/ each other creature (.+?), friend and foe,/,' each creature $1')
  // Readying its own weapons is part of the volley and asks for nothing more.
  .replace(/^(The [\w -]+?) draws? or reloads? their [\w, ]+?, then launch(?:es)? /,'$1 launch ')
  // The auditory and visual traits already demand this of every recipient,
  // and an unseen creature cannot be targeted.
  .replace(/ (?:that|who) can (hear|see) (?:it|them|the [\w '’-]+?)(?= must\b|,|\.$)/,(all,sense)=>traits.includes(sense==='hear'?'auditory':'visual')?'':all)
  .replace(/\b(an?|one|single) (creature|target) (?:it|they|he|she) can see (?=within \d)/,'$1 $2 ');
 return unread?undefined:s;
}
const inHold=entry=>/^Compendium\.pf2e\.conditionitems\.Item\.(?:Grabbed|Restrained|kWc1fhmv9LBiTuei|VcDeM8A5oI6VqhbM)$/.test(entry.body)&&(/\.(Grabbed|Restrained)$/.exec(entry.body)?.[1]??entry.label);
/** "The seraptis has at least one creature grabbed or restrained." Returns the
 * grips that count, or nothing when it asks for more. A named limb is only
 * known when the creature's one grabbing attack is that limb. */
function holdRequirement(line,table,root){
 const m=/^Requirements? (?:The|An?) [\w '’-]+? has (?:(?:an?|at least one) (living )?creature ⟦U(\d+)⟧(?: or ⟦U(\d+)⟧)?|⟦U(\d+)⟧ a creature)(?: (?:in|with) (?:its|their) ([a-z]+))?\.?$/.exec(line);
 if(!m)return;
 const grips=[m[2]??m[4],m[3]].filter(Boolean).map(i=>inHold(table[Number(i)]));
 if(grips[0]!=='Grabbed'||grips.length>1&&grips[1]!=='Restrained')return;
 if(m[5]){
  const grabs=(root?.items??[]).filter(i=>i.type==='melee'&&(i.system.attackEffects?.value??[]).some(e=>/^(?:improved-)?grab$/.test(e)));
  if(grabs.length!==1||!(m[5]==='jaws'?['jaws','bite']:[m[5]]).includes(grabs[0].name.toLowerCase()))return;
 }
 return {held:grips.length>1?'hold':'grabbed',...(m[1]?{livingOnly:true}:{})};
}
const glyph=/^([123]) ⟦D(\d+)⟧(?: damage)?$/;
/** Read one Foundry creature action item. Returns {mechanics} or {reason}.
 * `root` is the creature, for texts that spare its own kind; `flavor` lists
 * whole sentences reviewed as no rule (ir-overrides.json).
 * With `elsewhere`, the caller holds results of its own, so none may be left here.
 * @param {readonly string[]} [flavor] @param {boolean} [elsewhere] */
export function readSaveActivity(item,root,flavor=[],elsewhere=false){
 const sys=item.system??{};
 if(item.type!=='action'||sys.actionType?.value!=='action'||![1,2,3].includes(sys.actions?.value))return {reason:'not-an-activity'};
 if(Array.isArray(sys.rules)&&sys.rules.length)return {reason:'has-rule-elements'};
 const traits=[...(sys.traits?.value??[])];
 if(!traits.every(t=>SAVE_TRAITS.has(t)))return {reason:'unsupported-trait'};
 // One use per period. Longer periods than a fight stay uncompiled except the
 // day, which has its own clock.
 const periods={round:{kind:'scope',scope:'round',limit:1},day:{kind:'scope',scope:'day',limit:1},PT1M:fixed(10),PT10M:fixed(100),PT1H:fixed(600)};
 const spoken={round:'round',day:'day',PT1M:'minute',PT10M:'10 minutes',PT1H:'hour'},times={1:'once',2:'twice',3:'three times'};
 let per=sys.frequency?.per,frequency='unlimited';
 if(sys.frequency){
  const max=sys.frequency.max;
  if(!Object.hasOwn(periods,per)||max!==1&&!(per==='day'&&times[max]))return {reason:'unsupported-frequency'};
  frequency=max===1?periods[per]:{...periods[per],limit:max};
 }
 const table=[];
 // "Another string slime is within 30 feet. The slime arcs protoplasm to the other
 // string slime. Creatures in that line take ...": a line that ends at its kin.
 const kin=/<strong>\s*Requirements?\s*<\/strong>\s*another ([\w -]+?) is within (\d+) feet\.?\s*<\/p>(?:\s*<hr ?\/>)?\s*<p>\s*<strong>\s*Effect\s*<\/strong>\s*The [\w ]+ arcs [\w ]+ to the other ([\w -]+?)\. Creatures in that line take /i.exec(sys.description?.value??'');
 const toKin=!!kin&&kin[1]===kin[3]&&kin[1].toLowerCase()===root?.name.toLowerCase()&&Number(kin[2])%5===0;
 const said=toKin?sys.description.value.replace(kin[0],'Each creature in a @Template[line|distance:'+kin[2]+'] takes '):sys.description?.value??'';
 const lines=strip(said.replace(/(?<= for )\[\[\/(?:gm)?r (1d(?:4|6|8|10)) #rounds\]\]\{\1 rounds\}/g,'$1 rounds')).map(l=>sentences(l).filter(s=>!flavor.includes(s.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,link,label)=>label??link))).join(' ')).filter(Boolean).map(l=>tokenize(l
  // Two damage enrichers for one packet read as one.
  .replace(/@Damage\[((?:[^\[\]|]|\[[^\[\]]*\])*)(?:\|[^\]]*)?\](?: damage)? (?:plus|and) @Damage\[((?:[^\[\]|]|\[[^\[\]]*\])*)(?:\|[^\]]*)?\]/,'@Damage[$1,$2]')
  .replace(/ and exposed to ([a-z' -]+)(?=\.)/,(_,named)=>'. Creatures that fail the save are exposed to '+named)
  .replace(/ of venom(?= that deals )/,'').replace(/\bThis [a-z ]+ forces (each [^@.]+ in an? @Template\[[^\]]*\]) to attempt /,(_,who)=>who[0].toUpperCase()+who.slice(1)+' must attempt ')
  .replace(/^They are then (?=temporarily immune)/,'Creatures are then ').replace(/\. They are then (?=temporarily immune)/,'. Creatures are then ')
  .replace(/\bThe [a-z]+ can be heard for miles, but (each creature in an? @Template\[[^\]]*\] must) also /,(_,who)=>'E'+who.slice(1)+' ').replace(/ by fear(?=\.$)/,'')
  .replace(/; those who critically succeed are (?=temporarily immune)/,'. A creature that critically succeeds is ')
  // A troop strikes at whoever stands beside it, and loses reach as it loses squares.
  .replace(/ at each enemy adjacent to the troop\b/,' against each enemy in a @Template[emanation|distance:5]').replace(/\b(sunlight) or moonlight\b/,'$1')
  .replace(/\breduced to 8 or fewer squares, this decreases\b/,'reduced to 2 or fewer segments, this area decreases')
  // "Become A for 1 round. Creatures that critically fail become B for 1 round instead."
  .replace(/ become (@UUID\[[^\]]*\]) for (\d+ rounds?)\. Creatures that critically fail become (@UUID\[[^\]]*\]) for \2 instead\./,' become $1 ($3 on a critical failure) for $2.')
  .replace(/; regardless of/,'. Regardless of').replace(/\b(All) enemy creatures\b/,'$1 enemies')
  .replace(/( an?| one) (creature|target) (within \d+ feet), (?:which|who) must /,'$1 $2 $3. The $2 must '),table));
 if(table.some(t=>t.k==='Localize'||t.k==='X'))return {reason:'unread-macro'};
 const outcomes={},body=[];
 let immunity,enemies=false,most=1;
 const limits={},byActions=[];
 /** Several clauses may grant one immunity; two different ones are unread. */
 const grant=g=>{
  if(!immunity){immunity=g;return true;}
  if(immunity.seconds!==g.seconds||immunity.scope!==g.scope||g.degrees.some(x=>immunity.degrees.includes(x)))return false;
  immunity={...immunity,degrees:everyDegree.filter(x=>immunity.degrees.includes(x)||g.degrees.includes(x))};return true;
 };
 // Water for the lungs of creatures that cannot breathe it. The engine's own
 // breath rules hold what "holding its breath" and "suffocating" say.
 const flood=lines.findIndex(l=>/^The [\w -]+? conjures murky water to fill the lungs of /.test(l));
 if(flood>=0){
  const one=/^(The [\w -]+?) conjures murky water to fill the lungs of a creature (?:within (\d+) feet of it that can['’]t breathe water|that can['’]t breathe water within (\d+) feet)\. The target must attempt a (⟦C\d+⟧) save\.$/.exec(lines[flood]),
   all=/^The [\w -]+? conjures murky water to fill the lungs of all creatures that can['’]t breathe water within (a ⟦T\d+⟧)\. Each target in the area must attempt a (⟦C(\d+)⟧) save\.$/.exec(lines[flood]);
  if(!one&&!all)return {reason:'unread-sentence',said:lines[flood]};
  lines[flood]=one?one[1]+' targets a creature within '+(one[2]??one[3])+' feet. The target must attempt a '+one[4]+' save.':'Each creature in '+all[1]+' must attempt a '+all[2]+' save.';
  const degree=(label,text,plain)=>{
   const i=lines.findIndex(l=>l.startsWith(label+' ')),m=i<0?null:text.exec(lines[i]);
   if(m)lines[i]=plain??lines[i].replace(text,' is ');
   return m;
  };
  const up=degree('Success',/ coughs up water and (?:is|becomes) /),
   held=degree('Failure',/^Failure The target (?:is holding|must hold) its breath\. The only action it can take is to attempt a (?:Fortitude save against ([\w ]+)|⟦C(\d+)⟧ save) to expel the water, which is a single action\.$/,'Failure The target is unaffected.'),
   sinks=degree('Critical Failure',/^Critical Failure The target falls ⟦U(\d+)⟧ and begins suffocating\. If the target succeeds at its Fortitude save while suffocating, it coughs up the water and can breathe again\.$/,'Critical Failure The target is unaffected.');
  if(!up||!held||!sinks||!/\.Item\.Unconscious$/.test(table[Number(sinks[1])].body)||(held[1]?held[1]!==item.name:!all||table[Number(held[2])].body!==table[Number(all[3])].body))return {reason:'unread-degree'};
  limits.drowns=true;
 }
 for(let line of lines){
  // "[one-action] to [three-actions]", then one line of damage for each cost.
  const spend=/^1 to ([23])$/.exec(line),row=glyph.exec(line);
  if(spend){if(most>1||sys.actions.value!==1)return {reason:'unread-cost'};most=Number(spend[1]);continue;}
  if(row){
   const read=parseDamage(table[Number(row[2])].body);
   if(!read||read.persistent.length||Number(row[1])!==byActions.length+1)return {reason:'unread-damage'};
   byActions.push(read.now);continue;
  }
  if(/^Frequency /.test(line)){
   const max=sys.frequency?.max??1,said=Object.keys(periods).find(k=>line.replace(/\.$/,'')==='Frequency '+times[max]+' per '+spoken[k]);
   if(!said||per&&per!==said)return {reason:'unsupported-frequency'};
   if(!per)frequency=periods[said];
   per=said;continue;
  }
  if(/^Requirements? /.test(line)){
   const hold=holdRequirement(line,table,root);
   if(!hold||limits.held)return {reason:'requirement-or-trigger'};
   Object.assign(limits,hold);continue;
  }
  if(/^Trigger /.test(line))return {reason:'requirement-or-trigger'};
  line=line.replace(/^Effect /,'');
  const d=DEGREES.find(([label])=>line.startsWith(label+' '));
  if(d){if(outcomes[d[1]])return {reason:'duplicate-degree'};
   const body=line.slice(d[0].length+1).trim(),immune=new RegExp('^(.+?) and (?:is |are )?temporarily immune(?: to '+escape(item.name)+')? for '+span+'\\.$').exec(body);
   if(immune&&!grant({seconds:spans[immune[2]],scope:'all-casters',degrees:[d[1]]}))return {reason:'unread-immunity'};
   outcomes[d[1]]=immune?immune[1]+'.':body;continue;}
  body.push(...sentences(line));
 }
 if(byActions.length!==(most>1?most:0))return {reason:'unread-cost'};
 let exposure,onlyAgainst,escapeDC,leaves,check,damage,persistent=[],template,range,single=false,recharge,fail,conditional,shrunk,everyone=false,constrict=false;
 // A swarm's venom beside the damage it deals.
 const beside=[];
 for(const s of body){
  const both=/^(A creature (?:that|who) fails the Reflex save also takes ⟦D\d+⟧ damage) and is (exposed to [\w' -]+\.)$/.exec(s),
   each=/^(Each enemy in [^.]*? takes ⟦D\d+⟧ damage \(⟦C\d+⟧ save\)) (?:and is exposed to|plus) ([\w' -]+)\.$/.exec(s);
  if(both)beside.push(both[1].replace('the Reflex save','its save')+'.','A creature that fails its save is '+both[2]);
  else if(each)beside.push(each[1]+'.','Everyone is exposed to '+each[2]+'.');
  else beside.push(s);
 }
 for(let s of beside){
  if(s==='The damage depends on the number of actions.'&&most>1)continue;
  const smaller=/^When the [a-z -]+ (?:is|are) reduced to 2 (?:or fewer )?segments, this area decreases to a ⟦T(\d+)⟧\.$/.exec(s);
  if(smaller){
   const area=parseTemplate(table[Number(smaller[1])].body);
   if(shrunk||!area||!root?.system.traits?.value?.includes('troop')||area.shape!==template?.shape||area.distance>=template.distance)return {reason:'unread-template'};
   shrunk=area.distance;continue;
  }
  // The glossary's Constrict: everyone in its grip, and a basic Fortitude save.
  const squeeze=/^The monster deals the listed amount of damage to any number of creatures ⟦U(\d+)⟧ or ⟦U(\d+)⟧ by it\.$/.exec(s);
  if(squeeze){
   if(limits.held||inHold(table[Number(squeeze[1])])!=='Grabbed'||inHold(table[Number(squeeze[2])])!=='Restrained')return {reason:'unread-sentence'};
   limits.held='hold';everyone=true;continue;
  }
  if(s==='Each of those creatures can attempt a basic Fortitude save with the listed DC.'&&limits.held){constrict=true;continue;}
  // The creature in its grip needs no other description.
  if(limits.held)s=s.replace(/\bthe (?:grabbed creature|creature it has grabbed(?: or restrained)?)(?=[ ,.])/,'the creature')
   .replace(/\bthose creatures, dealing each of them /,()=>{everyone=true;return 'them, dealing ';})
   .replace(/^On a critical failure, creatures take /,'Creatures that critically fail also take ');
  s=takeRecipients(s,limits,item,root);
  if(s===undefined)return {reason:'unread-recipients'};
  // A separate direct-target introduction can supply the range for a
  // following nonbasic condition-only save. Only complete, simple throws
  // are admitted here; resource requirements or other clauses stay manual.
  const direct=/^(The [\w'’ ,-]+? )(?:(?:a|one) (?:single )?(?:creature|target|foe) within (\d+) feet|an adjacent creature(?=['’, .]))([\w'’ ,-]*)\.$/.exec(s);
  if(direct&&!BLOCKED.test(direct[1]+direct[3])){if(range||single||template)return {reason:'ambiguous-target'};range=Number(direct[2]??5);single=true;continue;}
  // "Creatures within 30 feet" is an emanation written out.
  const around=/^(?:(?:Each|All|Any) )?(?:creatures?|enem(?:y|ies)) (within (\d+) feet(?: of the [\w '’-]+?)?) (?=must|takes?)/i.exec(s);
  if(around){if(template||Number(around[2])%5)return {reason:'multiple-enrichers'};table.push({k:'Template',body:'emanation|distance:'+around[2]});s=s.replace(around[1],'in a ⟦T'+(table.length-1)+'⟧');}
  const after=new RegExp('^(.+?), after which (?:they are|it is) (temporarily immune.+)$').exec(s);
  const immune=immuneClause(after?'The creature is '+after[2]:s,item.name);
  if(immune){if(!grant(immune))return {reason:'unread-immunity'};if(!after)continue;s=after[1]+'.';}
  // Read a condition that lasts until an Escape as a timed one, then drop the time: `bound` below states its end.
  const web=!escapeDC&&lines.some(l=>/ until it Escapes \(DC \d+\)\.$/.test(l)),timed=web?saveOrCondition(s.replace(/\.$/,' for 1 round.'),table):undefined;
  const endless=l=>l.map(({durationRounds:_,expiresOn:_on,expiresAt:_at,...c})=>c);
  const clause=timed?{...timed,failure:endless(timed.failure),criticalFailure:endless(timed.criticalFailure)}:saveOrCondition(s,table);
  if(clause){if(check||conditional||fail||Object.keys(outcomes).length)return {reason:'multiple-save-clauses'};check=clause.check;conditional=clause;enemies||=clause.enemies;
   const area=tokens(s,'T');
   if(area.length&&(template||!(template=parseTemplate(table[area[0]].body))))return {reason:'unread-template'};
   continue;}
  // A web: the failed save's condition lasts until an Escape, and so does what comes with it.
  const bound=/^Due to the [\w ]+, the target becomes (⟦U\d+⟧) and can['’]t reduce its (\w+) condition until it Escapes \(DC (\d+)\)\.$/.exec(s);
  if(bound){
   const more=failClause('Creatures that fail this save are '+bound[1]+'.',table)?.failure;
   if(escapeDC||!conditional||conditional.failure.length!==1||conditional.failure[0].name!=='Immobilized'||conditional.failure[0].durationRounds||JSON.stringify(conditional.failure)!==JSON.stringify(conditional.criticalFailure)||more?.length!==1||more[0].name.toLowerCase()!==bound[2])return {reason:'unread-fail-clause'};
   escapeDC=Number(bound[3]);conditional={...conditional,failure:[...conditional.failure,...more],criticalFailure:[...conditional.criticalFailure,...more]};continue;
  }
  // A swarm's venom or disease, printed beside it as its own passive.
  const met=/^(?:(Everyone) is exposed|(?:A creature (?:that|who)|Creatures (?:that|who)) fails? (?:its|their|the|this) (?:save|saving throw) (?:is|are) (?:also )?exposed) to ([\w' -]+)\.$/.exec(s);
  if(met){
   const named=(root?.items??[]).filter(i=>i.name.toLowerCase()===met[2].toLowerCase()&&i.system.actionType?.value==='passive'&&(i.system.traits?.value??[]).some(t=>t==='poison'||t==='disease'));
   if(exposure||named.length!==1)return {reason:'unread-exposure'};
   // Without a named result, the save is only against the damage.
   exposure={sourceItemId:named[0].id,...(met[1]?{anyResult:true}:{})};continue;
  }
  // What stays in the area: smoke that conceals like mist, or slippery ground.
  if(!leaves&&/^The (?:smoke remains|area then fills with [a-z ]*smoke) for 1 minute\.$/.test(s)){leaves={terrain:'concealment',rounds:10,unsaid:true};continue;}
  if(leaves?.unsaid&&(leaves.rounds===10?/^This has the effects of (?:⟦U\d+⟧|mist), except it fills the (?:cone|line|burst|emanation)['’]s area\.$/:/^This lingering [a-z]+ grants ⟦U\d+⟧ to everything within it and conceals everything outside from them\.$/).test(s)){
   const link=tokens(s,'U')[0],named=link===undefined?undefined:table[link].body;
   if(named!==undefined&&!(leaves.rounds===10?/\.spells-srd\.Item\.Mist$/:/\.conditionitems\.Item\.Concealed$/).test(named))return {reason:'unread-link'};
   leaves={terrain:leaves.terrain,rounds:leaves.rounds};continue;
  }
  const during=/^(.+ for ⟦R\d+⟧), during which the (?:([a-z]+) lingers in the area|[a-z ]+ cakes all surfaces in the area with a sheet of slippery ice that turns the area into difficult terrain)\.$/.exec(s);
  if(during){if(leaves)return {reason:'unread-sentence'};leaves=during[2]?{terrain:'concealment',rounds:'recharge',unsaid:true}:{terrain:'difficult',rounds:'recharge'};s=during[1]+'.';}
  if(/⟦R\d+⟧/.test(s)){
   const r=tokens(s,'R');
   // "Can't use Blast or its ray attack" also locks something else.
   if(r.length!==1||recharge||/ or /.test(s)||!(/^[\w'’ ,()-]+? can(?:['’]t|not) (?:use )?[\w'’ -]+?(?: again)? for ⟦R\d+⟧\.$/.test(s)||/^[\w'’ ,()-]+ can use (?:this ability|[\w'’ -]+) once every ⟦R\d+⟧(?: rounds)?\.$/.test(s)))return {reason:'unread-recharge'};
   recharge=table[r[0]].sides;continue;
  }
  const wait=/^[\w'’ ,()-]+? can(?:['’]t|not) (?:use )?[\w'’ -]+? again for (1 round|[2-9] rounds|1 minute)\.$/.exec(s);
  if(wait){if(frequency!=='unlimited'||/ or /.test(s))return {reason:'unread-recharge'};frequency=fixed(wait[1]==='1 minute'?10:Number(wait[1][0]));continue;}
  // "On a failure, a creature becomes ..." is the same clause.
  s=s.replace(/^On a (critical )?failure, (?:a|the) (?:creature|target) (?=is |becomes |falls )/,(_,critical)=>'A creature that '+(critical?'critically ':'')+'fails ').replace(/^On a (critical )?success, (?:a|the) (?:creature|target) (?=is )/,(_,critical)=>'A creature that '+(critical?'critically ':'')+'succeeds ');
  const spared=immuneClause(s,item.name);
  if(spared){if(!grant(spared))return {reason:'unread-immunity'};continue;}
  // An added condition for one kind of creature, with traits of its own.
  const only=/^(Holy|Unholy) creatures that fail this save are also (⟦U\d+⟧); this added effect has the ([a-z]+(?:, [a-z]+)*,? and [a-z]+) traits\.$/.exec(s);
  if(only){
   const added=failClause('Creatures that fail this save are '+only[2]+'.',table),also=only[3].split(/,? and |, /);
   if(onlyAgainst||!added||!check?.basic||added.failureMove||added.failurePersistent||JSON.stringify(added.failure)!==JSON.stringify(added.criticalFailure)||!also.every(t=>SAVE_TRAITS.has(t)))return {reason:'unread-fail-clause'};
   onlyAgainst={trait:only[1].toLowerCase(),conditions:added.failure,traits:also};continue;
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
   if(dm.length){
    const read=parseDamage(table[dm[0]].body);
    if(!read||!read.now.length)return {reason:'unread-damage'};
    damage=read.now;persistent=read.persistent;
   }
   if(tp.length&&!(template=parseTemplate(table[tp[0]].body)))return {reason:'unread-template'};
   const r=/\b(?:within|up to|to a range of|with a range of|within a range of) (\d+) feet(?: of (?:it|itself|them|themself|him|her))?/.exec(rest);
   if(r){if(range)return {reason:'multiple-ranges'};range=Number(r[1]);rest=rest.replace(r[0],'');}
   if(/\b(?:a|one) (?:creature|target)\b/.test(rest))single=true;
   rest=rest.replace(/⟦[CDT]\d+⟧/g,'').replace(/\b(?:damage|save|saving throw|basic)\b/gi,'').replace(/\bmust attempt\b/gi,'');
  }
  // The area spares allies when the text says whom it affects: "each enemy in".
  const foes=tp.length||dm.length?/\b(?:each enemy|all enemies|(?:^|[^a-z])enemies) (?:in (?:the area|a|an)|within)?/i.exec(rest):null;
  if(foes){if(/\ball(?:y|ies)\b|creatures?/i.test(rest))return {reason:'unread-sentence'};enemies=true;rest=rest.replace(foes[0],'');}
  // Its own name may hold such a word (Living Whirlwind).
  if(root)rest=rest.replace(new RegExp(' other than the '+escape(root.name)+'\\b','i'),'').replace(new RegExp('\\b'+escape(root.name)+'\\b','gi'),'');
  if(BLOCKED.test(rest))return {reason:'unread-sentence',said:s};
 }
 if(!check)return {reason:'no-save'};
 if(!escapeDC&&lines.some(l=>/ until it Escapes \(DC/.test(l)))return {reason:'unread-sentence'};
 if(most>1){if(damage||conditional||!check.basic)return {reason:'unread-cost'};damage=byActions[0];}
 // Its own space and nothing around it.
 if(limits.sharesSpace){if(template||single||range)return {reason:'ambiguous-target'};template={shape:'emanation',distance:5};}
 if(limits.held){
  // Whoever it holds is within its reach, so the size of the area has no use.
  if(template||single||range||limits.sharesSpace||limits.groundedOnly||limits.excludeRecipientTrait||limits.excludeSourceRoot)return {reason:'ambiguous-target'};
  if(constrict&&!(check.basic&&check.save==='fortitude'))return {reason:'unread-check'};
  if(everyone)template={shape:'emanation',distance:5};else{single=true;range=5;}
 }
 if(single&&Object.keys(limits).some(k=>k!=='held'&&k!=='drowns'&&!(limits.held&&k==='livingOnly')))return {reason:'unread-recipients'};
 if(conditional&&((conditional.area?!template:!single||!range||!!template)||damage||fail||Object.keys(outcomes).length))return {reason:'unsupported-conditional-target'};
 if(recharge){if(frequency!=='unlimited'||![4,6,8,10,12].includes(recharge))return {reason:'unsupported-frequency'};frequency={kind:'recharge',clock:'round',delay:{kind:'die',sides:recharge}};}
 // Smoke whose effect the text never gave, or without an area to stay in.
 if(leaves&&(leaves.unsaid||!template||limits.sharesSpace||leaves.rounds==='recharge'&&!recharge))return {reason:'unread-lingering'};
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
 const failing=(multiplier,conditions,forcedMovement,lingering)=>({...moved(conditions??[],forcedMovement),damageMultiplier:multiplier,...(lingering?.length?{persistent:lingering}:{})});
 // Persistent damage is halved and doubled with the rest.
 const scaled=multiplier=>persistent.map(p=>multiplier===1?p:{...p,persistentMultiplier:multiplier});
 if(persistent.length&&(fail?.failurePersistent||fail?.criticalPersistent))return {reason:'multiple-enrichers'};
 // "On a failure ..." may be all a save without damage says.
 if(fail&&!check.basic&&!damage&&!conditional&&!Object.keys(outcomes).length&&!fail.criticalPersistent){conditional=fail;fail=undefined;}
 if(conditional){
  table4={criticalSuccess:none,success:none,failure:failing(0,conditional.failure,conditional.failureMove),criticalFailure:failing(0,conditional.criticalFailure,conditional.criticalMove)};
 }else if(check.basic){
  if(Object.keys(outcomes).length)return {reason:'basic-with-degrees'};
  if(!damage)return {reason:'basic-without-damage'};
  table4={criticalSuccess:none,success:failing(0.5,[],undefined,scaled(0.5)),failure:failing(1,fail?.failure,fail?.failureMove,fail?.failurePersistent??scaled(1)),criticalFailure:failing(2,fail?.criticalFailure,fail?.criticalMove,fail?.criticalPersistent??scaled(2))};
 }else{
  if(fail)return {reason:'fail-clause-on-non-basic'};
  // An unlisted critical result is the ordinary one (Player Core, Degree of Success).
  outcomes.criticalSuccess??=outcomes.success;outcomes.criticalFailure??=outcomes.failure;
  if(DEGREES.some(([,k])=>!outcomes[k]))return {reason:'missing-degrees'};
  table4={};
  for(const [,k] of DEGREES){
   const o=degreeBody(outcomes[k],table,!!damage,table4.failure);
   if(!o)return {reason:'unread-degree',said:k+': '+outcomes[k]};
   const {lingering=o.damageMultiplier,...result}=o;
   if(o.lingering!==undefined&&!persistent.length||o.persistent&&persistent.length)return {reason:'multiple-enrichers'};
   if(lingering&&persistent.length)result.persistent=scaled(lingering);
   table4[k]=result;
  }
  if(!elsewhere&&DEGREES.every(([,k])=>table4[k].damageMultiplier===0&&!table4[k].conditions.length&&!table4[k].forcedMovement&&!table4[k].persistent))return {reason:'no-outcome'};
 }
 if(limits.drowns){
  if(check.save!=='fortitude'||table4.failure.conditions.length||table4.criticalFailure.conditions.length)return {reason:'unread-degree'};
  for(const k of ['failure','criticalFailure'])table4[k]={damageMultiplier:0,conditions:[{name:'Drowning'}]};
 }
 return {mechanics:{actions:sys.actions.value,traits,save:check.save,dc:check.dc,magical:traits.some(t=>MAGIC.has(t)),target,damage:damage??[],frequency,outcomes:table4,...(immunity?{immunity}:{}),...(enemies?{hostileOnly:true}:{}),...limits,...(leaves?{leaves}:{}),...(exposure?{exposure}:{}),...(most>1?{damageByActions:byActions}:{}),...(shrunk?{reducedSizeFt:shrunk}:{}),...(target.kind==='area'&&traits.includes('visual')?{requiresVisualOrigin:true}:{}),...(toKin?{toKin:true}:{}),...(onlyAgainst?{onlyAgainst}:{}),...(escapeDC?{escapeDC}:{})}};
}
