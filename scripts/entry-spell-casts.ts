// A spell whose caster chooses how many actions to spend on it. The pinned
// spell gives each count its own area, damage and heightening; its text says
// the same, and what else that count does. Each count is written out here as a
// spell of its own, so the readers of ordinary spells read it unchanged. A
// number the text and the data disagree on refuses the whole spell.
import type {LinkedSource} from './entry-linked-effect';

export interface ActionCast {readonly actions:1|2|3;readonly spell:LinkedSource;/** Whoever is in the area takes the damage without a save. */readonly automatic?:true}
type Fields=Record<string,any>;
/** The pinned change laid over the spell. A null field is left out of it. */
function laid(base:Fields,over:Fields):Fields{
 const out:Fields={...base};
 for(const [key,value] of Object.entries(over))out[key]=value&&typeof value==='object'&&!Array.isArray(value)&&out[key]&&typeof out[key]==='object'?laid(out[key],value):value;
 return out;
}
const glyph=/^<p>\s*<span class="action-glyph">([123])<\/span>\s*/,twoRounds=/^<p>\s*<strong>Two Rounds<\/strong>/,rising=/^<p>\s*<strong>Heightened \(\+(\d+)\)<\/strong>\s*/;
/** Sentences that only announce the paragraphs below them. */
const announces=/ ?(?:The number of actions you spend (?:when )?Casting (?:this|the) Spell determines [^.]+|The spell['’]s effect is based on how many actions you spend when Casting (?:this|the) Spell)\./g;
/** How much a Heightened line adds for one count: "by 1d6, or by 2d6 if you use 2 or 3 actions". */
export function raiseFor(line:string,actions:number):string|undefined{
 const said=line.replace(/<[^>]+>/g,'').trim(),steps=[...said.matchAll(/\b(?:by|or(?! by)) (\d+d\d+|\d+)(?: for each damage type)?(?: (?:(?:with|for) (?:the )?([^,.]*?)[- ]actions? versions?|if you use ([^,.]*?) actions?|for (?:all|the other) versions))?(?=[,.]| and |$)/g)];
 // Every number has to be one of these, and nothing else may be raised.
 if(!steps.length||!/^(?:The|The (?:initial|amount of)) damage increases? by /.test(said)||[...said.matchAll(/\d+(?:d\d+)?/g)].length!==steps.reduce((n,s)=>n+[...s[0].matchAll(/\d+(?:d\d+)?/g)].length,0))return;
 const counts=(s:RegExpMatchArray)=>(s[2]??s[3])?.match(/\d/g)?.map(Number),own=steps.filter(s=>counts(s)?.includes(actions)),rest=steps.filter(s=>!counts(s));
 return own.length===1?own[0][1]:!own.length&&rest.length===1?rest[0][1]:undefined;
}
/** The spell once for each count of actions it can be cast with, undefined for
 * any other spell. `unplayed` is the text of the longer casting. */
export function spellCasts(spell:LinkedSource):{casts:readonly ActionCast[];unplayed:readonly string[]}|{refused:string}|undefined{
 const {system}=spell,time=/^([12]) to (3|2 rounds)$/.exec(String(system.time?.value)),overlays=Object.values(system.overlays??{}) as {overlayType?:string;system?:Fields}[];
 const twoOrThree=!time&&String(system.time?.value)==='2'&&overlays.some(o=>String(o.system?.time?.value)==='3');
 if(!time&&!twoOrThree||!overlays.length)return;
 const counts=twoOrThree?([2,3] as const):([1,2,3] as const).filter(n=>n>=Number(time![1])),html=String(system.description?.value??'').replace(/<hr\s*\/?>/g,'').replace(/ class="[^"]*(?<!action-glyph)"/g,''),lines=html.split(/(?<=<\/p>)\s*/).filter(Boolean),longer=lines.filter(l=>twoRounds.test(l));
 if(longer.length!==(time?.[2]==='2 rounds'?1:0)||overlays.some(o=>o.overlayType!=='override'))return {refused:'casting time'};
 const own=new Map<number,string>();
 for(const l of lines){const n=glyph.exec(l)?.[1];if(n){if(own.has(Number(n)))return {refused:'two texts for one count'};own.set(Number(n),l);}}
 if(own.size&&counts.some(n=>!own.has(n)))return {refused:'a count without its text'};
 const casts:ActionCast[]=[];
 for(const actions of counts){
  const over=overlays.filter(o=>{const t=String(o.system?.time?.value??''),span=/^(\d) to (\d)$/.exec(t);return span?actions>=Number(span[1])&&actions<=Number(span[2]):t===String(actions);});
  if(over.length>1)return {refused:'two changes for one count'};
  const {overlays:_o,...plain}=laid(system,over[0]?.system??{}) as Fields,area=plain.area as {type?:string;areaType?:string;value?:unknown}|null,shaped=area?.areaType??area?.type,sizeFt=Number(area?.value);
  // "All creatures" beside an area names nobody the area does not.
  const everyone=/^(?:all|each) (living )?(creature|foe)s?(?: in the area)?$/i.exec(String(plain.target?.value??''));
  if(area&&everyone)plain.target={...plain.target,value:''};
  // "... damage to a single enemy", where the data only says that the target varies.
  const single=!area&&['','varies'].includes(String(plain.target?.value??''))?/ to a single (enemy|creature)\b/.exec(own.get(actions)??''):null;
  if(single)plain.target={...plain.target,value:'1 '+single[1]};
  // The range is that of the counts with a target; an area around the caster has none.
  if(area&&!system.area&&shaped!=='burst')plain.range={...plain.range,value:''};
  // "Creatures in the area don't attempt a saving throw and instead automatically take 20 force damage."
  const unsaved=/ Creatures in the area don['’]t attempt a saving throw and instead automatically take (?:@Damage\[)?(\d+(?:d\d+)?)(?:\[[a-z]+\]\])? ([a-z]+) damage\./.exec(own.get(actions)??'');
  if(!!unsaved!==(!!system.defense&&!plain.defense))return {refused:'a save differs from its data'};
  if(unsaved)plain.defense=system.defense;
  let lost='',square=shaped==='square',grows=Number(plain.heightening?.area??0);
  const parts=Object.entries((plain.damage??{}) as Record<string,{formula:string;type:string}>),raise=(plain.heightening?.damage??{}) as Record<string,string>;
  const each=(said:string)=>parts.length>0&&parts.every(([id])=>raise[id]===said);
  const sized=(said:string,shape?:string)=>{if(sizeFt!==Number(said)||shape&&shape!==shaped)lost='the area differs from its data';return '';};
  const text=lines.filter(l=>!twoRounds.test(l)&&(!glyph.test(l)||l===own.get(actions))).map(l=>{
   const mine=glyph.test(l);
   const step=rising.exec(l);
   if(step){
    // What the line adds to the longer casting is told with that casting.
    const body=longer.length?l.slice(step[0].length).replace(/, as well as the additional damage for the 2-round casting time, each increase by /,' increases by ').replace(/, and the damage to [^.,]* while in your [^.,]* increases by \d+(?=\.)/,''):l.slice(step[0].length);
    if(grows&&/^The initial radius increases by (\d+) feet\.?<\/p>/.test(body)){
     if(grows!==Number(/\d+/.exec(body)![0]))lost='the area differs from its data';
     return step[0]+'The area increases by '+grows+' feet.</p>';
    }
    const by=raiseFor(body,actions);
    if(!by)lost='unread heightening';
    // Damage the data leaves to the text of each count rises in the data of that count.
    else if(!each(by)||Number(plain.heightening.interval)!==Number(step[1]))lost='heightening differs from its data';
    return step[0]+'The damage increases by '+by+'.</p>';
   }
   // The shared words give the damage of the first count.
   if(!glyph.test(l))for(const [id,p] of parts){const was=system.damage?.[id]?.formula;if(was&&was!==p.formula)l=l.replaceAll(was+' '+p.type+' damage',p.formula+' '+p.type+' damage');}
   let s=l.replace(glyph,'<p>').replace(/^<p>\s*(?:<strong>)?\((?:[a-z]+(?:, )?)+\)(?:<\/strong>)?\s*/,'<p>').replace(announces,'');
   // "If you use 2 actions to cast it, increase the cone to 30 feet and the damage to 3d6."
   s=s.replace(/ ?If you use ([23]) actions to cast [^,.]+, increase (?:the size of )?the \w+ to (\d+) feet and the damage to (\d+d\d+)\./g,(_,n,feet,formula)=>{
    if(Number(n)===actions&&(sizeFt!==Number(feet)||parts.length!==1||parts[0][1].formula!==formula))lost='a count differs from its data';
    return '';
   }).replace(/ ?For each additional action you use when Casting the Spell, increase the (\w+)['’]s radius by (\d+) feet\./g,(_,shape,feet)=>{
    if(shape!==shaped||sizeFt!==Number((system.area as {value:unknown}|null)?.value)+Number(feet)*(actions-counts[0]))lost='the area differs from its data';
    return '';
   }).replace(/ ?If you Cast this Spell with 2 actions, it has an area of an? (\d+)-foot (\w+); if you Cast this Spell with 3 actions, it has a range of (\d+) feet and an area of an? (\d+)-foot (\w+)\./g,(_,f2,s2,r3,f3,s3)=>{
    if(actions===2&&(sizeFt!==Number(f2)||shaped!==s2||String(plain.range?.value??'')!==''))lost='the area differs from its data';
    if(actions===3&&(sizeFt!==Number(f3)||shaped!==s3||String(plain.range?.value??'')!==r3+' feet'))lost='the area differs from its data';
    return '';
   });
   // Its own paragraph tells how much; here only the save counts, which the data gives.
   s=s.replace(/ ?(?:The \w+ deals|Creatures in the (?:spell['’]s )?area take) [a-z]+(?: and [a-z]+)? damage with an? (?:basic )?(?:Fortitude|Reflex|Will) save\./,'')
    .replace(/, and is also ((?:(?! if ).)+) if it fails its save\./,'. A creature that fails its save is $1.');
   if(!mine&&system.area)s=s.replace(/ in an? (\d+)-foot (cone|line|emanation)\b/g,(_,feet,shape)=>{if(Number(feet)!==Number(system.area.value)||shape!==system.area.type)lost='the area differs from its data';return ' in the area';});
   s=s.replace(/\bOn a (critical )?failure, they['’]re also /g,(_,critical)=>'A creature that '+(critical?'critically ':'')+'fails its save is ');
   if(own.has(actions)&&everyone&&area)s=s.replace(/\bThe target takes /,'Each '+(everyone[1]??'')+everyone[2]+' in the area takes ');
   if(mine){
    const template=(_:string,shape:string,feet:string)=>{sized(feet,shape);return ' the area';};
    if(unsaved){if(!area||Object.values((plain.damage??{}) as Record<string,{formula:string;type:string}>).map(p=>p.formula+' '+p.type).join()!==unsaved[1]+' '+unsaved[2])lost='damage differs from its data';s=s.replace(/^<p>(?:The \w+ home in on creatures\.)?/,'<p>').replace(unsaved[0],' The spell deals '+unsaved[1]+' '+unsaved[2]+' damage.');}
    s=s.replace(/^<p>\s*This spell affects a single (\d+)-foot square and deals /,(_,feet)=>{sized(feet,'square');return '<p>The spell deals ';});
    s=s.replace(/ (?:an? )?@Template\[(?:type:)?(\w+)\|distance:(\d+)\](?:\{[^}]*\})?/g,template)
     .replace(single?.[0]??/$^/,' to the target')
     .replace(/^<p>\s*This spell affects all squares in the area(?: and deals |\.\s*The spell deals )/,'<p>The spell deals ')
     .replace(/^<p>The spell is the area\.\s*/,'<p>').replace(/^<p>The line is (\d+) feet long\.\s*/,(_,feet)=>{sized(feet,'line');return '<p>';})
     .replace(/^<p>This spell is an? (\d+)-foot (\w+), dealing /,(_,feet,shape)=>{sized(feet,shape);return '<p>The spell deals ';})
     .replace(/^<p>This spell deals ([^,.]+), and its area is an? (\d+)-foot (\w+)\./,(_,dealt,feet,shape)=>{
      if(shape==='square'&&feet==='5'&&shaped==='burst')square=true;
      sized(feet,square?undefined:shape);
      // The pinned change for one count may leave its damage out; the count's own words give it.
      const told=/^(\d+d\d+) ([a-z]+) damage$/.exec(dealt);
      if(told&&parts.length===1&&parts[0][1].type===told[2]&&!over[0]?.system?.damage?.[parts[0][0]]?.formula){plain.damage={[parts[0][0]]:{...parts[0][1],formula:told[1]}};}
      return '<p>The spell deals '+dealt+'.';
     })
     .replace(/^<p>The spell targets all living creatures in the area\.\s*/,()=>{if(!everyone?.[1])lost='a count differs from its data';return '<p>';})
     // Why a creature that fails gets worse is only told.
     .replace(/(on a critical failure\)) due to [^.@\d]+\./,'$1.')
     .replace(/ an? \d+-foot (?:line|cone)(?=\.)/,' the area')
     .replace(/^<p>The spell targets one living creature in range(?:, and the damage is (\d+d\d+) (\w+) damage instead of (\d+d\d+))?\.\s*/,(_,formula,type,was)=>{
      if(area||plain.target?.value!=='1 living creature'||formula&&(parts.length!==1||parts[0][1].formula!==formula||parts[0][1].type!==type||(system.damage as typeof plain.damage)[parts[0][0]].formula!==was))lost='a count differs from its data';
      return '<p>';
     });
   }
   return s;
  }).filter(l=>l.replace(/<[^>]+>/g,'').trim());
  if(lost)return {refused:lost};
  if(area&&!Number.isSafeInteger(sizeFt))return {refused:'area'};
  casts.push({actions,...(unsaved?{automatic:true as const}:{}),spell:{...spell,system:{...plain,time:{...plain.time,value:String(actions)},...(area?{area:{type:square?'cube':shaped,value:sizeFt}}:{}),description:{...plain.description,value:text.join('\n')}}} as LinkedSource});
 }
 return {casts,unplayed:longer.map(l=>l.replace(/@Template\[(?:type:)?(\w+)\|distance:(\d+)\]/g,'$2-foot $1').replace(/@Damage\[(\d+d\d+)\[([a-z,]+)\][^\]]*\]/g,'$1 $2').replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,n,label)=>label??n).replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim())};
}
