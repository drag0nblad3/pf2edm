// A snare that asks for one save when a creature steps on it. Its damage, save
// and results are read by the creature save reader (extract-prose-ir.mjs); this
// file adds only what a snare says about itself: what springs it, whom it
// reaches, and holds that last until the creature Escapes.
import {readForm,readPlainSnare} from './entry-snare-forms.mjs';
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
const U='⟦U(\\d+)⟧',ends='(?:⟦X(\\d+)⟧|Escapes \\(DC (\\d+)\\))';
const conditionAt=(table,i,name)=>new RegExp('\\.'+name+'$').test(table[Number(i)]?.body);
/** The DC printed in an Escape link, or in words. */
const escapeDC=(table,token,printed)=>Number(printed??NaN)||Number(token===undefined?NaN:/^\/act escape (?:show-dc=all )?dc=(\d+)(?: show-dc=all)?$/.exec(table[Number(token)].body??'')?.[1]);
const rounds={'1 round':1,'1 minute':10};
/** What a result adds that lasts until the creature Escapes, heals, or a set
 * time passes. Each row takes its words out and leaves the rest to the shared
 * reader; `rest` is missing when nothing remains. */
const riders=[
 // "takes a -5-foot status penalty to its Speed for 1 minute or until it Escapes"
 [new RegExp('(?:^(The creature) takes|, and it takes) an? -(\\d+)-foot (status|circumstance) penalty to its Speed for 1 minute or until it '+ends+'\\.$'),(m,t)=>({alone:!!m[1],holds:[{speedFt:-Number(m[2]),penalty:m[3],rounds:10,dc:escapeDC(t,m[4],m[5])}]})],
 [new RegExp(", and it's "+U+' for 1 minute or until it '+ends+'\\.$'),(m,t)=>conditionAt(t,m[1],'Immobilized')&&{holds:[{name:'Immobilized',rounds:10,dc:escapeDC(t,m[2],m[3])}]}],
 [new RegExp('^The creature is (?:'+U+'|immobilized) for 1 minute or until it '+ends+'\\.$'),(m,t)=>(m[1]===undefined||conditionAt(t,m[1],'Immobilized'))&&{alone:true,holds:[{name:'Immobilized',rounds:10,dc:escapeDC(t,m[2],m[3])}]}],
 [new RegExp('^The creature is (?:'+U+'|immobilized) until it '+ends+'\\.$'),(m,t)=>(m[1]===undefined||conditionAt(t,m[1],'Immobilized'))&&{alone:true,holds:[{name:'Immobilized',dc:escapeDC(t,m[2],m[3])}]}],
 // Immobilized first and slowed after: the slower Speed lasts one round longer.
 [new RegExp('^The creature is '+U+' for 1 round, then takes a -(\\d+)-foot (status) penalty to its Speed for 1 minute\\. Both effects end early if it '+ends+'\\.$'),(m,t)=>conditionAt(t,m[1],'Immobilized')&&{alone:true,holds:[{name:'Immobilized',rounds:1,dc:escapeDC(t,m[4],m[5])},{speedFt:-Number(m[2]),penalty:m[3],rounds:11,dc:escapeDC(t,m[4],m[5])}]}],
 [new RegExp('^The creature takes a -(\\d) (status) penalty to attack rolls for (1 round|1 minute) or until it '+ends+'\\.$'),(m,t)=>({alone:true,holds:[{attack:-Number(m[1]),penalty:m[2],rounds:rounds[m[3]],dc:escapeDC(t,m[4],m[5])}]})],
 [new RegExp(',? and (?:is )?'+U+' for 1 round \\((?:⟦X(\\d+)⟧|Escape DC (\\d+))\\)\\.$'),(m,t)=>{const name=['Immobilized','Restrained'].find(n=>conditionAt(t,m[1],n));return name&&{holds:[{name,rounds:1,dc:escapeDC(t,m[2],m[3])}]};}],
 [new RegExp("\\. It's "+U+' while it remains within the cage\\. It can get free by ⟦X(\\d+)⟧( or by destroying the cage \\([^()]+\\))\\.$'),(m,t)=>conditionAt(t,m[1],'Immobilized')&&{unplayed:'It can'+m[3].replace(' or by',' also get free by')+'.',holds:[{name:'Immobilized',dc:escapeDC(t,m[2])}]}],
 [/ and takes a -(\d+)-foot (status) penalty to its Speed until it recovers at least 1 Hit Point\.$/,m=>({slowsUntilHealed:Number(m[1])})],
 [/(?: and|,) is pushed (\d+) feet in the determined direction(?=\.$|,)/,m=>({pushFt:Number(m[1])})],
 [/,? and is drenched with water, taking a -(1) (circumstance) penalty to saving throws against (electricity) effects for 1 minute\.$/,m=>({saves:{trait:m[3],type:m[2],value:-Number(m[1]),rounds:10}})],
];
/** Colour and clauses inside a result, reworded for the shared reader. */
const plainly=[
 [/^The creature is captured by the cage, taking full damage and falling (⟦U\d+⟧)\./,'The creature takes full damage and falls $1.'],
 [/^The creature is knocked aside by the snare's deployment, takes half damage, and is /,'The creature takes half damage and is '],
 [/ as the icy figure clings to its legs(?=\.$)/,''],[/ from the icy figure's embrace(?=\.)/,''],
 [/^(The creature takes (?:full|double) damage), is knocked prone$/,'$1 and is knocked prone'],
 [/^The creature is unaffected\. $/,'The creature is unaffected.'],
];
const marks=[
 [/^Powder sticks to the target, causing it to leave behind telltale footprints\. Being ⟦U\d+⟧ makes the target (⟦U\d+⟧), rather than ⟦U\d+⟧, to creatures that could see it if it weren't invisible\.$/,'hidden'],
 [/^Powder clumps on the target, constantly flaking away\. Being (?:⟦U\d+⟧|invisible) makes the target (⟦U\d+⟧), rather than hidden or undetected, to creatures that could see it if it weren't invisible\.$/,'concealed'],
];
const none4=()=>({outcome:none});
/** One printed result. Damage it adds of its own is returned beside it. */
function result(raw,table,hasDamage,previous){
 let text=raw.replace(/[–−]/g,'-').replace(/\.?$/,'.');
 const as=/^As success, but the penalty is -(\d+) feet\.$/.exec(text),was=previous?.holds?.[0];
 if(as)return was?.speedFt?{...previous,holds:[{...was,speedFt:-Number(as[1])}]}:undefined;
 if(/^As failure, but the creature takes double damage\.$/.test(text))return previous?.outcome.damageMultiplier===1?{...previous,outcome:{...previous.outcome,damageMultiplier:2}}:undefined;
 if(/^As failure, but the creature drops any metallic items it's holding\.$/.test(text))return {...previous,unplayed:"The creature drops any metallic items it's holding."};
 if(/^The creature is cautious moving forward, treating the snare's square and all adjacent squares as difficult terrain until the end of its turn\.$/.test(text))return {outcome:none,unplayed:text};
 for(const [pattern,powder] of marks){const m=pattern.exec(text);if(m)return conditionAt(table,/\d+/.exec(m[1])[0],powder==='hidden'?'Hidden':'Concealed')?{outcome:none,powder}:undefined;}
 const also=/^(?:As failure|The snare marks the creature), and the creature is (.+)$/.exec(text);
 if(also&&!previous?.outcome.conditions.length&&!hasDamage){const more=degreeBody('The creature is '+also[1],table,false);return more&&{...previous,outcome:more};}
 if(/^As failure\.$/.test(text))return previous;
 if(/^The snare marks the creature\.$/.test(text))return none4();
 // The other effects of the bomb inside: the board reads them from that bomb.
 const bomb=/^The creature takes (half|full|double) damage(?: and no other effects|\. It also takes all other effects of a direct hit from one of the component bombs \(such as ⟦U\d+⟧ from bottled lightning or persistent damage from an acid flask\)|, plus all other effects of a direct hit \(as failure\))\.$/.exec(text);
 if(bomb)return {outcome:{damageMultiplier:{half:.5,full:1,double:2}[bomb[1]],conditions:[]},...(bomb[1]==='half'?{}:{bombEffects:true})};
 for(const [pattern,words] of plainly)text=text.replace(pattern,words);
 const extra={};
 for(let found=true;found;){
  found=false;
  for(const [pattern,read] of riders){
   const m=pattern.exec(text),got=m&&read(m,table);
   if(!got)continue;
   const {alone,...facts}=got;
   if(Object.keys(facts).some(k=>Object.hasOwn(extra,k))||facts.holds?.some(h=>!(h.dc>0)))return;
   Object.assign(extra,facts);
   if(alone)return hasDamage?undefined:{outcome:none,...extra};
   text=(text.slice(0,m.index)+text.slice(m.index+m[0].length)).replace(/\.?$/,'.');found=true;
  }
 }
 for(const [pattern,words] of plainly)text=text.slice(0,-1).replace(pattern,words)+'.';
 // "It is clumsy 1 for as long as it takes this persistent damage."
 let tied;
 text=text.replace(/^(.+)\. It is (?:⟦U(\d+)⟧|clumsy (\d)) for as long as it takes this persistent damage\.$/,(_,rest,i,v)=>{tied={name:'Clumsy',value:Number(v??/ (\d)$/.exec(table[Number(i)].label??'')?.[1])};return rest+'.';});
 if(tied&&!(tied.value>0))return;
 // "Full damage plus 2d6 bleed": the extra lasts, and is not multiplied.
 let persistent=[],own;
 text=text.replace(/ in unaffected,?\.$/,' is unaffected.').replace(/\bdamage is (?=⟦U)/,'damage and is ').replace(/, and it becomes /,' and becomes ');
 const more=/((?: and| plus|,) (?:takes )?)⟦D(\d+)⟧(?: damage)?/.exec(text);
 if(more){
  const read=parseDamage(table[Number(more[2])].body);
  if(!read||read.now.length&&(hasDamage||read.persistent.length))return;
  persistent=read.persistent;own=read.now.length?read.now:undefined;
  text=text.replace(more[0],'').replace(/^(.+? damage),? and (.+)$/,'$1 and $2');
 }
 if(tied&&persistent.length!==1)return;
 // "Blinded for 1 round and then dazzled for 1 minute": the second starts later.
 const then=/ for 1 round and then (⟦U\d+⟧|[a-z-]+) for 1 minute\.$/.exec(text);
 if(then)text=text.replace(then[0],' for 1 round and '+then[1]+' for 1 minute.');
 const outcome=degreeBody(text,table,hasDamage);
 if(!outcome||outcome.forcedMovement)return;
 const conditions=then?outcome.conditions.map((c,i)=>i===outcome.conditions.length-1?{...c,durationRounds:c.durationRounds+1}:c):outcome.conditions;
 if(tied)extra.whilePersistent=tied;
 return {outcome:{...outcome,conditions,...(own?{damageMultiplier:1}:{}),...(persistent.length?{persistent}:{})},...extra,...(own?{own}:{})};
}
/** @param {string} html The description. @param {readonly string[]} reviewed
 * Whole sentences that carry no rule, or one that is reported as not played.
 * @returns {Record<string,any>|undefined} The facts, and `unplayed`: clauses
 * inside a result that no owner plays yet. */
export function parseSnare(html,reviewed=[]){
 const table=[],unused=new Set(reviewed),bodies=[],printed={},facts={},lines=strip(html.replace(/(@UUID\[[^\]]*\.([A-Za-z-]+)\]) (\d)\b/g,'$1{$2 $3}')).filter(l=>!/^Craft Requirements /.test(l));
 const linked=line=>/^(?:Effect: )?@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]*\](?:\{[^}]*\})?$/.test(line);
 const plain=readPlainSnare(lines.filter(l=>!linked(l)).flatMap(l=>sentences(l)).map(s=>s.trim()).filter(s=>!reviewed.includes(readable(s))).map(s=>s.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,link,label)=>label??link)));
 if(plain)return plain;
 // A value printed beside its link rather than inside it.
 for(const raw of lines){
  let clash=false;
  const line=sentences(raw).filter(s=>!unused.delete(readable(s))).flatMap(s=>{
   const form=readForm(s);
   if(!form)return [s];
   clash||=Object.keys(form.facts).some(k=>Object.hasOwn(facts,k));
   Object.assign(facts,form.facts);
   return form.say?[form.say]:[];
  }).join(' ').replace(/^(?:Effect: )?@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]*\](?:\{[^}]*\})?$/,'');
  if(clash)return;
  if(!line)continue;
  const text=tokenize(line.replace(/\[\[(\/act escape [^\]]*)\]\](?:\{[^}]*\})?/g,(_,body)=>'@Xscape['+body+']'),table).replace(/@Xscape\[([^\]]*)\]/g,(_,body)=>{table.push({k:'X',body});return '⟦X'+(table.length-1)+'⟧';});
  const degree=DEGREES.find(([label])=>text.startsWith(label+' '));
  if(degree){if(printed[degree[1]])return;printed[degree[1]]=text.slice(degree[0].length+1).trim();}
  else if(Object.keys(printed).length)return;
  else bodies.push(...sentences(text));
 }
 if(unused.size||table.some(t=>t.k==='Localize'||t.k==='X'&&t.body===undefined))return;
 let trigger,largest,check,damage,persistent=[],template,fail,said=false;
 // "or become immobilized for 1 round ... In either case ... can attempt to Escape."
 const either=new RegExp('^The creature must succeed a ⟦C(\\d+)⟧ saving throw or become '+U+' for 1 round\\. On a critical failure, the creature becomes '+U+' for 1 minute\\. In either case, the incorporeal creature can attempt to ⟦X(\\d+)⟧\\.$').exec(bodies.slice(-3).join(' '));
 if(either){
  const dc=escapeDC(table,either[4]),hold=rounds=>[{name:'Immobilized',rounds,dc}];
  if(!(dc>0)||Object.keys(printed).length||!conditionAt(table,either[2],'Immobilized')||!conditionAt(table,either[3],'Immobilized'))return;
  bodies.splice(-3,3,'The creature must attempt a ⟦C'+either[1]+'⟧ saving throw.');
  either.held={failure:hold(1),criticalFailure:hold(10)};
 }
 for(let s of bodies){
  if(/^On a critical failure, /.test(s)){
   if(fail)return;
   const bound=/^On a critical failure, [a-z ]+ make the creature ⟦U(\d+)⟧ until it successfully ⟦X(\d+)⟧\.$/.exec(s);
   if(bound&&/\.Immobilized$/.test(table[Number(bound[1])].body)){
    const dc=escapeDC(table,bound[2]);if(!dc)return;
    fail={failure:[],criticalFailure:[],holds:[{name:'Immobilized',dc}]};continue;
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
 if(!trigger||!check||persistent.length&&!check.basic||!!facts.bombs===!!damage&&!!facts.bombs||facts.area&&(template||facts.radiusFt))return;
 const outcomes={},kept={holds:{},leaves:{}},open=new Set();let own;
 const keep=(degree,read)=>{
  if(read.holds)kept.holds[degree]=read.holds;
  if(read.unplayed)open.add(read.unplayed);
  const leaves=Object.fromEntries(['pushFt','slowsUntilHealed','saves','powder','bombEffects','whilePersistent'].filter(k=>read[k]!==undefined).map(k=>[k,read[k]]));
  if(Object.keys(leaves).length)kept.leaves[degree]=leaves;
 };
 if(check.basic){
  if(!damage||Object.keys(printed).length||fail?.failurePersistent||fail?.failureMove||fail?.failure.length)return;
  for(const [,k] of DEGREES){
   const times={criticalSuccess:0,success:0.5,failure:1,criticalFailure:2}[k];
   outcomes[k]={...none,damageMultiplier:times,...(k==='criticalFailure'&&fail?{conditions:fail.criticalFailure}:{}),...(persistent.length&&times?{persistent:persistent.map(p=>({...p,...(times===1?{}:{persistentMultiplier:times})}))}:{})};
  }
  if(fail?.holds)keep('criticalFailure',fail);
 }else if(either){
  for(const [,k] of DEGREES){outcomes[k]=none;if(either.held[k])kept.holds[k]=either.held[k];}
 }else{
  if(fail)return;
  // Some print no critical success when a success already escapes it.
  if(printed.criticalSuccess===undefined&&/^The (?:creature|target) is unaffected\.?$/.test(printed.success??''))printed.criticalSuccess=printed.success;
  let previous;
  for(const [,k] of DEGREES){
   const read=printed[k]===undefined?undefined:result(printed[k],table,!!damage||!!facts.bombs,previous);
   if(!read||read.own&&own)return;
   own??=read.own;previous=read;outcomes[k]=read.outcome;keep(k,read);
  }
 }
 if(!!facts.bombs!==Object.values(kept.leaves).some(l=>l.bombEffects)||(facts.aim==='direction')!==Object.values(kept.leaves).some(l=>l.pushFt))return;
 return {trigger,...(largest?{largest}:{}),save:check.save,dc:check.dc,...(template?{radiusFt:template.distance}:{}),...facts,damage:damage??own??[],outcomes,
  ...(Object.keys(kept.holds).length?{holds:kept.holds}:{}),...(Object.keys(kept.leaves).length?{leaves:kept.leaves}:{}),...(open.size?{unplayed:[...open]}:{})};
}
