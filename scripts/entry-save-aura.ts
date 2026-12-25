// Creature auras that call for a saving throw (slice 4.3). The text of an aura
// says when it is met and by whom; the rest is an ordinary save activity. So
// the timing is read here, and what remains is put in the words that
// extract-prose-ir.mjs already reads. Anything unread leaves the aura manual.
import {readSaveActivity,SAVE_TRAITS,strip} from './extract-prose-ir.mjs';
import type {SourceDoc} from './compile-entries';

/** When a creature meets the aura. `enter` alone also counts for a creature the
 * aura reaches first; `start` and `end` are of that creature's own turn. */
export type AuraMoment='enter'|'start'|'end';
/** `family`: all such auras share one immunity. `recovered`: so does whoever
 * rids itself of this condition. */
export interface SaveAura {on:AuraMoment[];radiusFt:number;family?:string;recovered?:string;mechanics:Record<string,unknown>;unplayed:string[]}
type Read={reason:string;said?:string}|SaveAura;

const VERB='(?:(?:first )?enter(?:s|ing)?|moves? into|(?:start|begin)(?:s|ning|ing)?(?: (?:its|their) turn)?|ends? (?:its|their) turn|ending (?:its|their) turn)';
const SPOT='(?: within \\d+ feet of the [\\w-]+)?(?: (?:(?:with)?in|into|inside) )?(?: ?(?:the|this|a|an|its|there|it)\\b)?(?:(?: [\\w\'’-]+){0,4}? ?(?:aura|area|emanation)(?:[\'’]s (?:emanation|area))?)?';
const WHEN=VERB+SPOT+'(?:,? (?:or|and) (?:who |that |when it )?'+VERB+SPOT+')?';
const WHO='((?:living )?(?:non-?[a-z]+ )?(?:creatures?|enem(?:y|ies)|opponents?|foes?)|non-[a-z]+)';
const moments=(text:string):AuraMoment[]=>[...(/\b(?:enter|moves? into)/.test(text)?['enter' as const]:[]),...(/\b(?:start|begin)/.test(text)?['start' as const]:[]),...(/\bend(?:s|ing)\b/.test(text)?['end' as const]:[])];
const LINK=/@UUID\[[^\]]*\](?:\{[^}]*\})?/.source,SPAN='(?:1 minute|10 minutes|1 hour|24 hours|1 day)';

