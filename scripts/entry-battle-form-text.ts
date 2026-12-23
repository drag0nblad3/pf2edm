// What a battle form spell prints: its shared statistics, each form's own lines
// and its heightened lines, built into the same shape Foundry's effect settles to.
// The printed text is the rule. Where the effect says otherwise the difference is
// named, and a review must accept it by name before the form is played.
import {tableForms} from './entry-battle-form-table';
import type {BattleForm,FormDamage,FormDefense,FormRank,FormStrike} from './entry-battle-form';

const sizeWord='(Tiny|Small|Medium|Large|Huge|Gargantuan)';
const types='bludgeoning|piercing|slashing|fire|cold|electricity|acid|sonic|poison|bleed|spirit|void|vitality|mental|force';
const packet=`\\d+(?:d\\d+)?(?:\\+\\d+)? (?:persistent )?(?:${types})(?: on a critical hit)?`;
/** Takes every match out of a text and hands its groups to the reader. */
class Text {
 constructor(public left:string){}
 take(pattern:RegExp,read:(m:RegExpExecArray)=>void=()=>{}):boolean{
  let any=false;
  for(let m=pattern.exec(this.left);m;m=pattern.exec(this.left)){any=true;read(m);this.left=(this.left.slice(0,m.index)+' '+this.left.slice(m.index+m[0].length)).replace(/\s+/g,' ');}
  return any;
 }
 /** The sentences that say something nobody read. */
 unread():string[]{return this.left.split(/(?<=[.;]) /).map(s=>s.replace(/\bYou (?:also |instead )?gain\b|\bSize\b/g,' ').replace(/^(?:[\s,;.:]|and\b)+|(?:[\s,;.:]|\band)+$/g,'')).filter(s=>/[a-z0-9]/i.test(s));}
}
/** Sentences every battle form prints that change no number of their own. */
const customary=[
 /When you (?:first )?cast this spell, (?:you )?choose [^.]*\./i,/You can (?:decide the specific type of [^.]*|substitute [^.]*), but this has no effect on the form's Size or statistics\./,
 /You can Dismiss th(?:e|is) spell\./,/You must have (?:enough )?space to expand(?: into)?,? or the spell is lost\./,/, and you must have (?:enough )?space to expand into, or the spell is lost\b/,
 /You gain the following statistics and abilities(?: regardless of [^:.]*)?[:.]/,/Ignore (?:your|any) armor(?:'s)? check(?:'s)? penalty and Speed reduction\./,
 /One or more (?:unarmed )?(?:melee )?attacks specific to [^.]*, which are the only attacks you can Strike with\./,/You're trained with them\./,/If your [^.]*attack (?:modifier|bonus)[^.]* is higher[^.]*, you can use it instead\./,
 /\(If you take physical damage in this form, you take 5 additional damage\.\)/,
];
/** The numbers that change with the spell's rank. */
interface Numbers {ac:number;temporaryHp:number;attack:number;bonus:number;skill?:number;size:string;sizes:Record<string,string>;reach?:number;longReach?:{from:number;to:number};breathDice?:string;moreReach:number;dice:number;moreDice:number;allDice:boolean;weakness?:number;speeds:Record<string,number>;speedBonus:Record<string,number>}
interface Row {speeds:Record<string,number>;senses:Record<string,number>;strikes:FormStrike[];resistances:FormDefense[];weaknesses:FormDefense[];traits:string[];temporaryHp?:number}
/** A printed volley with no distance is the longbow's own 30 feet. */
const slug=(t:string)=>t.replace(/^volley$/,'volley 30').replace(/^versatile (.).*$/i,'versatile-$1').replace(/ feet$/,'').replace(/ /g,'-').toLowerCase();
const title=(s:string)=>s.replace(/\b\w/g,c=>c.toUpperCase());
const named=(list:string)=>list.split(/, and |, or |, | and | or /).map(s=>s.trim().toLowerCase()).filter(Boolean);

