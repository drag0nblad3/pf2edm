// A snare that asks for one save when a creature steps on it. Its damage, save
// and results are read by the creature save reader (extract-prose-ir.mjs); this
// file adds only what a snare says about itself: what springs it, whom it
// reaches, and holds that last until the creature Escapes.
import {BLOCKED,DEGREES,degreeBody,failClause,parseCheck,parseDamage,parseTemplate,sentences,strip,tokenize,tokens} from './extract-prose-ir.mjs';

const readable=s=>s.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,link,label)=>label??link);
const none={damageMultiplier:0,conditions:[]};
/** "(for example) a Medium or smaller creature that enters the snare's square". */
const square="(?:the|this|its|a)(?: snare)?(?:'s)?(?: square's)? square(?: of (?:a|the) [a-z ]*snare)?";
const entered=[
 new RegExp('(?:(?:when|as soon as) )?(?:a|the first)( medium or smaller)? creature (?:(?:to|that|who) )?(?:enters?|entering|steps? into|stepping into) '+square,'i'),
 /(?:once|when) a creature moves into its square/i,/\bas it enters the snare's square/i,
];
/** Colour inside a sentence that also states a rule. */
const colour=[/ consists of hidden spikes that rely on a creature's momentum to lacerate or potentially impale it/,/, at which point it lashes out and spits venom/,/, which explodes with a bang that can be heard from \d+ feet away/,
 / suddenly sees a twisted reflection of themself appear nearby and perform some action that they would never do/];
const beside=/when a creature moves adjacent to it/i;
/** "for 1 minute or until it Escapes": a Speed penalty or hold with its DC. */
function takeBound(body,table){
 const dash=body.replace(/[–−]/g,'-'),escapes='(?:⟦X(\\d+)⟧|Escapes \\(DC (\\d+)\\))';
 const dc=m=>Number(m[0]??NaN)||Number(m[1]);
 const read=(token,printed)=>dc([printed,token===undefined?undefined:/^\/act escape (?:show-dc=all )?dc=(\d+)$/.exec(table[Number(token)].body??'')?.[1]]);
 let m=new RegExp('(?:^(The creature) takes|, and it takes) an? -(\\d+)-foot (status|circumstance) penalty to its Speed for 1 minute or until it '+escapes+'\\.$').exec(dash);
 if(m)return {rest:m[1]?undefined:dash.slice(0,m.index)+'.',bound:{speedFt:-Number(m[2]),penalty:m[3],rounds:10,dc:read(m[4],m[5])}};
 m=new RegExp(", and it's ⟦U(\\d+)⟧ for 1 minute or until it "+escapes+'\\.$').exec(dash);
 if(m&&/\.Immobilized$/.test(table[Number(m[1])].body))return {rest:dash.slice(0,m.index)+'.',bound:{immobilized:true,rounds:10,dc:read(m[2],m[3])}};
 return {rest:dash};
}
/** One printed result. Damage it adds of its own is returned beside it. */
function result(raw,table,hasDamage,previous){
 const as=/^As success, but the penalty is -(\d+) feet\.?$/.exec(raw.replace(/[–−]/g,'-'));
 if(as)return previous?.bound?.speedFt?{...previous,bound:{...previous.bound,speedFt:-Number(as[1])}}:undefined;
 const {rest,bound}=takeBound(raw.replace(/\.?$/,'.'),table),held=bound?{bound}:{};
 if(bound&&!(bound.dc>0))return;
 if(rest===undefined)return hasDamage?undefined:{outcome:none,...held};
 // "Full damage plus 2d6 bleed": the extra lasts, and is not multiplied.
 let persistent=[],own,text=rest.replace(/ in unaffected,?\.$/,' is unaffected.').replace(/\bdamage is (?=⟦U)/,'damage and is ').replace(/, and it becomes /,' and becomes ');
 const extra=/((?: and| plus|,) (?:takes )?)⟦D(\d+)⟧(?: damage)?/.exec(text);
 if(extra){
  const read=parseDamage(table[Number(extra[2])].body);
  if(!read||read.now.length&&(hasDamage||read.persistent.length))return;
  persistent=read.persistent;own=read.now.length?read.now:undefined;
  text=text.replace(extra[0],'').replace(/^(.+? damage),? and (.+)$/,'$1 and $2');
 }
 // "Blinded for 1 round and then dazzled for 1 minute": the second starts later.
 const then=/ for 1 round and then (⟦U\d+⟧|[a-z-]+) for 1 minute\.$/.exec(text);
 if(then)text=text.replace(then[0],' for 1 round and '+then[1]+' for 1 minute.');
 const outcome=degreeBody(text,table,hasDamage);
 if(!outcome||outcome.forcedMovement)return;
 const conditions=then?outcome.conditions.map((c,i)=>i===outcome.conditions.length-1?{...c,durationRounds:c.durationRounds+1}:c):outcome.conditions;
 return {outcome:{...outcome,conditions,...(own?{damageMultiplier:1}:{}),...(persistent.length?{persistent}:{})},...held,...(own?{own}:{})};
}
/** @param {string} html The description. @param {readonly string[]} reviewed
 * Whole sentences that carry no rule, or one that is reported as not played.
 * @returns {Record<string,any>|undefined} */