/** Two auras whose results outlast or follow the aura itself. */
function readHoldingAura(text:string,radiusFt:number):SaveAura|undefined{
 const none={damageMultiplier:0,conditions:[]},mechanics=(save:string,dc:string,failure:object[],criticalFailure:object[],seconds:number,degrees:string[])=>
  ({save,dc:Number(dc),damage:[],outcomes:{criticalSuccess:none,success:none,failure:{damageMultiplier:0,conditions:failure},criticalFailure:{damageMultiplier:0,conditions:criticalFailure}},immunity:{seconds,scope:'same-caster',degrees}});
 const every=['criticalSuccess','success','failure','criticalFailure'];
 const heavy=/^A creature that enters the [\w ]+ must attempt a @Check\[(\w+)\|dc:(\d+)\] save\. It is then temporarily immune for (\d+) minutes\. Success The creature is unaffected\. Failure The creature is encumbered while it remains in the area\. If the creature is already encumbered, it is Immobilized while it remains within the aura\. Critical Failure As failure, but the effect persists for (\d+) rounds after leaving the aura\.$/.exec(text);
 if(heavy){const held={name:'Encumbered',whileInAura:true,ifAlready:'Immobilized'};return {on:['enter'],radiusFt,mechanics:mechanics(heavy[1],heavy[2],[held],[{...held,lingersRounds:Number(heavy[4])}],Number(heavy[3])*60,every),unplayed:[]};}
 const lure=/^The [\w ]+ constantly produces [^.]+\. Each creature within the emanation must succeed a @Check\[(\w+)\|dc:(\d+)\] save or become Fascinated with the ([\w ]+) and compelled to move toward it on the creature['’]s turn\. Creatures fascinated this way are also Off-Guard\. If the \3 attacks, the fascinated condition ends only for the creature that is attacked\. On a successful save, a creature is temporarily immune to [\w ]+ for 24 hours\.$/.exec(text);
 if(lure){const drawn={name:'Fascinated',compelledApproach:{avoidWater:false,endsWhenAttacked:true}};return {on:['enter','start'],radiusFt,mechanics:mechanics(lure[1],lure[2],[drawn],[drawn],86400,every.slice(0,2)),unplayed:[]};}
}
export function readSaveAura(item:any,root:SourceDoc|undefined,flavor:readonly string[]=[],omitted:readonly string[]=[]):Read{
 const sys=item.system??{},printed:string[]=sys.traits?.value??[];
 if(item.type!=='action'||sys.actionType?.value!=='passive'||!printed.includes('aura'))return {reason:'not-an-aura'};
 // The Aura element only draws the emanation. Any other says something more.
 const rules:any[]=sys.rules??[],drawn=rules.find(r=>r?.key==='Aura'),others=rules.filter(r=>r!==drawn),toggles=others.filter(r=>r?.key==='RollOption'&&r.toggleable);
 if(!drawn||others.some(r=>r?.key!=='TokenLight'&&!toggles.includes(r))||drawn.effects?.length||(drawn.predicate??[]).some((p:any)=>!toggles.some(t=>[p,p?.not].some(x=>x===t.option||x===t.option+':active'))))return {reason:'has-rule-elements'};
 // Kept on the entry for immunities; the save grammar has no use for them.
 const traits=printed.filter(t=>!['aura','olfactory','inhaled','disease','curse','misfortune','illusion'].includes(t));
 if(!traits.every(t=>SAVE_TRAITS.has(t)))return {reason:'unsupported-trait'};
 // The family texts link a condition by its document ID, and name it beside.
 const lines=strip(String(sys.description?.value??'').replace(/(@UUID\[Compendium\.pf2e\.conditionitems\.Item\.)\w{16}(\]\{([A-Z][a-z-]+)(?: \d)?\})/g,'$1$3$2')),unplayed:string[]=others.some(r=>r.key==='TokenLight')?['The light it sheds.']:[];
 const lead=/^(\d+) feet(?:\.|,|$)\s*/.exec(lines[0]??'');
 if(!lead||Number(lead[1])!==drawn.radius||Number(lead[1])%5)return {reason:'unread-radius'};
 lines[0]=lines[0].slice(lead[0].length);
 if(!lines[0])lines.shift();
 const holding=readHoldingAura(lines.join(' ').replace(/@UUID\[[^\]]*\.([A-Za-z -]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/\s+/g,' ').trim(),drawn.radius);
 if(holding&&!unplayed.length)return holding;
 const T='@Template[emanation|distance:'+lead[1]+']',C='@Check\\[[^\\]]*\\]';
 // "DC 23 Will", and then the family's own text about "a Will save".
 const alone=new RegExp('^('+C+')(?: save)?(?:\\.\\s*|$)').exec(lines[0]??'');
 if(alone){
  lines[0]=lines[0].slice(alone[0].length);
  if(!lines[0])lines.shift();
  const save=/^@Check\[(?:type:)?(\w+)/.exec(alone[1])![1];
  let used=0;
  for(const [i,l] of lines.entries())lines[i]=l.replace(new RegExp('\\b(a|the) '+save+' save\\b','i'),()=>{used++;return 'a '+alone[1]+' save';});
  if(used!==1)return {reason:'unread-check'};
 }
 let on:AuraMoment[]=[],subject='',unread=false;
 const meet=(when:string,who:string)=>{
  const found=moments(when);
  if(on.length||!found.length)unread=true;
  on=found;
  subject=/^(?:enem|opponent|foe)/.test(who)?'enemy':who.replace(/s$/,'').replace(/^non-?(?=[a-z])/,'non-').replace(/^non-[a-z]+$/,'$& creature');
  return 'Each '+subject+' in a '+T;
 };
 // "Damage, basic save" and nothing else: the glossary's rule for such auras.
 const bare=lines.length===1&&new RegExp('^(@Damage\\[(?:[^\\[\\]]|\\[[^\\]]*\\])*\\])(?: damage)?,? \\(?('+C+')(?: save)?\\)?\\.?$').exec(lines[0]);
 const tail:string[]=[];
 let once=false,family:string|undefined,recovered:string|undefined;
 if(bare){lines[0]=meet('enters or starts','creature')+' takes '+bare[1]+' damage ('+bare[2]+' save).';once=true;}
 for(const [i,raw] of lines.entries()){
  let l=raw;
  for(const s of omitted)if(l.includes(s)){l=l.replace(s,'').trim();unplayed.push(s);}
  // Turning the aura off is the creature's own option.
  l=l.replace(/(?:^|(?<=\. ))The [\w '’-]+? can (?:activate or deactivate|deactivate or activate|Dismiss) (?:the|this) aura(?: (?:by using|with) a single (?:free )?action(?:,? (?:which has|with) the concentrate trait)?)?\./,said=>{unplayed.push(said.trim());return '';});
  if(!on.length&&!bare){
   const it='(?:it|they|the creature)';
   for(const [form,build] of [
    // "When a creature ends its turn in the aura, it feels ... The creature must ..."
    ['When (?:a|an|any) '+WHO+' ('+WHEN+'), '+it+' (?!must|takes|attempts)([^.@]+)\\. (?:The creature|It) (?=must)',(who:string,when:string)=>meet(when,who)+' '],
    ['When (?:a|an|any) '+WHO+' ('+WHEN+'), '+it+' (?=must|takes)',(who:string,when:string)=>meet(when,who)+' '],
    ['(?:At the start of (?:its|their) turn), (?:a|an|any) '+WHO+' in [\\w \'’-]+?(?:aura|area)(?:[\'’]s area)? (?=must|takes)',(who:string)=>meet('starts its turn',who)+' '],
    ['(?:A|An|Any|Each) '+WHO+' (?:(?:that|who) )?('+WHEN+'),? (?=must|takes)',(who:string,when:string)=>meet(when,who)+' '],
    ['Creatures that ('+WHEN+') (?=must|take)',(when:string)=>meet(when,'creature')+' '],
    ['[^.@]+,? (?:and )?forcing any '+WHO+' ('+WHEN+') to (?=attempt)',(who:string,when:string)=>meet(when,who)+' must '],
   ] as [string,(...m:string[])=>string][]){
    const m=new RegExp('(?:^|(?<=\\. ))'+form,'i').exec(l);
    if(!m)continue;
    l=l.slice(0,m.index)+build(...m.slice(1))+l.slice(m.index+m[0].length);
    break;
   }
  }
  const says='(?:it(?:[\'’]s| is| becomes?| also becomes| falls)?|the creature(?: is| becomes?)?)';
  l=l
   .replace(/\bmust attempt (@Check)/,'must attempt a $1')
   // Results after an attempted save, in the words of a creature that fails.
   .replace(new RegExp('(?<=save)\\. (?:If (?:it|the creature) fails|On a failure|On a failed save), '+says+' (.+?),? (?:and|or) (?:if it critically fails|on a critical failure),? '+says+' ((?:'+LINK+'|[^.()])+)\\.'),(_,a,b)=>'. A creature that fails its save is '+a+' ('+b+' on a critical failure).')
   .replace(/\. (?:If (?:it|the creature) fails|On a failure|On a failed save), (?:it|the creature)(?:['’]s| is| becomes?| also becomes) (also )?/,(_,also)=>'. A creature that fails its save is '+(also??''))
   .replace(/ save, becoming (.+?) on a failure\./,' save. A creature that fails its save is $1.')
   .replace(/must succeed at a (@Check\[[^\]]*\]) save or suffer an effect described in the nymph queen['’]s entry\./,'must attempt a $1 save.')
   .replace(/^On a failed save, the target is (.+?) in awe (?=for )/,'A creature that fails its save is $1 ').replace(' become transfixed in awe, causing them to be ',' become ')
   .replace(/ \(plus ((?:@UUID\[[^\]]*\](?:\{[^}]*\})?)) as long as it['’]s sickened on a critical failure\)/,(all,more,at,whole)=>{const first=new RegExp('('+LINK+')$').exec(whole.slice(0,at))?.[1];return first?' ('+first+' and '+more+" for as long as it's sickened on a critical failure)":all;})
   // One smell, whoever gives it off: having shaken it off counts like a success.
   .replace(/\bA creature that succeeds(?: at its save)? or recovers from being sickened is temporarily immune to all ([a-z]+) auras for /,(_,kind)=>{family=kind;recovered='Sickened';return 'A creature that succeeds is temporarily immune for ';})
   .replace(new RegExp(' save or be (?=(?:'+LINK+'))'),' save or become ')
   .replace(/ \(\[\[\/gmr (\d*)d(\d+) #rounds\]\]\{[^}]*\} on a critical failure\)/,(all,n,sides)=>n&&n!=='1'?all:' (1d'+sides+' rounds on a critical failure)')
   .replace(/ \(or \[\[\/gmr 1d(\d+) #rounds\]\]\{[^}]*\} on a critical failure\)/,' (1d$1 rounds on a critical failure)')
   // Who is then immune, and for how long.
   .replace(/\b1 day(?=\.)/g,'24 hours')
   .replace(new RegExp(',? and is then (temporarily immune for '+SPAN+')\\.'),'. A creature is $1.')
   .replace(/\b(?:Regardless of the (?:result|outcome)[^,.]*, )?(?:the|a) creature (?:is |then becomes |becomes )(?:then )?(?=temporarily immune)/i,'A creature is ')
   .replace(/\bIt(?:['’]s| is) then (?=temporarily immune)/,'A creature is ')
   .replace(/\b(?:If the creature succeeds, it['’]s|On a success(?:ful save)?, (?:it|the creature|a creature) is|A creature (?:that|who) (?:successfully saves|succeeds(?: at its save)?) is) (?=temporarily immune)/i,'A creature that succeeds is ')
   .replace(/(?<=temporarily immune) to (?:the|this) (?:aura|effect)\b/,'')
   .replace(/ \(but not Focus Gaze\)/,'')
   .replace(/ must succeed at a (@Check\[[^\]]*\]) save or take (@Damage\[(?:[^\[\]]|\[[^\]]*\])*\] damage) and (?:be|become) (.+?) \(double damage and (.+?) on a critical failure\)\./,(_,check,damage,plain,worse)=>{
    tail.push('Critical Success The creature is unaffected.','Success The creature is unaffected.','Failure The creature takes full damage and is '+plain+'.','Critical Failure The creature takes double damage and is '+worse+'.');return ' takes '+damage+' ('+check+' save).';})
   .replace(/\bunaffected by the presence\./,'unaffected.')
   .replace(/\bThe creature is unaffected,? and is then (?=temporarily immune)/,'The creature is unaffected and is ');
  lines[i]=l.trim();
 }
 lines.push(...tail);
 if(unread||!on.length)return {reason:'unread-timing',said:lines.join(' / ')};
 const read=readSaveActivity({type:'action',name:item.name,system:{actionType:{value:'action'},actions:{value:1},traits:{value:traits},rules:[],description:{value:lines.filter(Boolean).map(l=>'<p>'+l+'</p>').join('')}}},root as any,flavor as string[]) as {mechanics?:any;reason?:string;said?:string};
 if(!read.mechanics)return {reason:read.reason!,said:(read.said??'')+' <= '+lines.join(' / ')};
 const {actions:_a,frequency,traits:_t,magical:_m,target,...mechanics}=read.mechanics;
 if(frequency!=='unlimited'||target.kind!=='area'||target.shape!=='emanation'||target.sizeFt!==drawn.radius||mechanics.leaves||mechanics.sharesSpace)return {reason:'unread-aura'};
 // Met at the end of a creature's turn, "for 1 round" must last through its next
 // one. Counted on the aura's owner it would be over before that turn begins.
 if(on.length===1&&on[0]==='end')for(const o of Object.values(mechanics.outcomes) as any[])o.conditions=o.conditions.map((c:any)=>(c.durationRounds||c.durationDie)&&c.expiresOn==='caster'?{...c,expiresOn:'target',expiresAt:'end'}:c);
 // The live outcome keeps a value that lasts with another condition as a floor.
 for(const o of Object.values(mechanics.outcomes) as any[])o.conditions=o.conditions.map((c:any)=>c.name==='Slowed'&&c.expiresWhileCondition?{...c,conditionFloor:true}:c);
 // "Only once per round", for an aura that does nothing but deal damage.
 if(once)mechanics.immunity={seconds:6,scope:'same-caster',degrees:['criticalSuccess','success','failure','criticalFailure']};
 // Met only on entry, so nothing may ask for the save again.
 if(on.length===1&&on[0]==='enter'&&mechanics.immunity?.degrees.length!==4)return {reason:'unread-timing'};
 return {on,radiusFt:drawn.radius,...(family?{family}:{}),...(recovered?{recovered}:{}),mechanics,unplayed};
}