function strikes(t:Text,row:Row,bonus:number):void{
 const found:{at:number;strike:FormStrike}[]=[],text=t.left;
 t.take(new RegExp(`\\b(Melee|Ranged) (?:\\d |an? )([a-z][a-z' -]*?)(?: \\(([^)]*)\\))?,? Damage (${packet}(?:,? (?:plus|and) ${packet})*)(?: damage)?`),m=>{
  const traits=(m[3]??'').split(/, /).filter(Boolean).map(slug),of=(p:RegExp)=>{for(const x of traits){const n=p.exec(x);if(n)return Number(n[1]);}};
  const deals=m[4].split(/,? (?:plus|and) (?=\d)/).map(p=>/^(\d+)(?:d(\d+))?(?:\+(\d+))? (persistent )?([a-z]+)( on a critical hit)?$/.exec(p)!);
  const [main,...more]=deals,step=of(/^range-increment-(\d+)$/)??of(/^thrown-(\d+)$/),max=of(/^range-(\d+)$/);
  const extra:FormDamage[]=more.map(x=>({formula:x[1]+(x[2]?'d'+x[2]:''),type:x[5],...(x[4]||x[5]==='bleed'?{category:'persistent' as const}:{}),...(x[6]?{critical:true as const}:{})}));
  found.push({at:text.indexOf(m[0]),strike:{name:title(m[2]),ability:'str',attack:0,dice:Number(main[1]),die:Number(main[2]??0),bonus:Number(main[3]??bonus),type:main[5],traits:traits.filter(x=>!/^(?:reach|range)-/.test(x)),
   ...(m[1]==='Ranged'?step?{rangeFt:step}:{rangeFt:max??0,rangeMaxFt:max??0}:{reachFt:of(/^reach-(\d+)$/)??5}),group:'',category:'',...(extra.length?{extra}:{})}});
 });
 row.strikes.push(...found.sort((a,b)=>a.at-b.at).map(f=>f.strike));
}
function readRow(t:Text,bonus:number):Row{
 const row:Row={speeds:{},senses:{},strikes:[],resistances:[],weaknesses:[],traits:[]};
 strikes(t,row,bonus);
 t.take(/\b(fly|climb|swim|burrow)(?: Speed)? (\d+) feet/i,m=>{row.speeds[m[1].toLowerCase()]=Number(m[2]);});
 t.take(/\bSpeed (\d+) feet/,m=>{row.speeds.land=Number(m[1]);});
 t.take(/\b(low-light vision|darkvision)\b/i,m=>{row.senses[m[1].toLowerCase().replace(/ /g,'-')]=0;});
 t.take(/\b(?:precise |imprecise )?(scent|echolocation|tremorsense) (\d+) feet/i,m=>{row.senses[m[1].toLowerCase()]=Number(m[2]);});
 t.take(/\bfire resistance (\d+)/,m=>{row.resistances.push({type:'fire',value:Number(m[1])});});
 const list=(kind:string,into:FormDefense[])=>t.take(new RegExp('\\b'+kind+' (\\d+) (?:to|against) ([a-z]+(?: (?!and\\b|damage\\b)[a-z]+)?)(?: damage)?(?: \\(except ([a-z]+)\\))?(?: and (?:(\\d+) to )?([a-z]+))?(?=\\s*(?:[.,;]|Size|Melee|$))','i'),m=>{
  into.push({type:m[2].replace(/ /g,'-'),value:Number(m[1]),...(m[3]?{exceptions:[m[3]]}:{})});if(m[5])into.push({type:m[5],value:Number(m[4]??m[1])});
 });
 list('weakness',row.weaknesses);list('resistance',row.resistances);
 t.take(/the temporary HP gained increases to (\d+)/,m=>{row.temporaryHp=Number(m[1]);});
 t.take(/gain the ([a-z]+ and [a-z]+|[a-z]+) traits? in addition to [a-z]+/,m=>{row.traits.push(...named(m[1]));});
 t.take(new RegExp('\\bSize '+sizeWord+'\\b'));
 return row;
}
/** One "Heightened" line as the change it makes to the shared numbers. */
function heightened(t:Text,chosen:(list:string)=>readonly BattleForm[]):(n:Numbers)=>void{
 const change:((n:Numbers)=>void)[]=[],take=(p:RegExp,set:(n:Numbers,m:RegExpExecArray)=>void)=>t.take(p,m=>{change.push(n=>set(n,m));});
 take(new RegExp('Your [a-z]+ form is '+sizeWord+' if you choose ([a-z ]+)\\.'),(n,m)=>{for(const f of chosen(m[2]))n.sizes[f.key]=m[1];});
 take(new RegExp('Your [a-z]+ form is '+sizeWord+'(?: \\([^)]*\\))?'),(n,m)=>{n.size=m[1];n.sizes={};});
 take(/your fly Speed gains a \+(\d+)-foot status bonus|you gain a \+(\d+)-foot status bonus to your fly Speed/,(n,m)=>{n.speedBonus.fly=Number(m[1]??m[2]);});
 take(/your attacks have (\d+)-foot reach(?:,? \(?or (\d+)-foot reach if they (?:started with|previously had) (\d+)-foot reach\)?)?/,(n,m)=>{n.reach=Number(m[1]);n.longReach=m[2]?{from:Number(m[3]),to:Number(m[2])}:undefined;});
 take(/the reach of your attacks increases by (\d+) feet/,(n,m)=>{n.moreReach+=Number(m[1]);});
 take(/AC = (\d+) \+ your level/,(n,m)=>{n.ac=Number(m[1]);});take(/(\d+) temporary (?:HP|Hit Points)/i,(n,m)=>{n.temporaryHp=Number(m[1]);});
 take(/(?:an )?attack modifier (?:of )?\+(\d+)/,(n,m)=>{n.attack=Number(m[1]);});take(/(?:a )?damage bonus (?:of )?\+(\d+)/,(n,m)=>{n.bonus=Number(m[1]);});
 take(/(?:Acrobatics or Athletics|Acrobatics|Athletics) \+(\d+)/,(n,m)=>{n.skill=Number(m[1]);});take(/weakness (\d+) to [a-z]+/,(n,m)=>{n.weakness=Number(m[1]);});
 take(/double (?:the )?(?:number of )?damage dice( \(including persistent damage\))?/,(n,m)=>{n.dice=2;n.allDice=!!m[1];});
 take(/increase damage by one damage die/,n=>{n.moreDice=1;});
 take(/You can turn into a flying creature, such as a bird, which grants you a fly Speed of (\d+) feet/,(n,m)=>{n.speeds.fly=Number(m[1]);});
 take(/Your Dragon Breath deals an additional (\d+d\d+) damage\./,(n,m)=>{n.breathDice=m[1];});
 for(const c of customary)t.take(c);
 return n=>change.forEach(c=>c(n));
}
export interface PrintedForms {readonly forms:readonly BattleForm[];/** Where the effect and the text part, the text being kept. */readonly differs:readonly string[];/** What no rule here carries. */readonly unread:readonly string[]}
/** 10d6 and 4d6 are 14d6. */
const addDice=(a:string,b:string)=>{const [n,die]=a.split('d'),[more,same]=b.split('d');return die===same?Number(n)+Number(more)+'d'+die:a+'+'+b;};
/** The forms as printed. The effect supplies only what a stat line leaves out:
 * the weapon group, and how extra dice grow when a line does not say. */