export function parseSnare(html,reviewed=[]){
 const table=[],unused=new Set(reviewed),bodies=[],printed={};
 // A value printed beside its link rather than inside it.
 for(const raw of strip(html.replace(/(@UUID\[[^\]]*\.([A-Za-z-]+)\]) (\d)\b/g,'$1{$2 $3}'))){
  const line=sentences(raw).filter(s=>!unused.delete(readable(s))).join(' ').replace(/^(?:Effect: )?@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]*\](?:\{[^}]*\})?$/,'');
  if(!line)continue;
  const text=tokenize(line.replace(/\[\[(\/act escape [^\]]*)\]\](?:\{[^}]*\})?/g,(_,body)=>'@Xscape['+body+']'),table).replace(/@Xscape\[([^\]]*)\]/g,(_,body)=>{table.push({k:'X',body});return '⟦X'+(table.length-1)+'⟧';});
  const degree=DEGREES.find(([label])=>text.startsWith(label+' '));
  if(degree){if(printed[degree[1]])return;printed[degree[1]]=text.slice(degree[0].length+1).trim();}
  else if(Object.keys(printed).length)return;
  else bodies.push(...sentences(text));
 }
 if(unused.size||table.some(t=>t.k==='Localize'||t.k==='X'&&t.body===undefined))return;
 let trigger,largest,check,damage,persistent=[],template,fail,said=false;
 for(let s of bodies){
  if(/^On a critical failure, /.test(s)){
   if(fail)return;
   const bound=/^On a critical failure, [a-z ]+ make the creature ⟦U(\d+)⟧ until it successfully ⟦X(\d+)⟧\.$/.exec(s);
   if(bound&&/\.Immobilized$/.test(table[Number(bound[1])].body)){
    const dc=Number(/ dc=(\d+)$/.exec(table[Number(bound[2])].body)?.[1]);if(!dc)return;
    fail={failure:[],criticalFailure:[],bound:{immobilized:true,dc}};continue;
   }
   fail=failClause(s.replace(/^On a critical failure, the creature is also (.+?) until the end of their next turn\.$/,'A creature that critically fails is $1 until the end of its next turn.'),table);
   if(!fail)return;
   continue;
  }
  for(const phrase of colour)s=s.replace(phrase,'');
  const near=beside.exec(s);let found=false;
  for(const match of near?[near]:entered.map(e=>e.exec(s))){
   if(!match)continue;
   found=true;
   const kind=near?'adjacent':'enter';
   if(trigger&&trigger!==kind)return;
   trigger=kind;if(match[1])largest='medium';
   s=s.replace(match[0],'');
  }
  if(/⟦[UX]\d+⟧/.test(s))return;
  const c=tokens(s,'C'),d=tokens(s,'D'),t=tokens(s,'T');
  if(c.length+(check?1:0)>1||d.length+(damage?1:0)>1||t.length+(template?1:0)>1)return;
  if(c.length&&!(check=parseCheck(table[c[0]].body)))return;
  if(d.length){const read=parseDamage(table[d[0]].body.replace(/\|options:[a-z,-]+$/,''));if(!read?.now.length)return;damage=read.now;persistent=read.persistent;}
  if(t.length&&(!(template=parseTemplate(table[t[0]].body))||template.shape!=='emanation'))return;
  s=s.replace(/⟦[CDT]\d+⟧/g,'').replace(/\b(?:the creature|that creature|the triggering creature|the targeted creature|the target|they|creatures in the area|everyone in a|those within the emanation|to the first creature entering the snare's square)\b/gi,'')
   .replace(/\b(?:damage|save|saving throw|basic|must (?:attempt|succeed at)|or take|when the snare is activated|of the snare's square)\b/gi,'');
  // Colour comes first. Once the snare has said what it does, a sentence with
  // nothing to read in it may be another rule.
  if(said&&!near&&!found&&!c.length&&!d.length&&!t.length||BLOCKED.test(s))return;
  said=!!(trigger||check);
 }
 if(!trigger||!check||persistent.length)return;
 const table4={},bounds={};let own;
 if(check.basic){
  if(!damage||Object.keys(printed).length||fail?.failurePersistent||fail?.failureMove||fail?.failure.length)return;
  for(const [,k] of DEGREES)table4[k]={...none,damageMultiplier:{criticalSuccess:0,success:0.5,failure:1,criticalFailure:2}[k],...(k==='criticalFailure'&&fail?{conditions:fail.criticalFailure}:{})};
  if(fail?.bound)bounds.criticalFailure=fail.bound;
 }else{
  if(fail)return;
  let previous;
  for(const [,k] of DEGREES){
   const read=printed[k]===undefined?undefined:result(printed[k],table,!!damage,previous);
   if(!read||read.own&&own)return;
   own??=read.own;previous=read;table4[k]=read.outcome;
   if(read.bound)bounds[k]=read.bound;
  }
 }
 return {trigger,...(largest?{largest}:{}),save:check.save,dc:check.dc,...(template?{radiusFt:template.distance}:{}),damage:damage??own??[],outcomes:table4,...(Object.keys(bounds).length?{bound:bounds}:{})};
}
