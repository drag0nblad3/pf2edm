// A spell that is one save against its target or area. Its text is restated in
// the wording the shared creature save reader knows, at every rank it can be
// cast at, so spells and creature abilities have one grammar for damage,
// conditions, movement and immunity by degree of success.
import type {Json} from '../src/lib/rules/core/contracts';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import {DAMAGE_TYPES,readSaveActivity,SAVE_TRAITS} from './extract-prose-ir.mjs';
import type {LinkedSource} from './entry-linked-effect';

interface Damage {readonly formula:string;readonly type:string;readonly category:string|null;readonly kinds:readonly string[];readonly applyMod?:boolean;readonly materials?:readonly string[]}
interface Heightening {readonly type:'interval'|'fixed';readonly interval?:number;readonly area?:number;readonly damage?:Readonly<Record<string,string>>;readonly levels?:Readonly<Record<string,Readonly<Record<string,any>>>>}
export interface SpellSaveRank {readonly rank:number;readonly damage:readonly {readonly formula:string;readonly type:string}[];readonly sizeFt?:number;readonly targets?:number;readonly outcomes:Json}
export interface SpellSave {
 readonly save:'fortitude'|'reflex'|'will';readonly basic:boolean;
 readonly target:{readonly kind:'creature';readonly rangeFt:number}|{readonly kind:'area';readonly shape:'burst'|'cone'|'line'|'emanation';readonly rangeFt:number};
 readonly hostileOnly?:true;readonly livingOnly?:true;readonly immunity?:Json;readonly ranks:readonly SpellSaveRank[];
}
/** Traits that need nothing beyond what the shared spell save already does. */
const plainTraits=new Set(['curse','cursebound','illusion','cantrip','focus','cleric','druid','sorcerer','bard','witch','wizard','oracle','psychic','champion','monk','ranger','magus','animist','necromancer','dream','plant','fungus','sanctified','prediction','scrying','subtle','spellshape','detection','teleportation','morph','death','disease','fire','rage','linguistic','contingency','structure','extradimensional','shadow','olfactory','amp','healing','aura','revelation','move','chronomancy','domain']);
const refusedTraits=new Set(['attack','hex','composition','polymorph','summon','ritual','extradimensional','contingency','healing','teleportation','aura','spellshape','morph','move','scrying','amp','structure','disease','prediction','cursebound']);
const dice=/^(\d+)d(\d+)(?:\+(\d+))?$/;
/** A formula raised by its Heightened amount as many times as the rank gives. */
function raised(formula:string,more:string|undefined,times:number):string|undefined{
 if(!times||!more||more==='0')return formula;
 const flat=/^\d+$/;
 if(flat.test(formula)&&flat.test(more))return String(Number(formula)+times*Number(more));
 const a=dice.exec(formula),b=dice.exec(more)??(flat.test(more)?[more,'0',a?.[2],more]:null);
 if(!a||!b||a[2]!==b[2])return;
 const bonus=Number(a[3]??0)+times*Number(b[3]??0);
 return Number(a[1])+times*Number(b[1])+'d'+a[2]+(bonus?'+'+bonus:'');
}
/** "(floor(@item.rank/2))d6" and "(@item.level)d6[persistent,fire]" at a rank. */
function atRank(text:string,rank:number):string{
 return text.replace(/@Damage\[((?:[^[\]]|\[[^[\]]*\])*)\]/g,(all,body:string)=>'@Damage['+body.replace(/\((?:[^()]|\([^()]*\))*\)(?=d\d|\[)/g,part=>{
  const value=resolveFoundryFormula(part,{'item:level':rank,'item:rank':rank});
  return value.ok?String(value.value):part;
 })+']');
}
const plainText=(html:string)=>html.replace(/<\/p>|<br\s*\/?>|<hr\s*\/?>|<\/li>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').split('\n').map(s=>s.trim()).filter(Boolean);
/** Words with which a sentence would do something. Without them, a sentence
 * before the result only tells what the magic looks like. */
const mechanics=/\d|@|\[\[|\b(?:if|unless|immun\w*|choos\w*|chosen|choice|terrain|bonus|penalt\w+|speeds?|temporar\w+|hit points?|heal\w*|can['’]t|cannot|can|may|must|only|gains?|loses?|save|attempts?|until|turns?|rounds?|minutes?|actions?|reactions?|fly|teleport\w*|unattended|objects?|obscur\w+|lights?|except|instead|spaces?|squares?|ends?|duration|living|undead|damage|resist\w*|weakness|extinguish\w*|adjacent|feet|foot|heal\w*|move[sd]?|conceal\w*|when\w*|while|first|subsequent\w*|each|every|all|other than|disbelieve|counteract\w*|dispel\w*|willing|size|incorporeal|summon\w*|control\w*|drop\w*|knock\w*|push\w*|pull\w*|effects? (?!of)|worse|better|degree)\b/i;
const story=(sentence:string)=>!mechanics.test(sentence);
const clean=(tale:string)=>story(tale.replace(/\b(?:each|all) (?:nearby )?(?:creatures?|enem(?:y|ies)|foes?)(?: in the area)?\b/i,''));
/** Who, how much and against which save, in one sentence of a spell. */
function clause(sentence:string):{damage?:string;save?:string;who?:string}|undefined{
 const D='@Damage\\[((?:[^[\\]]|\\[[^\\]]*\\])*)\\](?: damage)?',S='(basic )?(Fortitude|Reflex|Will) (?:save|saving throw)',
  tail='(?:[,;]? ?\\(?(?:(?:with|and must attempt|and attempts?|and can attempt|depending on|based on|modified by) )?(?:an? |its |their |the results? of (?:its|their|an?) )?'+S+'\\)?)?',
  who='(?:(?:to )?((?:[Ee]ach|[Aa]ll|[Aa]ny)?(?: ?living)? ?(?:creatures?|enem(?:y|ies)|foes?)) (?:in|within|caught in) the (?:area|cone|line|burst|emanation)|(?:to )?(?:the|your) (?:target|creature)|it|them)?';
 const whose=(said?:string)=>said?{who:'each '+(/living/.test(said)?'living ':'')+(/enem|foe/i.test(said)?'enemy':'creature')}:{};
 const kind=(basic?:string,name?:string)=>name?{save:name.toLowerCase()+(basic?' basic':'')}:{};
 const said=sentence.trim().replace(/, with the following (?:results|effects)\.$/,'.');
 // "You ..., dealing 6d6 fire damage to creatures in the area (basic Reflex save)."
 let m=new RegExp('^(.+?)(?:,? (?:and )?|,? (?:which|that) )(dealing|deals?|takes?|taking) '+D+' ?'+who+tail+'\\.$','i').exec(said);
 const lone=new RegExp('^'+who+'$','i'),subject=m&&(lone.exec(m[1])??lone.exec(m[1].replace(/^.+?(?:, |: )(?:and )?/,'')));
 if(m&&(subject||/^deal/i.test(m[2])&&clean(m[1])||/^deal/i.test(m[2])&&/^(?:you|it|this(?: spell)?|the spell)$/i.test(m[1])))return {damage:m[3],...whose(m[4]??subject?.[1]),...kind(m[5],m[6])};
 // "... penetrates the minds of all enemies in the area."
 if(/\b(?:each|all) (?:enem|foe)/i.test(said)&&said!==said.replace(/\b(?:each|all) (?:enem(?:y|ies)|foes?) in the area\b/i,'')&&clean(said))return whose('enemy');
 m=new RegExp('^'+who+' (?:must (?:each )?(?:attempt|make)|attempts?) an? '+S+'\\.$','i').exec(said);
 if(m)return {...whose(m[1]),...kind(m[2],m[3])};
 m=new RegExp('^(?:The )?(?:effects?|results?|outcome) (?:is|are|depends?) (?:determined by|based on|on) (?:the target[\'’]s|its|their|the result of (?:the target[\'’]s|its|their)|a|each creature[\'’]s) '+S+'\\.$','i').exec(said);
 if(m)return kind(m[1],m[2]);
 // "You sap the target's strength, depending on its Fortitude save."
 m=new RegExp('^(.+?), (?:depending on|based on) (?:its|their|the target[\'’]s|a) '+S+'\\.$','i').exec(said);
 if(m&&story(m[1]))return kind(m[2],m[3]);
}
const sentenceEnd=/(?<=[.!?])\s+(?=[A-Z@(])/;
/** A sentence as the reviewed corrections quote it. */
const labelled=(sentence:string)=>sentence.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).trim();
const degree=/^(?:Critical Success|Success|Failure|Critical Failure) /;

const raising=new Set(['the','initial','persistent','damage','increases','increase','by','and','each','dealt','to','target','creatures','spell','spell’s','type','of','on','a','success','failure','critical','or']);
const counts=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
/** How much each rank-based formula in the text rises between two ranks. */
function formulaSteps(told:string,from:number,to:number):string[]{
 const at=(rank:number)=>[...atRank(told,rank).matchAll(/@Damage\[\(?(\d+)\)?(d\d+)?\[/g)].map(m=>[Number(m[1]),m[2]??''] as const),low=at(from),high=at(to);
 return low.length===high.length?low.flatMap(([n,die],i)=>high[i][1]===die&&high[i][0]>n?[high[i][0]-n+die]:[]):[];
}
/** Heightened lines the numbers above already carry. Others end the ranks. */
function heightenedBy(line:string,height:Heightening|undefined,base:number,told:string):{upTo:number;targets?:readonly [number,number]}|undefined{
 const m=/^Heightened \((?:\+(\d+)|(\d+)(?:st|nd|rd|th))\) (.+?)\.?$/.exec(line);
 if(!m)return;
 const every=m[1]?Number(m[1]):undefined,at=m[2]?Number(m[2]):undefined,upTo=at?at-1:base+every!-1;
 const said=m[3].replace(/@Damage\[([^[\]]+)\[[^\]]*\][^\]]*\](?:\{[^}]*\})?/g,'$1'),
  // Damage the text itself states by rank rises by the difference between two casts.
  stepped=every!==undefined?formulaSteps(told,base,base+every):[],known=every!==undefined?height?.type==='interval'?height.interval===every:stepped.length>0:height?.type==='fixed'&&!!height.levels?.[at!];
 const targets=/^(?:You|The spell) can target up to (\d+|[a-z]+) creatures$/.exec(said),most=Number(targets?.[1])||counts.indexOf(targets?.[1]??'');
 if(most>1&&at!==undefined)return {upTo:10,targets:[at,most]};
 if(!known)return {upTo};
 const step=every!==undefined?height?.damage:undefined,amounts=new Set([...Object.values(step??{}).filter(v=>v&&v!=='0'),...stepped]);
 // "The piercing damage increases by 2d4, and the persistent bleed damage by 1."
 const raise=new Set<string>(said.match(/\d+(?:d\d+)?(?:\+\d+)?/g)??[]);
 const words=said.toLowerCase().replace(/[\d+,.]|(?<=\d)d(?=\d)/g,' ').split(/\s+/).filter(Boolean);
 if(amounts.size&&!height?.area&&/\bdamage\b/.test(said)&&/\bincreases? (?:the damage )?by\b/i.test(said)&&words.every(w=>raising.has(w)||DAMAGE_TYPES.has(w))&&raise.size===amounts.size&&[...raise].every(v=>amounts.has(v)))return {upTo:10};
 return {upTo};
}
const spelled=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

/** The spell as one save at every rank the text settles, or why not. */
export function readSpellSave(spell:LinkedSource,flavor:readonly string[]=[],left:readonly string[]=[]):{data:SpellSave;unplayed:readonly string[]}|{refused:string}{
 const {system}=spell,save=system.defense?.save,traits:readonly string[]=system.traits?.value??[],height=system.heightening as Heightening|undefined;
 if(!save)return {refused:'no save'};
 if(![1,2,3].includes(Number(system.time?.value)))return {refused:'cost'};
 if(system.publication?.remaster!==true)return {refused:'not a Remaster spell'};
 if(system.duration?.sustained)return {refused:'sustained'};
 if(system.requirements||system.ritual||system.counteraction||system.rules?.length||Object.keys(system.overlays??{}).length||system.defense.passive)return {refused:'more than one save'};
 const odd=traits.find(t=>refusedTraits.has(t)||!SAVE_TRAITS.has(t)&&!plainTraits.has(t));
 if(odd)return {refused:'trait '+odd};
 const lasts=/^(1 round|\d+ rounds|1 minute)$/.exec(String(system.duration?.value??''))?.[1];
 if(system.duration?.value&&!lasts&&system.duration.value!=='varies')return {refused:'duration '+system.duration.value};
 const range=String(system.range?.value??'').trim(),feet=range==='touch'?5:Number(/^(\d+) feet$/.exec(range)?.[1]),aim=String(system.target?.value??'').trim(),area=system.area as {type:string;value:number;details?:string}|null;
 let target:SpellSave['target'],living=false,most=1;
 if(area){
  if(area.details||aim||!['burst','cone','line','emanation'].includes(area.type)||area.type==='burst'!==!!feet||range&&area.type!=='burst')return {refused:'area'};
  target={kind:'area',shape:area.type as 'burst',rangeFt:area.type==='burst'?feet:area.value};
 }else{
  const who=/^(?:1|up to (\d+)) (living )?(?:creatures?|enem(?:y|ies))$/.exec(aim);
  if(!who||!feet)return {refused:'target '+aim+' / '+range};
  living=!!who[2];most=Number(who[1]??1);target={kind:'creature',rangeFt:feet};
 }
 const base=Number(system.level.value),lines=plainText(String(system.description?.value??'')),rises=lines.filter(l=>l.startsWith('Heightened (')),told=lines.filter(l=>!l.startsWith('Heightened ('));
 let last=10;
 const unplayed:string[]=[],targetSteps:(readonly [number,number])[]=[];
 for(const line of rises){
  const read=heightenedBy(line,height,base,told.join('\n'));
  if(!read||read.upTo<base)return {refused:'heightening'};
  if(read.upTo<10){last=Math.min(last,read.upTo);unplayed.push(line);}
  if(read.targets)targetSteps.push(read.targets);
 }
 if(!rises.length&&height)return {refused:'heightening without text'};
 // Bleed is always persistent, however the data marks it.
 const parts=(Object.entries(system.damage??{}) as [string,Damage][]).map(([id,p])=>[id,p.type==='bleed'?{...p,category:'persistent'}:p] as const);
 if(parts.some(([,p])=>p.applyMod||p.materials?.length||p.kinds?.length!==1||p.kinds[0]!=='damage'||p.category&&p.category!=='persistent'))return {refused:'damage'};
 // An area's damage is one shared roll of one type.
 if(area&&new Set(parts.filter(([,p])=>!p.category).map(([,p])=>p.type)).size>1)return {refused:'two damage types in an area'};
 const ranks:SpellSaveRank[]=[];
 let shared:Omit<SpellSave,'ranks'>|undefined;
 for(let rank=base;rank<=last;rank++){
  const times=height?.type==='interval'?Math.floor((rank-base)/height.interval!):0,stated:string[]=[];
  let lost=false;
  const now=parts.map(([id,p])=>{const formula=raised(p.formula.replace(/\s/g,''),height?.damage?.[id],times);if(!formula)lost=true;return {...p,formula:formula??'',was:p.formula.replace(/\s/g,'')};});
  if(lost)return {refused:'damage heightening'};
  const spoken:{damage?:string;save?:string;who?:string}={};
  let unclear=false;
  const text=told.flatMap(line=>{
   let s=atRank(line,rank);
   for(const p of now){
    const kind=(p.category?'persistent,':'')+p.type,plain=p.was+' '+(p.category?'persistent ':'')+p.type+' damage',tagged=new RegExp('@Damage\\['+spelled(p.was)+'\\['+kind+'\\][^\\]]*\\](?:\\{[^}]*\\})?');
    const put=(all:string)=>{stated.push(kind);return '@Damage['+p.formula+'['+kind+']]'+(all.endsWith(' damage')?' damage':'');};
    if(tagged.test(s))s=s.replace(tagged,put);else if(s.includes(plain))s=s.replace(plain,put);
   }
   for(let n=1;n<now.length+1;n++)s=s.replace(/(@Damage\[(?:[^[\]]|\[[^\]]*\])*)\](?: damage)? (?:plus|and) @Damage\[((?:[^[\]]|\[[^\]]*\])*)\]/,'$1,$2]');
   s=s.replace(/\b(half|full|double) the (?:[a-z]+ )?damage/g,'$1 damage').replace(/\byour next turn\b/g,'the caster’s next turn')
    .replace(/ (?:and|, and is|and is) immune to (?:this spell|the spell|[\w' ]+) for /,' and temporarily immune for ');
   if(/^@UUID\[Compendium\.pf2e\.spell-effects\.Item\.[^\]]*\]$/.test(s))return [];
   s=s.replace(/; (on a (?:critical )?failure,)/,(_,on)=>'. O'+on.slice(1)).replace(/^(On a|If) /,'$1 ');
   if(traits.includes('auditory'))s=s.replace(/ (?:that|who) can hear(?: you)?(?= must)/,'');
   const reviewed=[...flavor,...left];
   s=s.split(sentenceEnd).filter(sentence=>!reviewed.includes(labelled(sentence.replace(degree,'')))).join(' ');
   if(!s)return [];
   if(degree.test(s))return [s.replace(/ for (?:the spell['’]s duration|the duration(?: of the spell)?)\b/g,lasts?' for '+lasts:'$&').replace(/\bThe (?:affected )?enemy\b/g,'The creature').replace(/, and it (?=falls|is|becomes)/g,' and ')
     // "The target takes no damage, with a brief sensation of pain"; "babbles incoherently and is stunned 1".
     .replace(/^((?:Critical )?(?:Success|Failure) The (?:target|creature) takes no damage), with ([^.]*)\.$/,(all,kept,tale)=>story(tale)?kept+'.':all).replace(/, with no save to end early\.$/,'.')
     .replace(/^((?:Critical )?(?:Success|Failure) The (?:target|creature)) (?!is |takes |falls |becomes )([^,.@]*?) and (?=(?:is|takes|falls|becomes) )/,(all,who,tale)=>story(tale)?who+' ':all)
     .replace(/; while it['’]s ([a-z-]+), it['’]s also ([^;]+)\.$/,' and $2 for as long as it\'s $1.').replace(/, (is @UUID[^,]*?) and is (.+ for as long as )/,' and $1 and is $2')];
   const kept=s.split(sentenceEnd).filter(sentence=>{
    const heard=clause(sentence);
    if(!heard){if(/^(?!On a |An? creature that |Creatures that ).*@Damage/.test(sentence))unclear=true;return !story(sentence);}
    if((['damage','save','who'] as const).some(k=>heard[k]!==undefined&&spoken[k]!==undefined&&spoken[k]!==heard[k]))unclear=true;
    Object.assign(spoken,heard);return false;
   });
   return kept.length?[kept.join(' ')]:[];
  });
  if(unclear)return {refused:'unread damage or save'};
  const own=save.statistic+(save.basic?' basic':'');
  // The save is part of the spell's data; the text need not repeat it.
  if(spoken.save!==undefined&&spoken.save!==own&&spoken.save+' basic'!==own)return {refused:'another save'};
  const each=target.kind==='area'?(spoken.who??'each creature')+' in a @Template['+target.shape+'|distance:'+area!.value+']'+(target.shape==='burst'?' within '+target.rangeFt+' feet':''):'a creature within '+target.rangeFt+' feet';
  const check='@Check['+save.statistic+'|dc:20'+(save.basic?'|basic':'')+']';
  // A burst's own distance is not one of its recipients.
  text.unshift(...(target.kind==='area'?[each[0].toUpperCase()+each.slice(1)+(spoken.damage?' takes @Damage['+spoken.damage+'] damage ('+check+' save).':' must attempt a '+check+' save.')]
   :['The magic reaches '+each+'. The target '+(spoken.damage?'takes @Damage['+spoken.damage+'] damage ('+check+' save).':'must attempt a '+check+' save.')]));
  const item={type:'action',name:spell.name,system:{actionType:{value:'action'},actions:{value:1},traits:{value:traits.filter(t=>SAVE_TRAITS.has(t))},description:{value:text.map(l=>'<p>'+l.replace(degree,m=>'<strong>'+m.trim()+'</strong> ')+'</p>').join('')}}};
  const read=readSaveActivity(item,undefined,[]) as {mechanics?:any;reason?:string;said?:string};
  if(!read.mechanics)return {refused:read.reason+(read.said?': '+read.said:'')};
  const {save:kind,target:at,damage,outcomes,immunity,hostileOnly,livingOnly,magical:_m,dc:_d,actions:_a,traits:_t,frequency:_f,requiresVisualOrigin:_v,...rest}=read.mechanics;
  if(Object.keys(rest).length)return {refused:'recipients '+Object.keys(rest)};
  if(kind!==save.statistic)return {refused:'another save'};
  if(new Set(stated).size!==new Set(parts.map(([,p])=>(p.category?'persistent,':'')+p.type)).size)return {refused:'damage the text does not state'};
  void at;
  shared={save:kind,basic:!!save.basic,target,...(hostileOnly?{hostileOnly}:{}),...(living||livingOnly?{livingOnly:true}:{}),...(immunity?{immunity}:{})};
  const targets=targetSteps.filter(([r])=>rank>=r).at(-1)?.[1]??most;
  ranks.push({rank,damage,...(area?{sizeFt:area.value}:{}),...(targets>1?{targets}:{}),outcomes});
 }
 return shared?{data:{...shared,ranks},unplayed}:{refused:'no rank settled'};
}