export function printedForms(printed:string,settled:readonly BattleForm[]):PrintedForms{
 const table=tableForms(printed.replace(/[’]/g,"'")),text=table?.text??printed;
 const [main,...lines]=text.replace(/[’]/g,"'").replace(/ Spell Effect: [A-Z][a-z]+ Form(?=$| )/g,' ').split(/(?=Heightened \()/).map(s=>s.trim()),unread:string[]=[],differs:string[]=[];
 const cut=/You also gain specific abilities[^:]*:/.exec(main),t=new Text(' '+(cut?main.slice(0,cut.index):main)+' '),rows=cut?main.slice(cut.index+cut[0].length):'';
 const chosen=(list:string)=>settled.filter(f=>new RegExp('\\b'+f.name+'\\b','i').test(list));
 const base:Numbers={ac:0,temporaryHp:0,attack:0,bonus:0,size:'',sizes:{},moreReach:0,dice:1,moreDice:0,allDice:false,speeds:{},speedBonus:{}};
 const size=(who:string,is:string)=>{for(const f of chosen(who))base.sizes[f.key]=is;};
 t.take(new RegExp('If you choose ([a-z, ]+?), the battle form is '+sizeWord+'(, and you must have (?:enough )?space to expand into, or the spell is lost)?\\.'),m=>size(m[1],m[2]));
 t.take(new RegExp('The battle form is '+sizeWord+' if you choose ([a-z, ]+)\\.'),m=>size(m[2],m[1]));
 t.take(new RegExp('[^.]*\\b(?:transform|assuming|reshape|channel|you gain a)[^.]*?\\b'+sizeWord+' [^.]*\\.'),m=>{base.size=m[1];});
 let traits=(_:BattleForm):string[]=>[],hands=(_:BattleForm)=>false,strikeless=false;
 t.take(/While in this form, you gain the ([a-z]+) trait \(for ([^)]*)\) or the ([a-z]+) trait \(for ([^)]*)\)\./,m=>{traits=f=>chosen(m[2]).includes(f)?[m[1]]:[m[3]];});
 t.take(/While in this form, you gain the corresponding trait and the ([a-z]+) trait\./,m=>{traits=f=>[f.key,m[1]];});
 t.take(/While in this form, you gain the ([^.]*?) traits?( and you can't make Strikes)?\./,m=>{const all=named(m[1]);strikeless=!!m[2];traits=()=>all;});
 t.take(/(?:Unless you choose ([^,]+), )?you have hands in this battle form and can (?:take|use) manipulate actions\./i,m=>{const not=m[1]?chosen(m[1]):[];hands=f=>!not.includes(f);});
 t.take(/AC = (\d+) \+ your level\./,m=>{base.ac=Number(m[1]);});t.take(/(\d+) temporary Hit Points/,m=>{base.temporaryHp=Number(m[1]);});
 t.take(/Your attack modifier is \+(\d+), and (?:your damage bonus is \+(\d+)|you use the listed damage)\./,m=>{base.attack=Number(m[1]);base.bonus=Number(m[2]??0);});
 let skills=(_:BattleForm):Record<string,number>=>({});const fixed:string[]=[],common:Record<string,number>={};
 t.take(/Acrobatics \(([^)]*)\) or Athletics \(([^)]*)\) modifier of \+(\d+); ignore this change if your own modifier is higher\./,m=>{skills=f=>({[chosen(m[1]).includes(f)?'acrobatics':'athletics']:Number(m[3])});});
 t.take(/((?:[A-Z][a-z]+(?:, and |, | and )?)+) modifiers? of \+(\d+), unless your own(?: modifier)? is higher[.;]/,m=>{for(const k of named(m[1]))common[k]=Number(m[2]);});
 t.take(/([A-Z][a-z]+) modifier -(\d+)\./,m=>{common[m[1].toLowerCase()]=-Number(m[2]);fixed.push(m[1].toLowerCase());});
 let ability=(_:BattleForm,ranged:boolean):'str'|'dex'=>ranged?'dex':'str';
 t.take(/These are Dexterity based \(([^)]*)\) or Strength based \(([^)]*)\)\./,m=>{ability=f=>chosen(m[1]).includes(f)?'dex':'str';});
 t.take(/These attacks are (Strength|Dexterity) based[^.]*\./,m=>{ability=()=>m[1]==='Strength'?'str':'dex';});
 t.take(/(?:The m|M)elee attacks are Strength based \([^)]*\), and (?:the )?ranged attacks are Dexterity based\./);
 for(const c of customary)t.take(c);
 const shared=readRow(t,base.bonus);unread.push(...t.unread());
 const steps=lines.flatMap(line=>{
  const m=/^Heightened \((\d+)(?:st|nd|rd|th)\) (.*)$/.exec(line);if(!m){unread.push(line);return [];}
  const l=new Text(' '+m[2]+' '),change=heightened(l,chosen);unread.push(...l.unread());return [{at:Number(m[1]),change}];
 });
 // A form's own lines start with its name.
 const starts=settled.map(f=>({f,at:rows.search(new RegExp('(?:^|[ .;])'+f.name+' (?=Speed|fly|swim|climb)'))}));
 const forms=starts.map(({f,at}):BattleForm=>{
  let own=shared;
  if(cut){
   if(at<0){unread.push('no lines for '+f.name);return f;}
   const end=Math.min(...starts.filter(s=>s.at>at).map(s=>s.at),rows.length),r=new Text(rows.slice(at,end).replace(new RegExp('^[ .;]*'+f.name),'')+' '),mine=readRow(r,base.bonus);
   unread.push(...r.unread());
   own={...mine,speeds:{...shared.speeds,...mine.speeds},senses:{...shared.senses,...mine.senses},resistances:[...shared.resistances,...mine.resistances],weaknesses:[...shared.weaknesses,...mine.weaknesses]};
  }
  const first=f.ranks[0],breath=table?.breaths.get(f.key),matched=table?.matched.get(f.key),form:BattleForm={key:f.key,name:f.name,...(matched?{matched}:{}),traits:[...traits(f),...own.traits],hands:hands(f),senses:own.senses,ranks:f.ranks.map((was):FormRank=>{
   const n:Numbers={...base,sizes:{...base.sizes},speeds:{},speedBonus:{}};for(const s of steps)if(was.rank>=s.at)s.change(n);
   const skill=Object.keys(skills(f)).length?skills(f):common,speeds={...own.speeds,...n.speeds};for(const [k,v] of Object.entries(n.speedBonus))if(k in speeds)speeds[k]+=v;
   return {rank:was.rank,ac:n.ac,temporaryHp:own.temporaryHp??n.temporaryHp,size:n.sizes[f.key]??n.size,speeds,skills:Object.fromEntries(Object.entries(skill).map(([k,v])=>[k,fixed.includes(k)?v:n.skill??v])),...(fixed.length?{fixedSkills:fixed}:{}),
    strikes:own.strikes.map((s):FormStrike=>{
     const same=(list:readonly FormStrike[])=>list.find(x=>x.name.toLowerCase()===s.name.toLowerCase()&&(x.rangeFt===undefined)===(s.rangeFt===undefined))??list.find(x=>s.name.toLowerCase().endsWith(x.name.toLowerCase())&&(x.rangeFt===undefined)===(s.rangeFt===undefined));
     const theirs=same(was.strikes),before=same(first.strikes),dice=s.dice*n.dice+n.moreDice,reach=s.reachFt;
     return {...s,ability:ability(f,s.rangeFt!==undefined),attack:n.attack,dice,bonus:n.bonus!==base.bonus?n.bonus:s.bonus,group:theirs?.group??'brawling',category:theirs?.category??'unarmed',...(theirs?.material?{material:theirs.material}:{}),
      ...(reach===undefined?{}:{reachFt:Math.max(reach+n.moreReach,n.longReach&&reach>=n.longReach.from?n.longReach.to:n.reach??0)}),
      ...(s.extra?{extra:s.extra.map((x,i)=>{const grown=n.dice===1&&!n.moreDice?x.formula:x.category!=='persistent'&&n.dice>1||n.allDice?x.formula.replace(/^(\d+)d/,(_,c)=>Number(c)*n.dice+'d'):theirs?.extra?.[i]&&before?.extra?.[i]?.formula===x.formula?theirs.extra[i].formula:x.formula;return {...x,formula:grown};})}:{})};
    }),...(own.resistances.length?{resistances:own.resistances}:{}),...(own.weaknesses.length?{weaknesses:own.weaknesses.map(w=>n.weakness?{...w,value:n.weakness}:w)}:{}),...(breath?{breath:n.breathDice?{...breath,dice:addDice(breath.dice,n.breathDice)}:breath}:{})};
  })};
  if(!strikeless&&!own.strikes.length)unread.push('no Strikes for '+f.name);
  if(!form.ranks[0].size||!form.ranks[0].ac||!Object.keys(own.speeds).length)unread.push('statistics of '+f.name);
  differs.push(...differences(f,form));
  return form;
 });
 return {forms,differs:[...new Set(differs)],unread};
}
/** Such as "Stegosaurus Tail type bludgeoning, printed piercing". */
function differences(effect:BattleForm,printed:BattleForm):string[]{
 const out:string[]=[],show=(v:unknown):string=>Array.isArray(v)?v.map(show).sort().join(' and ')||'none':v&&typeof v==='object'?Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a<b?-1:1).map(([k,x])=>k+' '+show(x)).join(', ')||'none':v===undefined?'none':String(v);
 const said=new Set<string>();
 // Each difference is named at the first rank that has it.
 const note=(at:string,what:string)=>{if(!said.has(what)){said.add(what);out.push(effect.name+' '+at+what);}};
 const say=(at:string,what:string,a:unknown,b:unknown)=>{if(show(a)!==show(b))note(at,`${what} ${show(a)}, printed ${show(b)}`);};
 say('','traits',effect.traits,printed.traits);say('','hands',effect.hands,printed.hands);say('','senses',effect.senses,printed.senses);say('','matched',effect.matched,printed.matched);
 for(const [i,p] of printed.ranks.entries()){
  const e=effect.ranks[i],at=i&&'at rank '+p.rank+' '||'',left=[...e.strikes];
  for(const k of ['ac','temporaryHp','size','speeds','skills','resistances','weaknesses','fixedSkills'] as const)say(at,k,e[k]??[],p[k]??[]);
  const area=(b=p.breath)=>b&&[b.shape,b.type,b.save];say(at,'breath',area(e.breath),area());
  for(const s of p.strikes){
   const j=left.findIndex(x=>s.name.toLowerCase().endsWith(x.name.toLowerCase())&&(x.rangeFt===undefined)===(s.rangeFt===undefined));
   if(j<0){note(at,'has no '+s.name);continue;}
   const [x]=left.splice(j,1);
   for(const k of ['ability','attack','dice','die','bonus','type','reachFt','rangeFt','rangeMaxFt','extra'] as const)say(at,s.name+' '+k,x[k]??(k==='extra'?[]:undefined),s[k]??(k==='extra'?[]:undefined));
   if(!i)say('',s.name+' traits',x.traits.filter(t=>t!=='unarmed'),s.traits.filter(t=>t!=='unarmed'));
  }
  for(const x of left)note(at,'also has '+x.name);
 }
 return out;
}
