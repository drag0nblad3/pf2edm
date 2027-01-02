import {executeEndTurn,endTurnRequest,resumeEndTurn,type NativeTurnGeometry} from '../src/lib/rules/integration/nativeTurnBoundary';
import {executeBasicAction,moveRequest,strikeRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {shieldBlockHardness} from '../src/lib/playerEquipmentRules';
import {reconcileCreatedShield} from '../src/lib/rules/effects/createdArmor';
import {projectTemporaryPropertyRunes} from '../src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade';
import {propertyRuneExtraDamage} from '../src/lib/rules/integration/propertyRuneRiders';
// Headless execution of spells that are one save against a creature or an area
// (slice 4.2). A real caster casts the published spell at every rank through the
// native transaction. What each degree of success must do is worked out here
// from the pinned text and numbers, never from the entry or its reader. One die
// value is fixed per trial, so every roll is known beforehand.
import {searchCreatures} from '../src/lib/bestiary';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {noteDealtDamage} from '../src/lib/rules/combat/dealtDamage';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell,resumeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {psychicPsiNames,resolvePsiAcquisition} from '../src/lib/rules/spellcasting/psychicAcquisition';
import {resolveCastVariant} from '../src/lib/rules/integration/spellCastVariants';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {Combatant,CombatEncounterData,SpellcasterProfile,SpellEntry} from '../src/types/pf2e';
import minds from '../src/data/compendium/psychic-mind-schedules.json';
import type {SourceDoc} from './compile-entries';
import {compiledSustainChoices,planLiveCompiledSustain,planSustainCondition,sustainConditionChoices} from '../src/lib/rules/integration/combatSustain';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';
import {checkCourse,publishedSpellAffliction} from './fuzz-poison-entries';

type Packet=readonly [amount:string,type:string];
interface Degree{readonly half:number;readonly conditions:Readonly<Record<string,string>>;readonly persistent:readonly string[];readonly pushed:number;/** Feet toward the caster, as far as the square beside them. */readonly pulled:number;/** Feet toward the center of the area. */readonly drawn:number;/** "land-speed status -10 until 10". */readonly penalties:readonly string[];/** The conditions an Escape ends. */readonly held?:readonly string[];/** The conditions an Interact ends. */readonly cleared?:readonly string[]}
export interface PublishedRank{/** Damage dealt whatever the save. */readonly always?:Packet;readonly damage:readonly Packet[];/** What only creatures of one kind take beside it. */readonly more?:{readonly who:string;readonly packet:Packet};/** The type that counts as silver. */readonly silver?:string;/** The most rounds a caster can sustain it. */readonly sustained?:number;readonly degrees:readonly Degree[];readonly targets:number}
const names=['Drained','Doomed','Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied','Dazzled','Blinded','Deafened','Fatigued','Fleeing','Prone','Off-Guard','Immobilized','Confused','Paralyzed','Grabbed','Restrained','Encumbered','Fascinated'];
/** A value of one of these goes down by itself, so a time said after the next condition is not its own. */
const wane=new Set(['Drained','Doomed','Frightened','Sickened','Stunned','Prone']);
const labels=['Critical Failure','Failure','Success','Critical Success'],counts=['one','two','three','four','five','six','seven','eight','nine','ten'];
const words=(html:string)=>html.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/until the beginning of/g,'until the start of').replace(/\s+/g,' ').trim();
/** Name to "value/rounds" or "value/while Other". */
function conditionsIn(text:string):Record<string,string>{
 const found=names.flatMap(name=>{const m=new RegExp('\\b'+name+'\\b(?: (\\d))?','i').exec(text.replace(/(?:as long as|while|until) it['’]s (?:no longer )?\w+/g,s=>s.replace(/\w/g,'_')));return m?[{name,value:m[1]??'',at:m.index,end:m.index+m[0].length}]:[];}).sort((a,b)=>a.at-b.at);
 return Object.fromEntries(found.map(({name,value,end},i)=>{
  const time=/^(.*?)(?:for (\d+) (round|minute)|(until the (?:start|end) of (?:your|its) next turn)|(?:as long as|until) it['’]s (?:no longer )?(\w+))/.exec(text.slice(end)),next=found[i+1],own=time&&(!wane.has(name)||!value&&name!=='Prone'||!time[1].trim())&&(!next||time[1].length<next.at-end||!/\d/.test(text.slice(end,next.at)));
  const beside=new RegExp('while it[\'’]s (\\w+), it[\'’]s also '+name,'i').exec(text)?.[1]??(own?time[5]:undefined);
  return [name,value+'/'+(beside?'while '+beside[0].toUpperCase()+beside.slice(1):own?time[4]?time[4].includes(' its ')?time[4].includes('end')?'its end':'its start':time[4].includes('end')?2:1:Number(time[2])*(time[3]==='minute'?10:1):'')];
 }));
}
/** What a sustained spell does to a creature, from one result's words: without a length of its own it is held until the caster lets go. */
function sustainedIn(own:string):Record<string,string>{
 const whole=own.replace(/for the duration of the spell/,'').replace(/The spell can['’]t be sustained\.?/,'').replace(/(is encumbered) and (has weakness .*?) (until the end of your next turn)/i,'$1 $3 and $2 $3').replace(/also knocks the target/,'is');
 const helpless=/can['’]t use actions or reactions for 1 round/.test(whole),still=/can['’]t use reactions/.test(whole);
 return Object.fromEntries(Object.entries({...conditionsIn(whole.replace(/can['’]t use (?:actions or )?reactions(?: for 1 round)?/g,'')),...(still?{'No Reactions':'/'}:{}),...(helpless?{Stunned:'/1'}:{})}).map(([name,v])=>[name,v.endsWith('/')&&!wane.has(name)?v+'sustained':v]));
}
/** The statistics a penalty names. Longer names come first. */
const penalized:Readonly<Record<string,readonly string[]>>={speeds:['all-speeds'],'its speeds':['all-speeds'],'all its speeds':['all-speeds'],'its speed':['land-speed'],attacks:['attack'],'attack rolls':['attack'],/* AC, attack rolls, every save and skill, and Perception. */'its checks and dcs':['ac','attack','fortitude','reflex','will','acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery','perception']};
/** The document without what the review leaves out of play, where that would read as a result of its own. */
const heard=(doc:SourceDoc):SourceDoc=>{
 const html=String(doc.system.description.value),said=html.replace(/ as long as it has this penalty/,' for 1 minute').replace(/ While their body is stunned in this way[\s\S]*?the target wakes\./,'');
 return said===html?doc:{...doc,system:{...doc.system,description:{...doc.system.description,value:said}}} as SourceDoc;
};
/** Every penalty and weakness in a degree's words, each with its end. `rise` is what the rank adds to a weakness. */
function penaltiesIn(text:string,length:string,rise:number,level=NaN):string[]{
 const end=(rest:string)=>{
  const m=/^(?:for (\d+) (round|minute)|until the (start|end) of (your|its) next turn|while it['’]s|for as long as it['’]s)/.exec(rest);
  if(!m||/^(?:while|for as)/.test(m[0]))return /until the start of your next turn/.test(text)?'1':length;
  return m[1]?String(Number(m[1])*(m[2]==='minute'?10:1)):m[4]==='your'?m[3]==='start'?'1':'the end of the next turn':'its own turn';
 };
 const mods=[...text.matchAll(/[–-](\d+)(?:-foot)? (status|circumstance) penalty to ([a-z ]+?)(?: (?=for |until |while )|(?=[,.]))/gi)].map(m=>{
  const to=penalized[m[3].toLowerCase()];if(!to)throw Error('No oracle for a penalty to '+m[3]);
  const until=end(text.slice(m.index+m[0].length));
  return {key:to.join()+' '+m[2]+' -'+m[1]+' until '+until,to,until};
 });
 const lock=/During this time, it can['’]t benefit from bonuses to its Speeds or take other penalties to its Speeds\./.test(text)?mods.filter(m=>m.to.length===1&&m.to[0]==='all-speeds').map(m=>'speed-modifiers-locked untyped 1 until '+m.until):[];
 return [...mods.map(m=>m.key),...lock,...[...text.matchAll(/weakness (?:(\d+) to (\w+)|to (\w+) (\d+)) ?/g)].map(m=>'weakness '+(m[2]??m[3])+' '+(Number(m[1]??m[4])+rise)+' until '+end(text.slice(m.index+m[0].length))),
  ...[...text.matchAll(/weakness to (\w+) damage equal to (half )?your level /g)].map(m=>'weakness '+m[1]+' '+(m[2]&&!/the weakness is equal to your level/.test(text)?Math.floor(level/2):level)+' until '+end(text.slice(m.index+m[0].length)))].sort();
}
const scale=(formula:string,by:string|undefined,times:number)=>{
 const terms=(s:string)=>s.replace(/\s/g,'').split('+').map(t=>t.includes('d')?t.split('d').map(Number):[Number(t),0]),sum=new Map<number,number>();
 for(const [n,die] of terms(formula))sum.set(die,(sum.get(die)??0)+n);
 if(by&&times)for(const [n,die] of terms(by))sum.set(die,(sum.get(die)??0)+n*times);
 return [...sum].filter(([,n])=>n).map(([die,n])=>die?n+'d'+die:String(n)).join('+');
};
/** What the pinned spell does at a rank. */
/** "Creatures in the area don't attempt a saving throw and instead automatically take 20 force damage." */
const automatic=(doc:SourceDoc)=>/don['’]t attempt a saving throw and instead automatically take/.test(words(doc.system.description.value));
export function published(doc:SourceDoc,rank:number,level?:number):PublishedRank{
 const {system}=doc,html=String(system.description.value),base=Number(system.level.value),height=system.heightening,times=height?.type==='interval'?Math.floor((rank-base)/height.interval):0;
 const inline=(raw:string)=>[...raw.matchAll(/@Damage\[(\(.*?\)|\d+)(d\d+)?\[([a-z, ]+)\]\]/g)].map(([,amount,die,types])=>{const n=resolveFoundryFormula(amount,{'item:rank':rank,'item:level':rank});return {fixed:!amount.includes('@'),formula:(n.ok?n.value:NaN)+(die??''),types:types.split(',').map(t=>t.trim())};});
 const structured=Object.entries(system.damage??{} as Record<string,{formula:string;type:string;category:string|null}>).map(([id,p])=>({formula:scale((p as {formula:string}).formula,height?.damage?.[id],times),types:[(p as {type:string}).type,...((p as {category:string|null}).category?['persistent']:[])]}));
 const main=html.split(/<strong>(?:Critical |Success|Failure|Heightened)/)[0],lingers=(p:{types:string[]})=>p.types.includes('persistent')||p.types.includes('bleed'),kind=(p:{types:string[]})=>p.types.find(t=>t!=='persistent')!;
 const every=[...structured,...inline(main)],added=/(?:creatures with the (\w+) trait take|, plus) an additional (?:(@Damage\[.*?\]\])|(\d+d\d+) (\w+))(?: damage)?(?: to (\w+) creatures)?|The \w+ deals an additional (@Damage\[.*?\]\]) damage to creatures with the (\w+) trait in the area/.exec(main),own=added&&(added[2]||added[6]?inline(added[2]??added[6])[0]:every.find(p=>kind(p)===added[4])),all=own?every.filter(p=>p.formula!==own.formula||kind(p)!==kind(own)):every,silver=/['’]s (\w+) damage is silver damage/.exec(words(html))?.[1];
 if(added?.[3]&&!Object.values(doc.system.damage).some(p=>(p as {formula:string;type:string}).type===added[4]&&(p as {formula:string}).formula===added[3]))throw Error('Its text and its data give different extra damage');
 const sting=/You deal (\d+d\d+) (\w+) damage to the touched creature and afflict it/.exec(words(main)),always=sting?[all.find(p=>kind(p)===sting[2]&&sting[1].endsWith(p.formula.slice(1)))?.formula??'none',sting[2]] as const:undefined,damage=(always?inline(/<strong>Success<\/strong>(.*)/.exec(html)![1]):all.filter(p=>!lingers(p))).map(p=>[p.formula,kind(p)] as const),lasting=all.filter(lingers);
 const left=(half:number)=>half?lasting.map(p=>/d/.test(p.formula)?p.formula+' '+kind(p)+(half===2?'':' x'+half/2):Math.max(1,Math.floor(Number(p.formula)*half/2))+' '+kind(p)):[];
 const section=(label:string)=>new RegExp('<strong>'+label+'</strong>([\\s\\S]*?)(?=<strong>|<hr|$)').exec(html)?.[1];
 const graded=section('Failure')!==undefined,prose=words(main);
 const plainly=words(html),step=/Heightened \(\+(\d+)\)[^(]*?weakness[^.(]*? increases by (\d+)/.exec(plainly),longest=system.duration?.sustained&&!system.area?({'':100,'1 minute':10,'10 minutes':100} as Record<string,number>)[String(system.duration.value??'')]:undefined,rise=step?Number(step[2])*Math.floor((rank-base)/Number(step[1])):0,span=/^(\d+) (round|minute)/.exec(String(system.duration?.value??'')),length=longest?'sustained':span?String(Number(span[1])*(span[2]==='minute'?10:1)):'no stated end';
 const grows=/Heightened \(\+(\d+)\)[^(]*?persistent \w+ damage[^.(]* increases by (\d+d\d+)/.exec(plainly);
 const degrees=labels.map((label,i):Degree=>{
  const basic=automatic(doc)?2:[4,2,1,0][i];
  if(!graded){
   // "... are pushed 10 feet (or 20 feet on a critical failure)": the words in brackets are the critical failure's.
   const said=prose.split(/(?<=\.) /).filter(s=>i===0&&/^On a (?:critical )?failure/.test(s)||i===1&&/^On a failure/.test(s)||i===0&&/\b(?:critically )?fails? (?:its|their) saves?\b/.test(s)||i===1&&/(?<!critically )\bfails? (?:its|their) saves?\b/.test(s)||i<=1&&/\bthat fail\b/.test(s)||i===0&&/\band (?:are|become) [^.]+\bon a critical failure\./i.test(s)).map(s=>{const worse=/ \((?:or )?(.+?) on a critical failure\)/.exec(s);return !worse?s:i?s.replace(worse[0],''):s.replace(/((?:pushed|knocked back) )\d+ feet/,'$1'+worse[1]).replace(worse[0],'').replace(/\b(\w+) \d\b/,(all,name)=>worse[1].startsWith(name)?worse[1]:all);}).join(' ');
   return {half:basic,conditions:conditionsIn(said),persistent:left(basic),pushed:Number(/(?:pushed|knocked back) (\d+) feet/.exec(said)?.[1]??0),pulled:0,drawn:0,penalties:penaltiesIn(said,length,rise)};
  }
  const raw=section(label)??'',own=words(raw),whole=(said:string):string=>{const like=/^As failure, but the (?:target|creature) is permanently /i.test(said)?undefined:/^As (?:a )?(success|failure)\b/i.exec(said)?.[1]??(longest&&/It then takes the effects of a (failure)/.exec(said)?.[1]);return (like?whole(words(section(like[0].toUpperCase()+like.slice(1))??''))+' ':'')+said;},said=whole(own).replace(/@Damage\S+/g,''),half=/half (?:the initial |the persistent \w+ )?damage/.test(said)?1:/double (?:initial |the persistent \w+ )?damage/.test(said)?4:/full (?:persistent \w+ )?damage/.test(said)||damage.some(([formula,type])=>raw.replace(/@Damage\[(\w+)\[(\w+)\]\]/,'$1 $2').includes('takes '+formula+' '+type+' damage.'))?2:0;
  // Told to last as long as the spell, or only how they end early, or inheriting the spell's own duration (excluding intrinsic-recovery conditions).
  const whileCast=length!=='no stated end'&&(/for the spell['’]s duration|until (?:it|they) Interact|Escape DC equal to your spell DC/.test(said)||/^The (?:target|creature) (?:is|becomes) (?!Stunned|Frightened|Sickened|Drained|Doomed|Fatigued|Prone)[A-Za-z-]+(?: \d+)?\.$/.test(said.trim())),told=conditionsIn(said);
  return {half,conditions:{...(longest?sustainedIn(said):whileCast?Object.fromEntries(Object.entries(told).map(([n,v])=>[n,v.endsWith('/')?v+length:v])):told),...(/can['’]t cast divine spells for 1 round/.test(said)?{'No Divine Spells':'/1'}:{}),...(/attack roll or skill check, it must roll twice and use the worse result/.test(said)?{'Ill Omen':(/Every time/.test(said)?2:1)+'/'+length}:{})},persistent:[...(/no persistent/.test(said)?[]:left(half)),...(always?[]:inline(raw)).map(p=>scale(p.formula,p.fixed?grows?.[2]:undefined,grows?Math.floor((rank-base)/Number(grows[1])):0)+' '+kind(p))],pushed:Number(/pushed (\d+) feet/.exec(said)?.[1]??0),pulled:Number(/pulled (\d+) feet toward you/.exec(said)?.[1]??(/pulled to the nearest empty space adjacent to you/.test(said)?Infinity:0)),drawn:Number(/(?:moves|drawn) (\d+) feet toward the center/.exec(said)?.[1]??(/drawn to the center/.test(said)?system.area.value:0)),penalties:penaltiesIn(said,length,rise,level).map(p=>/the weakness is doubled/.test(said)?p.replace(/^(weakness \w+ )(\d+)/,(_,to,n)=>to+2*Number(n)):p),...(/until (?:it|they) (?:Interacts?|uses? an Interact action)\b/.test(said)?{cleared:['Immobilized','Dazzled'].filter(n=>new RegExp('\\b'+n+'\\b','i').test(said))}:{}),...(/ or until (?:it|they) (?:Escapes?\b|\[\[\/act escape)|with an Escape DC equal to your spell DC/i.test(said)?{held:['Immobilized','Grabbed','Restrained'].filter(n=>new RegExp('\\b'+n+'\\b','i').test(said))}:{})};
 });
 const baseTarget=/^(?:(\d+)|up to (\d+)) (?:living )?(?:creatures?|enem(?:y|ies))/.exec(String(system.target?.value??'').trim());
 let targets=Number(baseTarget?.[1]??baseTarget?.[2]??1);
 for(const [,at,n] of words(html).matchAll(/Heightened \((\d+)\w\w\) You can target up to (\w+) creatures/g))if(rank>=Number(at))targets=Number(n)||counts.indexOf(n)+1;
 for(const [,every,n] of words(html).matchAll(/Heightened \(\+(\d+)\) You can target (\w+) additional creatures?/g))targets+=Math.floor((rank-base)/Number(every))*(Number(n)||counts.indexOf(n)+1);
 return {damage,...(own?{more:{who:added![1]??added![5]??added![7],packet:[own.formula,kind(own)] as const}}:{}),...(silver?{silver}:{}),...(longest?{sustained:longest}:{}),degrees,targets,...(always?{always}:{})};
}
/** "A target wearing metal armor or made of metal takes a –1 ... to its save, and if damaged by the spell is Clumsy 1 for 1 round." */
function metalSaid(doc:SourceDoc){
 const said=/wearing metal armor or made of metal takes a [–-](\d) circumstance \w+ to its save, and if damaged by the spell is ([^.]*)\./.exec(words(doc.system.description.value));
 return said?{worse:Number(said[1]),conditions:conditionsIn(said[2])}:undefined;
}
export const degreeOf=(natural:number,total:number,dc:number)=>Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total<=dc-10?0:1)+(natural===20?1:natural===1?-1:0)));
/** What the engine holds on a creature, in the words of `penalties`. */
export function penaltiesOf(now:Combatant,casterId:string):string[]{
 const until=(groupId:string)=>{const d=now.compiledEffects!.groups.find(g=>g.id===groupId)!.duration;return d.kind==='sustained-turn'?d.ownerId===casterId?'sustained':'unknown':d.kind!=='turns'?d.kind:d.actorId===casterId?d.boundary==='start'?String(d.remaining):d.remaining<=2?'the end of the next turn':'later':d.actorId===now.id&&d.boundary==='start'&&d.remaining===1?'its own turn':'unknown';};
 return [...(now.compiledEffects?.modifiers??[]).map(m=>{const x=m.member as {selectors:readonly string[];type:string;value:number};return x.selectors.join()+' '+x.type+' '+x.value+' until '+until(m.groupId);}),...(now.compiledEffects?.damageDefenses??[]).map(m=>m.member.defense+' '+m.member.damageType+' '+m.member.value+' until '+until(m.groupId))].sort();
}
/** The pinned spell as it reads for each count of actions: the numbers its data
 * gives for the count, the text all counts share, and the count's own paragraph. */
export function countedDocs(doc:SourceDoc):SourceDoc[]{
 const {system}=doc,span=/^(\d) to (\d)/.exec(String(system.time.value)),changes=Object.values(system.overlays??{}) as {system:Record<string,any>}[];
 const twoOrThree=!span&&String(system.time.value)==='2'&&changes.some(c=>String(c.system?.time?.value)==='3');
 if(!span&&!twoOrThree)return [doc];
 const first=twoOrThree?2:Number(span![1]),last=twoOrThree?3:/rounds/.test(system.time.value)?3:Number(span![2]);
 return Array.from({length:last-first+1},(_,i)=>{
  const n=first+i,own=changes.find(c=>new RegExp('^'+n+'$|^'+n+' to|to '+n+'$').test(String(c.system.time?.value)))?.system??{},area=own.area||system.area?{type:own.area?.areaType??own.area?.type??system.area.type,value:Number(own.area?.value??system.area.value)}:null;
  const damage=Object.fromEntries([...new Set([...Object.keys(system.damage??{}),...Object.keys(own.damage??{})])].map(id=>[id,{...system.damage?.[id],...own.damage?.[id]}])),rise=own.heightening?.damage??system.heightening?.damage;
  const text=String(system.description.value).split(/(?<=<\/p>)/).filter(p=>!/<strong>Two Rounds|If you use \d actions to cast/.test(p)&&(!/action-glyph/.test(p)||p.includes('action-glyph">'+n+'<'))).join('')
   // The number is checked once, against the data, and everything else is what the count does.
   +(/If you use \d actions to cast/.test(system.description.value)?system.description.value.split(/(?<=<\/p>)/)[0].replace(/If you use \d actions to cast.*?\. /g,'')+system.description.value.replace(/^.*?<\/p>/,''):'');
  // The first count has the spell's own dice. A later overlay that leaves its dice out is settled by the count's own printed words.
  const dice=/This spell deals (\d+d\d+) ([a-z]+) damage/.exec(text);
  for(const [id,part] of Object.entries(damage) as [string,Record<string,unknown>][])if(n>first&&dice&&own.damage?.[id]&&own.damage[id].formula===undefined&&part.type===dice[2])damage[id]={...part,formula:dice[1]};
  const single=!area&&/damage to a single (enemy|creature),/.exec(text)?.[1];
  return {...doc,system:{...system,time:{value:String(n)},area,damage,heightening:own.heightening||system.heightening?{...system.heightening,...own.heightening,damage:rise}:undefined,range:{value:own.range?.value??(area&&!['burst','square'].includes(area.type)?'':system.range.value)},target:{value:single?'1 '+single:own.target?.value??system.target.value},traits:{...system.traits,value:own.traits?.value??system.traits.value},description:{value:text.replace(/@Damage\[[^\]]*\]\]/g,'')}}};
 });
}
/** What is so of the caster or the target when a spell deals its larger dice; nobody chooses it. */
export interface Fact{readonly of:'caster'|'target';readonly met:boolean}
/** The pinned spell as it reads for each thing its caster can choose, or for each case the game tells apart, undefined for a spell without either. */
export function chosenDocs(doc:SourceDoc):{key:string;doc:SourceDoc;fact?:Fact}[]|undefined{
 const html=String(doc.system.description.value),types=/Choose one type of damage from the following list: ([^.]+)\./.exec(html)?.[1].match(/[a-z]+/g)?.filter(t=>t!=='or');
 const with_=(key:string,value:string,more:object={})=>({key,doc:{...doc,system:{...doc.system,...more,description:{value}}} as SourceDoc});
 if(types)return types.map(t=>with_(t,html.replace(/Choose one type of damage[^.]+\./,'').replaceAll('the chosen damage type',t)));
 const instead=/a creature takes ([a-z]+) damage instead of ([a-z]+) damage from [^.<>@\d]+ if that would be more detrimental to the creature \(as determined by the GM\)\./.exec(html);
 if(instead){
  const [,to,from]=instead,stripped=html.replace(instead[0],''),swapped=stripped.replaceAll(' '+from+' damage',' '+to+' damage').replaceAll(','+from+']',','+to+']').replaceAll('['+from+']','['+to+']');
  const swappedDmg=Object.fromEntries(Object.entries(doc.system.damage??{}).map(([id,p])=>[id,{...(p as object),type:to}]));
  return [with_(from,stripped),with_(to,swapped,{damage:swappedDmg})];
 }
 const plagues=/When you Cast the Spell, decide whether the disease inflicts the (\w+), (\w+), or (\w+) condition\./.exec(html);
 if(plagues)return plagues.slice(1).map(name=>with_(name,html.replace(plagues[0],'').replace(/@UUID\[[^\]]*\]\{(\w+ \d)\}/g,'$1').replace(/afflicted with stage (\d) ([a-z ]+)\./g,'afflicted with $2 at stage $1.').replace(/clumsy 1, enfeebled 1, or stupefied 1( and the target can['’]t recover from the condition until they are cured)?/gi,name+' 1').replace(/<strong>Heightened[\s\S]*/,'')));
 const other=Object.values(doc.system.overlays??{}).map(o=>(o as {system:Record<string,any>}).system).filter(o=>o.damage);
 const beasts=/ The damage is either (.*?) based on the animal that was conjured[^.]*\./.exec(html);
 if(beasts)return beasts[1].match(/[a-z]+ing/g)!.map(t=>with_(t,html.replace(beasts[0],''),other.find(o=>(Object.values(o.damage)[0] as {type:string}).type===t)!));
 const cast=(of:Fact['of'],key:string,ordinary:string,met:string)=>{
  const [id]=Object.keys(doc.system.damage),bigger={damage:{[id]:{...doc.system.damage[id],...other[0].damage[id]}},heightening:{...doc.system.heightening,...other[0].heightening}};
  return [{...with_('ordinary',ordinary),fact:{of,met:false}},{...with_(key,met,bigger),fact:{of,met:true}}];
 };
 const larger=/If you already dealt damage to an enemy this turn with a Strike or spell, increase the damage dice from this spell to d12s\./.exec(html)?.[0];
 if(larger)return cast('caster','dealt-damage',html.replace(larger,''),html.replace(larger,''));
 if(/if it can cast divine spells/.test(html))return cast('target','target-casts-divine',html.replace(/; if the target can cast divine spells.*?\.(?=<)/,'.').replace(/, and can['’]t cast divine spells for 1 round/,''),html.replace('; if the target can cast divine spells,',' and'));
 const kinds=[...html.matchAll(/<li>\s*<strong>(\w+)<\/strong> (\w+) damage, and (.*?) on a critical failure\./g)];
 if(!kinds.length||!/are chosen when you Cast the Spell/.test(html))return;
 return kinds.map(([,name,type,worst])=>{
  const own=Object.values(doc.system.overlays??{}).find(o=>(o as {name:string}).name.includes('('+name+')')) as {system:Record<string,any>};
  if((Object.values(own.system.damage)[0] as {type:string}).type!==type.toLowerCase())throw Error('Two damage types for '+name);
  return with_(name.toLowerCase(),'<p>They grow.</p><p><strong>Critical Success</strong> Nothing.</p><p><strong>Success</strong> Takes half damage.</p><p><strong>Failure</strong> Takes full damage.</p><p><strong>Critical Failure</strong> Takes double damage, and '+worst+'.</p>',own.system);
 });
}
/** Where creatures on the row through the center of an area end when each is drawn there: nearest first, no two in one square. */
export function drawnAlong(xs:ReadonlyMap<string,number>,aim:number,feetFor:(id:string)=>number):Map<string,number>{
 const at=new Map(xs),off=(x:number)=>Math.abs(x+.5-aim);
 for(const [id] of [...at].sort(([,a],[,b])=>off(a)-off(b)))for(let left=feetFor(id)/5;left>0;left--){
  const x=at.get(id)!,to=x+(x>=aim?-1:1);
  if(off(to)>=off(x)||[...at.values()].includes(to))break;
  at.set(id,to);
 }
 return at;
}
/** How tall a cylinder stands, by its own words. */
export const tallOf=(doc:SourceDoc):number|undefined=>doc.system.area?.type==='cylinder'?Number(/(\d+)-foot[- ]tall cylinder/.exec(doc.system.range.value+' '+words(doc.system.description.value))![1]):undefined;
/** How long a condition lasts, told as the text tells it. On another creature's own
 * turn it says which edge; for the caster both ways of saying it are the same turn. */
export const spanOf=(c:Combatant,x:Combatant['conditions'][number],casterId:string):string|number|undefined=>c.id!==casterId&&x.durationRounds===1&&(x.expiresOnId??c.id)===c.id?x.expiresAt==='start'?'its start':'its end':x.durationRounds;
export const spanForCaster=(span:string):string=>span.replace('its start','1').replace('its end','1');
const show=(v:unknown)=>JSON.stringify(v),health=5000;
/** One Sustain a turn holds everything the cast left on everyone, up to its longest time; a turn without one ends it. */
function checkSustained(cast:readonly Combatant[],ownerId:string,ids:readonly string[],longest:number,table:Degree):void{
 const lasting=[...Object.entries(table.conditions).filter(([,v])=>v.endsWith('/sustained')).map(([name])=>name),...table.penalties.filter(p=>p.endsWith(' until sustained'))].sort();
 const left=(state:readonly Combatant[])=>ids.map(id=>{const c=state.find(p=>p.id===id)!;return [...c.conditions.filter(k=>k.sustainClock).map(k=>k.name),...penaltiesOf(c,ownerId).filter(p=>p.endsWith(' until sustained'))].sort();});
 const round=(state:readonly Combatant[],edge:'start'|'end')=>tickConditionDurations([...state],[ownerId],edge).combatants.map(c=>c.id===ownerId&&edge==='start'?{...c,actionsRemaining:3}:c);
 const offers=(state:readonly Combatant[])=>[sustainConditionChoices(state,ownerId),compiledSustainChoices(state,ownerId)] as const;
 let on=[...cast],idle=[...cast];
 if(offers(on).flat().length)throw Error('it can be sustained on the turn it is cast');
 for(let turn=1;turn<=longest+1;turn++){
  on=round(round(on,'end'),'start');
  const held=show(left(on)),want=show(ids.map(()=>turn<longest?lasting:[]));
  if(held!==want)throw Error('after '+turn+' rounds it holds '+held+', published '+want);
  const [first,rest]=offers(on);
  if(first.length+rest.length!==(lasting.length&&turn<longest?1:0))throw Error('after '+turn+' rounds it takes '+(first.length+rest.length)+' Sustains');
  const next=first[0]?planSustainCondition(on,ownerId,ownerId,first[0].targetId,first[0].name,first[0].applicationId):rest[0]?planLiveCompiledSustain(on,ownerId,ownerId,rest[0]):undefined;
  if(first.length+rest.length&&next?.find(c=>c.id===ownerId)!.actionsRemaining!==2)throw Error('a Sustain is not one action');
  if(next)on=next;
 }
 idle=round(round(round(idle,'end'),'start'),'end');
 if(left(idle).flat().length)throw Error('without a Sustain it still holds '+show(left(idle)));
 if(idle.some(c=>ids.includes(c.id)&&c.conditions.some(k=>k.name!=='Prone'&&k.name!=='Frightened')))throw Error('something outlasts the spell');
}
/** Whether damage "to undead creatures", "to living creatures" or against a trait finds this one. */
export const isKind=(c:{traits?:readonly string[]},who:string)=>who==='living'?!c.traits?.some(t=>t==='undead'||t==='construct'):!!c.traits?.includes(who);
/** The stat block a spell names. */
const kindOf=(name:string)=>searchCreatures({query:name,limit:20}).find(c=>c.name.toLowerCase()===name)!.id;

/** Each choice the text gives, played for itself; the spell as it stands where there is none. */
export function checkEach(entry:CompiledEntry,doc:SourceDoc,check:(doc:SourceDoc,choice?:string,fact?:Fact)=>ReactionResult):ReactionResult{
 const choices=chosenDocs(doc);
 if(!choices)return check(doc);
 if(show(entry.actions.map(a=>(a.effects[0].data as {choice?:{key:string}}).choice?.key))!==show(choices.map(c=>c.key)))return {trials:0,accepted:0,disrupted:0,gaps:[],failures:[entry.sourceId+': it offers other choices']};
 return together(choices.map(c=>check(c.doc,c.key,c.fact)));
}
const together=(each:readonly ReactionResult[]):ReactionResult=>({trials:each.reduce((n,r)=>n+r.trials,0),accepted:each.reduce((n,r)=>n+r.accepted,0),disrupted:0,gaps:[...new Set(each.flatMap(r=>r.gaps))],failures:each.flatMap(r=>r.failures)});
/** The harness's own tests change the document, never the entry. */
export function checkSpellSaveEntry(entry:CompiledEntry,printed:SourceDoc,random:RandomSource,trials=96):ReactionResult{
 const doc=heard(printed);
 if(chosenDocs(doc))return checkEach(entry,doc,(d,choice,fact)=>checkSpellSaveCount(entry,d,random,trials,false,choice,fact));
 const docs=countedDocs(doc);
 if(entry.actions.map(a=>a.costs[0].amount).join()!==docs.map(d=>d.system.time.value).join())return {trials:0,accepted:0,disrupted:0,gaps:[],failures:[entry.sourceId+': it can be cast with other counts of actions']};
 return together(docs.map(d=>checkSpellSaveCount(entry,d,random,trials,docs.length>1)));
}
function checkSpellSaveCount(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials:number,counted:boolean,choice?:string,fact?:Fact):ReactionResult{
 const {system}=doc,base=Number(system.level.value),traits:string[]=system.traits.value,focus=traits.includes('focus'),cantrip=traits.includes('cantrip'),listed=system.traits.traditions as string[]|undefined,tradition=(listed?.[0]??'occult') as 'occult';
 const cost=Number(system.time.value),area=system.area as {type:string;value:number}|null,reach=system.range.value==='touch'?5:parseInt(system.range.value,10)||0,tall=tallOf(doc),burst=area?.type==='burst'||area?.type==='cube'&&area.value===5||area?.type==='square'||!!tall,save=system.defense.save.statistic as 'fortitude'|'reflex'|'will';
 const text=words(system.description.value),living=/\bliving\b/.test(system.target.value),undeadOnly=/\b(?:all |each )?undead creatures? in the area/i.test(text),chases=/with a land Speed greater than yours/.test(system.target.value),foes=/(?<!\ban )\benem(?:y|ies) (?:with)?in the area/i.test(text),grounded=/on solid ground|^Terrestrial creatures | Terrestrial creatures /.test(text),wider=Number(system.heightening?.area??0),dc=30;
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:120,gridHeight:41,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-caster',defensiveWindows:true,outcomeWindows:true,nowSeconds:600} as unknown as StrikeGeometry;
 // A cantrip on no tradition's list comes from a psychic's conscious mind.
 const psi=listed?.length||focus?undefined:Object.keys(minds).find(m=>psychicPsiNames(m,20).includes(doc.name));
 let sickness:ReturnType<typeof publishedSpellAffliction>;
 try{sickness=publishedSpellAffliction(doc,dc);published(doc,base);}catch(error){return {trials:0,accepted:0,disrupted:0,gaps:[],failures:[entry.sourceId+': '+(error as Error).message]};}
 const spared=/Creatures that have the (\w+) trait and ([a-z ]+)s are immune/.exec(text)??/All enemies within the area other than (\w+)s must/.exec(text)??/([Aa]berration)s or worshippers of [^.]*? while all other creatures must/.exec(text);
 // An effect that says it is of a kind the spell itself is not; what the caster gains from it.
 const also=/ is a (\w+) effect\./.exec(text)?.[1],drain=/You gain temporary Hit Points equal to the (\w+) damage the target takes/.exec(text)?.[1],sap=/You gain (\d+)d(\d+) temporary Hit Points for every living creature in/.exec(text);
 const lasting=/temporary Hit Points (?:after|last for) (\d+) (minute|round)s?\./.exec(text),feeds=lasting?Number(lasting[1])*(lasting[2]==='minute'?10:1):undefined;
 const tempImmuneMatch=/temporarily immune (?:to [^.]*? )?for (\d+) (round|minute|hour|day)s?/i.exec(text);
 const tempImmuneSeconds=tempImmuneMatch?Number(tempImmuneMatch[1])*({round:6,minute:60,hour:3600,day:86400}[tempImmuneMatch[2].toLowerCase()]??0):undefined;
 // Immunity after every save. One printed inside a single result (Lift Nature's Caul: only a critical success) is not played yet, so it is not asked for.
 const everySave=![...String(doc.system.description?.value??'').matchAll(/<strong>(Critical Success|Success|Failure|Critical Failure)<\/strong>(.*?)<\/p>/gs)].some(m=>/temporarily immune/i.test(m[2]));
 const failures:string[]=[],seen=new Set<string>(),open10=focus||cantrip||base===10,
  /* A change at one rank that is listed as not played ends the ranks the game offers. */ceiling=Math.min(11,...entry.unresolvedClauses.flatMap(c=>/^Not played: Heightened \((\d+)(?:st|nd|rd|th)\)/.exec(c)?.[1]??[]).map(Number));
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),span=ceiling-base,rank=base+trial%span,wanted=Math.floor(trial/span)%4,level=rank*2-(psi?0:1),face=roll(20),natural=face+1,metal=metalSaid(doc),clad=!!metal&&trial%8<4,bonus=clad&&trial%8===1?/* One short of the DC with the penalty. */dc-natural:dc-10+[-15,-5,5,15][wanted]-roll(3);
  const fixed:RandomSource={next:()=>(face+.5)/20},rolled=(sides:number)=>Math.floor((face+.5)/20*sides)+1,squares=((area?.value??0)+(wider?wider*Math.floor((rank-base)/system.heightening.interval):0))/5,want=published(doc,rank),/* The game refuses to push a flier. */flies=!!area&&!foes&&!want.degrees.some(d=>d.pushed||d.drawn)&&!roll(3),spares=flies&&grounded||(living||undeadOnly)&&!!area&&trial%3===0;
  const actions=roll(6)?3:roll(cost),far=(!area||burst)&&!roll(8),undead=living&&!area&&!roll(6),slow=chases&&!roll(6),kin=spared&&!roll(5)?1+(spared[2]?roll(2):0):0,calm=!!also&&!kin&&!roll(5),spent=!cantrip&&!roll(8),higher=!roll(4),split=want.damage.length>1&&!roll(3),/* Poison is a whole effect one can be immune to. */kept=want.damage[1]?.[1]==='poison'?1:0,sort=want.more&&roll(3)?want.more.who==='living'?roll(2)?'undead':'construct':want.more.who:undefined,/* Void damage does nothing to the undead. */lifeless=split&&want.damage[1][1]==='void'&&!roll(2),soft=!!(want.silver||want.more)&&!roll(3),undecided=choice!==undefined&&!roll(8),crowd=area?1:roll(want.targets>1?3:8)?1+roll(want.targets):want.targets+1;
  const label=entry.sourceId+(counted?' for '+cost:'')+' #'+trial+' rank '+rank+', '+natural+'+'+bonus+(actions<3?', '+actions+' actions':'')+(far?', far':'')+(undead?', undead':'')+(slow?', no faster':'')+(spent?', nothing left to cast with':'')+(crowd>1?', '+crowd+' targets':'');
  try{
   ran++;
   const spell=listed?.length||focus?resolveSpellEntry(doc.name,cantrip?0:focus?base:rank,focus?'focus':tradition,level,focus):resolvePsiAcquisition(doc.name,level);
   if(!spell||spell.manualOnly&&!psi)throw Error('the game has no live spell');
   const pool=focus||cantrip?{}:{[rank]:2};
   const caster=(over:Partial<Combatant>)=>person({id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level,...(psi?{className:'Psychic',playerSubclass:psi}:{}),x:5,y:20,actionsRemaining:actions,freeHands:2,attacksThisTurn:0,currentHp:health,maxHp:health,
    spellcasters:[{name:psi?'Psychic':'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:dc,slotsMax:pool,slotsUsed:spent&&!focus&&!cantrip?{[rank]:2}:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile],
    focusPointsCurrent:focus&&!spent?2:0,focusPointsMax:focus?2:0,focusSpells:focus?[spell]:[],...over});
   // Beside a divine caster, one who casts other spells and one who casts none.
   const casts=(own:string)=>({spellcasters:[{name:'Own',tradition:own,castingType:'prepared',ability:'wis',attackBonus:10,spellDC:15,slotsMax:{1:1},slotsUsed:{},spells:[]}]}) as unknown as Partial<Combatant>;
   // A burst lands clear of its caster; a cone, line or emanation starts beside them; a lone target may stand at the very end of the range.
   // Any other area holds its last square, and nobody one square further.
   const pushes=want.degrees.some(d=>d.pushed),draws=want.degrees.some(d=>d.drawn),above=!!tall&&!draws&&!roll(2),edge=!!area&&!burst&&squares>2&&!roll(2),near=burst?Math.min(reach/5,squares+2):edge?squares:area||crowd>1||roll(2)?1:reach/5,x=5+(far?reach/5+(burst?squares:0)+2:near),saves={fortitude:-50,reflex:-50,will:-50,[save]:bonus} as Combatant['saves'];
   const body=(id:string,side:'pc'|'enemy',over:Partial<Combatant>)=>person({id,name:id,side,level:higher?rank*2+1:rank*2,currentHp:health,maxHp:health,traits:clad?['humanoid','metal']:['humanoid'],saves,x,y:20,...over} as Partial<Combatant>);
   const hit=Array.from({length:crowd},(_,i)=>body('foe-'+i,'enemy',{y:20+(i%2?-1:1)*Math.ceil(i/2),...(crowd>1&&!far?{x:Math.min(x,5+Math.max(1,reach/5-6))}:{}),...(undead||undeadOnly?{traits:['undead']}:{}),...(kin===1?{traits:[spared![1]]}:kin?{monsterSaveRoot:{parentId:kindOf(spared![2])}} as unknown as Partial<Combatant>:{}),...(chases&&!slow?{speedFt:40}:{}),...(fact?.of==='target'&&(fact.met||trial%2)?casts(fact.met?'divine':'primal'):{}),...(calm?{immunities:[also!]}:{}),...(lifeless?{traits:['undead']}:split?{immunities:[want.damage[1-kept][1]]}:{}),...(sort?{traits:[sort]}:{}),...(soft?{weaknesses:[{type:'silver',value:7}]}:{})})),ally=body('ally','pc',{...(flies?{conditions:[{name:'Flying'}]}:{}),...(spares&&living||sap&&roll(2)||undeadOnly&&!spares?{traits:['undead']}:{}),x:area?.type==='emanation'?/* Behind the caster, so a push is a straight line. */pushes?4:x:burst?x+squares-(area?.type==='square'?0:1):area?.type==='line'&&pushes&&!edge?Math.min(5+squares,x+4):edge?x-1:x+1,y:area?.type==='line'||burst||pushes&&area?.type==='emanation'?20:21}),outside=body('outside','enemy',{x:burst?x+squares+(area?.type==='square'?1:0):area?6+squares:Math.min(119,x+4),y:pushes?19:20});
   // One nearer to the center than the ally, who comes later in the order; or one at the top of a cylinder, or just over it.
   const more=draws?[body('nearer','enemy',{x:x+squares-2})]:tall?[body('high','enemy',{y:19,zFt:above?tall:tall-5})]:kin&&!spared![2]?/* The spell needs someone it can reach. */[body('beside','enemy',{x:6,y:19})]:[],met=above?[]:more.map(c=>c.id);
   const owner=caster({}),people=[owner,...hit,ally,...more,outside],known=fact?.of==='caster'&&fact.met?noteDealtDamage(people,owner.id,hit[0],owner.id):people,start=initialCombatantSnapshot(known),option=buildCastOptions(caster({focusPointsCurrent:focus?2:0})).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const chosen=resolveCastVariant(option.spell,cost as 1|2|3,level),cast=chosen.ok?chosen.spell:option.spell;
   const selection={actorId:owner.id,optionKey:option.key,rank:cantrip?option.defaultRank??option.spell.rank:rank,actionCost:cost as 1|2|3,...(fact?undecided?{programChoice:trial%2?choice:'nothing'}:{}:choice===undefined||undecided&&trial%2?{}:{programChoice:undecided?'nothing':choice})},top=rank===10&&!open10,legal=actions>=cost&&!far&&!spent&&!undead&&!slow&&!top&&!undecided&&crowd<=want.targets;
   const request=area?compiledAreaSpellRequest('cast-'+trial,selection,area.type==='emanation'?undefined:{x,y:20},people,cast,geometry):compiledEffectSpellRequest('cast-'+trial,selection,hit.map(h=>h.id));
   const result=request&&executeCompiledEffectSpell(start,request,start.revision,geometry,fixed,cast);
   if((result?.status==='completed')!==legal)throw Error(legal?'a legal cast was refused: '+show(!result?'no area':'issues' in result?result.issues:result.status):'an illegal cast went through');
   for(const [is,name] of [[actions<cost,'too few actions'],[far,'too far'],[spent,'nothing left'],[undead,'not living'],[slow,'not faster'],[crowd>want.targets,'too many targets'],[undecided,fact?'a choice nobody has':'no choice made']] as const)if(is)seen.add(name);
   if(result?.status!=='completed'){if(result&&show(result.snapshot.state)!==show(start.state))throw Error('a refused cast changed something');continue;}
   accepted++;
   const state=result.snapshot.state as Combatant[],find=(id:string)=>state.find(c=>c.id===id)!,paid=find(owner.id),untouched=(c:Combatant)=>c.currentHp===health&&!c.conditions.some(k=>k.name!=='Flying')&&c.x===people.find(p=>p.id===c.id)!.x;
   if(paid.actionsRemaining!==actions-cost)throw Error('action cost is wrong');
   if(automatic(doc)===result.receipt.events.some(e=>e.type==='check.degree'))throw Error(automatic(doc)?'it asked for a save':'it asked for no save');
   if(focus?paid.focusPointsCurrent!==1:cantrip?Object.values(paid.spellcasters![0].slotsUsed).some(Boolean):paid.spellcasters![0].slotsUsed[rank]!==1)throw Error('the spell was not paid for');
   const degree=Math.min(3,degreeOf(natural,natural+bonus-(clad?metal!.worse:0),dc)+(traits.includes('incapacitation')&&higher?1:0)),table=want.degrees[degree];
   if(!untouched(find('outside')))throw Error('it reached a creature it was not cast at');
   if(above&&!untouched(find('high')))throw Error('it reached a creature above it');
   if(tall&&!draws)seen.add(above?'over its top':'at its top');
   // One square holds one creature.
   const lone=area?.type==='square';
   if((!area||foes||lone)&&!untouched(find('ally')))throw Error('it affected an ally');
   if(spares&&(find('ally').currentHp!==health||find('ally').conditions.length!==(flies?1:0)))throw Error('it reached a creature it passes over');
   if(spares)seen.add(living?'not living':'in the air');
   const struck=(id:string)=>hit.some(h=>h.id===id),sum=(formula:string)=>formula.split('+').reduce((m,t)=>{const [a,b]=t.split('d').map(Number);return m+(b?a*rolled(b):a);},0),common=want.damage.reduce((n,[formula])=>n+sum(formula),0),wholeFor=(id:string)=>{const c=people.find(p=>p.id===id)!,total=common+(want.more&&isKind(c,want.more.who)?sum(want.more.packet[0]):0);if(want.more&&total)seen.add(total>common?'the kind':'another kind');const dealt=!total||!table.half?0:table.half===1?Math.max(1,Math.floor(total/2)):total*table.half/2;if(dealt&&soft&&want.silver&&struck(id))seen.add('weak to silver');return dealt+(dealt&&soft&&want.silver&&struck(id)?7:0);};
   if(kin){if(!hit.every(h=>untouched(find(h.id))))throw Error('it affected a creature that is immune');seen.add(kin===1?'immune by trait':'immune by kind');continue;}
   if(calm){if(!hit.every(h=>untouched(find(h.id))))throw Error('it affected a creature that is immune to '+also);seen.add('immune to '+also);continue;}
   if(sap){const n=[...hit,ally].filter(c=>isKind(c,'living')).length;if(n===hit.length)seen.add('one that does not live');if(paid.tempHp!==n*Number(sap[1])*rolled(Number(sap[2])))throw Error('it gave the caster '+paid.tempHp+' temporary HP for '+n+' living creatures');}
   else if(drain){
    const share=split&&want.damage[1-kept][1]===drain||!table.half?0:sum(want.damage.find(([,type])=>type===drain)![0])*table.half/2;
    if(lifeless)seen.add('nothing to drain');
    if(paid.tempHp!==Math.floor(share)&&paid.tempHp!==Math.ceil(share))throw Error(labels[degree]+' gave the caster '+paid.tempHp+' temporary HP, published '+share);
   }else if(paid.tempHp)throw Error('it gave the caster temporary HP');
   if(paid.tempHp&&show(paid.temporaryHpTurnDuration)!==show({kind:'turns',actorId:owner.id,boundary:'start',remaining:feeds}))throw Error('the temporary HP last '+show(paid.temporaryHpTurnDuration));
   const ends=draws?drawnAlong(new Map(people.map(c=>[c.id,c.x])),x,id=>[...hit.map(h=>h.id),'ally','nearer'].includes(id)?table.drawn:0):undefined;
   if(ends&&table.drawn){seen.add('drawn');if(people.some(c=>ends.get(c.id)!==c.x&&Math.abs(ends.get(c.id)!-c.x)*5<table.drawn))seen.add('no room at the center');}
   for(const id of [...hit.map(h=>h.id),...met,...(area&&!foes&&!spares&&!lone?['ally']:[])]){
    // One immune to one type loses what the other does; a half of an odd roll may round either way.
    const whole=wholeFor(id),first=split?sum(want.damage[kept][0])*table.half/2:0,lost=health-find(id).currentHp,caught=sickness&&degree<2?sickness.stages[sickness.starts[degree]-1]:undefined,sting=(want.always?sum(want.always[0]):0)+(caught?.dice?caught.dice[0]*rolled(caught.dice[1]):0),dealt=!split||!struck(id)?whole+sting:lost===Math.ceil(first)?lost:Math.floor(first);
    if(split&&struck(id))seen.add('immune to one type');
    const now=find(id),before=people.find(p=>p.id===id)!,drained=now.conditions.find(c=>c.name==='Drained')?.value??0;
    if(health-now.currentHp!==dealt+drained*before.level!)throw Error(labels[degree]+' cost '+id+' '+(health-now.currentHp)+' HP, published '+dealt+(drained?' and drained':''));
    // Counted in starts of the caster's turn; nothing else is allowed to pass.
    const lasts=(name:string)=>{
     // On its own turn: over as that turn starts, or only as it ends.
     if(now.conditions.some(c=>c.name===name&&c.expiresOnId===now.id)){const past=(on:Combatant[],at:'start'|'end')=>tickConditionDurations(on,[now.id],at).combatants,starts=past([owner,now],'start'),has=(on:Combatant[])=>on[1].conditions.some(c=>c.name===name);return !has(starts)?'its start':has(past(starts,'end'))?'':'its end';}
     let on:Combatant[]=[owner,now];for(let n=1;n<=12;n++){on=tickConditionDurations(tickConditionDurations(on,[owner.id],'end').combatants,[owner.id],'start').combatants;if(!on[1].conditions.some(c=>c.name===name))return n;}return '';};
    const carrier=now.conditions.find(c=>c.affliction);
    if(!!carrier!==!!caught||caught&&carrier!.affliction!.occurrence.lifecycle.stage!==sickness!.starts[degree])throw Error(labels[degree]+' left '+id+' with the wrong stage');
    if(caught&&now.conditions.filter(c=>c.conditionFloor).length!==(caught.bleed&&sickness!.bleedHolds?1:0))throw Error(labels[degree]+' left sickened able to end while bleeding, or not');
    const shields=now.sourceScopedEffects??[],lasting=degree===3?sickness?.immuneSeconds:undefined;
    if(sickness&&(shields.length!==(lasting?1:0)||lasting&&!(shields[0].duration.kind==='elapsed'&&shields[0].duration.expiresAtSeconds===600+lasting)))throw Error(labels[degree]+' left the wrong immunity');
    if(!sickness&&everySave&&tempImmuneSeconds&&(shields.length!==1||!(shields[0].duration.kind==='turns'&&shields[0].duration.remaining===tempImmuneSeconds/6)))throw Error(labels[degree]+' left the wrong immunity');
    if(metal)seen.add(clad?natural+bonus>=dc&&natural+bonus-metal.worse<dc?'metal made the difference':'of metal':'not of metal');
    const owes={...table.conditions,...(clad&&dealt?metal!.conditions:{}),...(caught?Object.fromEntries([...Object.entries(caught.conditions),...Object.entries(caught.lasting)].map(([n,v])=>[n,(v||'')+'/'+(n==='Blinded'&&'Blinded' in caught.lasting?10:'')])):{})};
    const got=Object.fromEntries(now.conditions.filter(c=>c.name!=='Persistent Damage'&&c.name!=='Affliction'&&!c.conditionFloor&&!(flies&&id==='ally'&&c.name==='Flying')).map(c=>[c.name,(c.value??'')+'/'+(c.expiresWhileCondition?'while '+c.expiresWhileCondition:c.sustainClock?'sustained':lasts(c.name))])),sorted=(o:Record<string,string>)=>show(Object.entries(o).sort());
    if(sorted(got)!==sorted(owes))throw Error(labels[degree]+' gave '+id+' '+sorted(got)+', published '+sorted(owes));
    for(const c of now.conditions)if(!!c.escapeBound!==!!table.held?.includes(c.name)||c.escapeBound&&c.spellDC!==dc)throw Error(labels[degree]+' left '+id+' '+c.name+(c.escapeBound?' that an Escape ends at '+c.spellDC:' that no Escape ends'));
    for(const c of now.conditions)if((c.interactRecovery==='self')!==!!table.cleared?.includes(c.name))throw Error(labels[degree]+' left '+id+' '+c.name+(c.interactRecovery?' that an Interact ends':' that no Interact ends'));
    const burning=now.conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula+' '+c.damageType?.toLowerCase()+(c.persistentMultiplier?' x'+c.persistentMultiplier:''));
    const burns=caught?.bleed?[caught.bleed+' bleed']:table.persistent;
    if(show(burning)!==show(burns))throw Error(labels[degree]+' left '+id+' persistent '+show(burning)+', published '+show(burns));
    if(caught&&degree===1&&!seen.has('the whole course')){checkCourse(now.conditions,sickness!,random,id);seen.add('the whole course');}
    const held=penaltiesOf(now,owner.id);
    if(show(held)!==show(table.penalties))throw Error(labels[degree]+' left '+id+' with '+show(held)+', published '+show(table.penalties));
    if(ends){if(now.x!==ends.get(id)||now.y!==before.y)throw Error(labels[degree]+' drew '+id+' to '+now.x+','+now.y+', published '+ends.get(id));}
    else if(table.pulled){const gap=(before.x-owner.x)*5-5;if((before.x-now.x)*5!==Math.min(table.pulled,gap)||now.y!==before.y)throw Error(labels[degree]+' pulled '+id+' '+(before.x-now.x)*5+' feet, published '+Math.min(table.pulled,gap));seen.add('pulled');}
    else if(Math.abs(now.x-before.x)*5!==table.pushed||table.pushed&&(now.x>before.x)!==(before.x>owner.x))throw Error(labels[degree]+' pushed '+id+' '+(now.x-before.x)*5+' feet, published '+table.pushed);
   }
   if(want.sustained&&!far){const held=hit.map(h=>h.id),key='sustained after '+labels[degree];if(!seen.has(key)||crowd>1&&!seen.has('one Sustain for several')){checkSustained(state,owner.id,held,want.sustained,table);seen.add(key);if(crowd>1)seen.add('one Sustain for several');}}
   seen.add('rank '+rank);seen.add(labels[degree]);if(crowd>1)seen.add('several targets');
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=[...Array.from({length:ceiling-base},(_,i)=>'rank '+(base+i)).filter(r=>r!=='rank 10'||open10),...labels,...(metalSaid(doc)?['of metal','not of metal','metal made the difference']:[]),...(cost>1||!counted?['too few actions']:[]),...(cantrip?[]:['nothing left']),...(!area||burst?['too far']:[]),...(living?['not living']:[]),...(chases?['not faster']:[]),...(grounded?['in the air']:[]),...(published(doc,base).damage.length>1?['immune to one type']:[]),...(sickness?['the whole course']:[]),...(published(doc,base).degrees.some(d=>d.drawn)?['drawn','no room at the center']:tall?['at its top','over its top']:[]),...(published(doc,base).more?['the kind','another kind']:[]),...(published(doc,base).silver?['weak to silver']:[]),...(choice!==undefined?[fact?'a choice nobody has':'no choice made']:[]),...(spared?['immune by trait',...(spared[2]?['immune by kind']:[])]:[]),...(also?['immune to '+also]:[]),...(sap?['one that does not live']:[]),...(drain?['nothing to drain']:[]),...(area?[]:['too many targets']),...(published(doc,10).targets>1?['several targets',...(published(doc,base).sustained?['one Sustain for several']:[])]:[]),...(published(doc,base).sustained?labels.map(l=>'sustained after '+l):[])];
 return {trials:ran,accepted,disrupted:0,gaps:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures};
}

/** Graded spell attacks: independent expectations from the source's printed
 * hit/miss text and action overlays. Check every rank, action mode and degree. */
export function checkSpellAttackEntry(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const {system}=doc,base=Number(system.level.value),html=String(system.description.value),pull=/On a hit, you deal @Damage\[\d+d\d+\[(\w+)\]\] damage, and the target is pulled up to (\d+) feet toward you\. On a critical hit, you deal double the damage, and the target is pulled up to (\d+) feet toward you/.exec(html),type=pull?.[1]??/On a success, you deal (\w+) damage/.exec(html)?.[1],overlays=Object.values(system.overlays??{}) as {system:Record<string,any>}[];
 const failures:string[]=[];let trials=0,accepted=0;
 const g={encounter:{id:'attack-fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-attack',defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
 for(const tradition of system.traits.traditions as ('arcane'|'divine'|'occult')[])for(let rank=base;rank<=10;rank++)for(const cost of (pull?[Number(system.time.value)]:[1,2,3]) as (1|2|3)[]){
  const over=pull?system:overlays.find(o=>o.system.time?.value===String(cost))?.system,[id]=Object.keys(over?.damage??{}),formula=over?.damage?.[id]?.formula,step=over?.heightening?.damage?.[id],dice=Number(/^\d+/.exec(formula??'')?.[0])+(rank-base)*Number(/^\d+/.exec(step??'')?.[0]);
  const die=Number(/d(\d+)$/.exec(formula??'')?.[1]),range=pull?Number(/^\d+/.exec(system.range.value)?.[0]):cost===3?Number(/attacks a target within (\d+) feet/.exec(html)?.[1]):5,condition=cost>1&&/on a hit, it becomes @UUID\[[^\]]+\.Enfeebled\]\{Enfeebled 1\} for 1 round/.test(html),missHalf=cost===3&&html.includes('half damage on a failure (but not a critical failure)'),missCondition=cost===3&&html.includes('Unless you critically fail, the target becomes enfeebled 1 for 1 round');
  const spell=resolveSpellEntry(doc.name,rank,tradition,rank*2-1),caster=person({id:'comb-pc-attack',side:'pc',level:rank*2-1,freeHands:2,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:20,spellDC:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]} as SpellcasterProfile]});
  const option=buildCastOptions(caster).find(o=>o.spell.publishedSpellSourceId===entry.sourceId);
  for(const feet of pull?Array.from({length:1+Number(pull[3])/5},(_,i)=>i*5):[0])for(const [ac,mult,weak] of [[41,0,false],[35,missHalf ? .5 : 0,missCondition],[28,1,condition],[20,2,condition]] as const){
   trials++;
   try{
    if(!option||!type||!Number.isFinite(dice)||!Number.isFinite(range))throw Error('Missing published action mode');
    const foe=person({id:'foe',side:'enemy',ac,x:range/5,currentHp:5000,maxHp:5000,immunities:['bludgeoning']});
    const initial=initialCombatantSnapshot([caster,foe]),request=compiledEffectSpellRequest('graded-attack:'+trials,{actorId:caster.id,optionKey:option.key,rank,actionCost:cost,...(pull?{programChoice:'pull-'+feet}:{})},foe.id);
    const result=executeCompiledEffectSpell(initial,request,initial.revision,g,{next:()=>.45});
    if(rank===10&&base<10){if(result.status==='completed'||JSON.stringify(result.snapshot.state)!==JSON.stringify(initial.state))throw Error('illegal rank-ten cast changed state');continue;}
    if(result.status!=='completed')throw Error('cast '+result.status+': '+JSON.stringify('issues'in result?result.issues:[]));
    const [owner,target]=result.snapshot.state,damage=Math.floor(dice*(Math.floor(.45*die)+1)*mult);
    if(owner.actionsRemaining!==3-cost||owner.spellcasters?.[0].slotsUsed[rank]!==1||owner.attacksThisTurn!==1||target.currentHp!==5000-damage)throw Error('incorrect damage, MAP or debit');
    if(pull&&target.x!==foe.x-Math.min(feet,mult===2?Number(pull[3]):mult===1?Number(pull[2]):0)/5)throw Error('incorrect optional pull: '+target.x);
    const debuff=target.conditions.find(c=>c.name==='Enfeebled');
    if(weak?debuff?.value!==1||debuff.durationRounds!==1:!!debuff)throw Error('incorrect condition');
    const events=result.snapshot.receipts.at(-1)?.events??[];
    if(mult&& !events.some(e=>e.type==='damage.after'&&(e.data as {damageType?:string}).damageType===type))throw Error('incorrect damage type');
    accepted++;
    for(const bad of [{...foe,x:range/5+1}]){
     // Out of reach must not consume an action, slot or attack.
     const outside=initialCombatantSnapshot([caster,bad]),denied=executeCompiledEffectSpell(outside,request,outside.revision,g,{next:()=>.45});
     if(denied.status==='completed'||JSON.stringify(denied.snapshot.state)!==JSON.stringify(outside.state))throw Error('out-of-range cast changed state');
    }
   }catch(error){failures.push(`${entry.sourceId} ${tradition} rank ${rank} cost ${cost} AC ${ac}: ${String(error)}`);}
  }
 }
 return {trials,accepted,disrupted:0,gaps:[],failures};
}

/** Utility cases read the published numbers independently of their IR and
 * exercise the full cast transaction rather than the compiler's own values. */
export function checkSpellUtilityEntry(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const sys=doc.system,text=String(sys.description.value),vigor=/gains (\d+)d(\d+) temporary Hit Points, which last for (\d+) minute.*immune to the temporary Hit Points.*for (\d+) minutes.*persistent (\w+) or (\w+) damage.*Heightened \(\+1\)<\/strong> The amount of temporary Hit Points granted increases by (\d+)d\2/s.exec(text);
 const failures:string[]=[];let trials=0,accepted=0;
 const geometry={encounter:{id:'utility-fuzz',name:'Fuzz',gridWidth:30,gridHeight:30,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-utility',defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
 const run=(label:string,fn:()=>void)=>{trials++;try{fn();accepted++;}catch(error){failures.push(label+': '+String(error));}};
 const check=(ok:unknown,message:string)=>{if(!ok)throw Error(message);};
 const setup=(rank:number,tradition:SpellEntry['tradition'])=>{
  const level=rank*2-1,spell=resolveSpellEntry(doc.name,vigor?0:rank,tradition,level),actor=person({id:'comb-pc-utility',side:'pc',level,freeHands:2,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:20,spellDC:25,slotsMax:vigor?{}:{[rank]:1},slotsUsed:{},spells:[spell]} as SpellcasterProfile]}),option=buildCastOptions(actor).find(o=>o.spell.publishedSpellSourceId===entry.sourceId)!;
  if(!option)throw Error('Missing published cast option');
  return {actor,option,request:(name:string,target:string,choice?:string)=>compiledEffectSpellRequest('utility:'+name,{actorId:actor.id,optionKey:option.key,rank:vigor?option.defaultRank??option.spell.rank:rank,actionCost:2,...(choice===undefined?{}:{programChoice:choice})},target)};
 };
 for(const tradition of sys.traits.traditions as SpellEntry['tradition'][]){
  if(vigor){
   for(let rank=1;rank<=10;rank++)for(const choice of ['none',vigor[5],vigor[6]])for(const random of [.1,.9])run(tradition+' R'+rank+' '+choice+' '+random,()=>{
    const {actor,request}=setup(rank,tradition),ally=person({id:'utility-ally',side:'pc',x:1,conditions:[vigor[5],vigor[6],'bleed'].map(type=>({name:'Persistent Damage' as const,damageType:type as never,damageFormula:'1d6'}))}),snapshot=initialCombatantSnapshot([actor,ally]),roll=()=>random,cast=executeCompiledEffectSpell(snapshot,request('first',ally.id,choice),snapshot.revision,geometry,{next:roll});
    if(cast.status!=='completed')throw Error('Cast '+cast.status+' '+JSON.stringify('issues' in cast?cast.issues:[]));
    const [owner,recipient]=cast.snapshot.state,expected=(Number(vigor[1])+(rank-1)*Number(vigor[7]))*(Math.floor(random*Number(vigor[2]))+1);
    check(owner.actionsRemaining===1&&recipient.tempHp===expected,'Incorrect cast debit or temporary HP');
    check(recipient.temporaryHpTurnDuration?.remaining===Number(vigor[3])*10&&recipient.sourceScopedEffects?.[0]?.duration.kind==='turns'&&recipient.sourceScopedEffects[0].duration.remaining===Number(vigor[4])*10,'Incorrect HP or immunity lifetime');
    check(recipient.conditions.length===(choice!=='none'&&random>.5?2:3)&&recipient.conditions.some(c=>c.damageType==='bleed'),'Incorrect single recovery');
    // Renew resources for another round, but retain the recipient's immunity
    // after the previous HP pool was lost. An assisted recovery still works.
    const other=choice===vigor[5]?vigor[6]:vigor[5],retry=initialCombatantSnapshot([{...owner,actionsRemaining:3},{...recipient,tempHp:0,temporaryHpSource:undefined,temporaryHpTurnDuration:undefined}]),again=executeCompiledEffectSpell(retry,request('again',ally.id,other),retry.revision,{...geometry,round:2},{next:()=>.9});
    if(again.status!=='completed')throw Error('Recast '+again.status);
    check(again.snapshot.state[1].tempHp===0&&again.snapshot.state[0].actionsRemaining===1,'Immunity must suppress only HP');
    check(!again.snapshot.state[1].conditions.some(c=>c.damageType===other),'Immune creature must still get assistance');
    check(JSON.stringify(again.snapshot.state[1].sourceScopedEffects)===JSON.stringify(recipient.sourceScopedEffects),'Immunity may not refresh');
   });
  }else{
   const range=Number(/^\d+/.exec(sys.range.value)?.[0]),base=Number(sys.level.value);
   for(const [choice,want,caseName] of [[range/5+',0',true,'at range'],['2,0',true,'near'],['1,0',false,'occupied'],['0,0',false,'same'],[(range/5+1)+',0',false,'far'],['-1,0',false,'malformed'],[undefined,false,'missing']] as const)run(tradition+' '+caseName,()=>{
    const {actor,request}=setup(base,tradition),foe=person({id:'utility-foe',side:'enemy',x:1}),snapshot=initialCombatantSnapshot([actor,foe]),cast=executeCompiledEffectSpell(snapshot,request(caseName,actor.id,choice),snapshot.revision,geometry,{next:()=>.9});
    if(want){if(cast.status!=='completed')throw Error('Cast '+cast.status+' '+JSON.stringify('issues' in cast?cast.issues:[]));const a=cast.snapshot.state[0];check(a.x===Number(choice?.split(',')[0])&&a.actionsRemaining===1&&a.spellcasters?.[0].slotsUsed[base]===1,'Incorrect placement or slot debit');}
    else check(cast.status==='rejected'&&JSON.stringify(cast.snapshot.state)===JSON.stringify(snapshot.state),'Illegal teleport changed state');
   });
   // Held by a foe, it can still leave; with a creature along, the slot is gone and nobody moves.
   const along=/would bring another creature with you[^.]*the spell is lost/.test(text);check(along,'Unread loss');
   for(const [caseName,moves,over,foe] of [['while grabbed',true,{conditions:[{name:'Grabbed',sourceId:'utility-foe'}]},{}],['with a rider',false,{mountedRiderId:'utility-foe'},{mountedOnId:'comb-pc-utility',x:0}]] as const)run(tradition+' '+caseName,()=>{
    const {actor,request}=setup(base,tradition),other=person({id:'utility-foe',side:moves?'enemy':'pc',x:1,...foe} as Partial<Combatant>),snapshot=initialCombatantSnapshot([{...actor,...over} as Combatant,other]),cast=executeCompiledEffectSpell(snapshot,request(caseName,actor.id,'6,0'),snapshot.revision,geometry,{next:()=>.9});
    if(cast.status!=='completed')throw Error('Cast '+cast.status+' '+JSON.stringify('issues' in cast?cast.issues:[]));
    const [a,b]=cast.snapshot.state;
    check(a.x===(moves?6:0)&&b.x===(moves?1:0),'Incorrect placement');check(a.actionsRemaining===1&&a.spellcasters?.[0].slotsUsed[base]===1,'Incorrect slot debit');check(!a.conditions.some(c=>c.name==='Grabbed'),'Still held from afar');
   });
  }
 }
 return {trials,accepted,disrupted:0,gaps:[],failures};
}

// A source-linked fixed rune upgrade and damage die against metal. The same
// projected weapon is the one that ordinary Strike damage reads.
export function checkFixedRuneSpellEntry(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const sys=doc.system,html=String(sys.description.value),m=/becomes a <em>\+(\d+) (\w+) weapon<\/em>.*damage die from the <em>\2<\/em> rune is 1d(\d+)/.exec(html),base=Number(sys.level.value);
 const failures:string[]=[];let trials=0,accepted=0;
 const g={encounter:{id:'fixed-rune-fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-fixed',defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
 for(const tradition of sys.traits.traditions as SpellEntry['tradition'][])for(let rank=base;rank<=10;rank++)for(const mode of ['metal','nonmetal','far','full','higher'] as const){
  trials++;
  try{
   if(!m)throw Error('Unread source rune');const potency=Number(m[1]),spell=resolveSpellEntry(doc.name,rank,tradition,rank*2-1),caster=person({id:'comb-pc-fixed',side:'pc',level:rank*2-1,freeHands:2,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:20,spellDC:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]} as SpellcasterProfile]});
   const option=buildCastOptions(caster).find(o=>o.spell.publishedSpellSourceId===entry.sourceId);if(!option)throw Error('Missing spell option');
   const item=weapon({id:'fixed-metal-weapon',group:'sword',traits:mode==='nonmetal'?[]:['metal'],damageSourceInventory:{materials:[mode==='nonmetal'?'wood':'steel']},potency:mode==='full'?1:mode==='higher'?2:0,propertyRunes:mode==='full'?[{name:'Flaming'}]:[]}),unchosen=weapon({id:'other-weapon'}),ally=person({id:'fixed-ally',side:'pc',x:mode==='far'?2:1,weapons:[item,unchosen]}),start=initialCombatantSnapshot([caster,ally]),request=compiledEffectSpellRequest('fixed:'+trials,{actorId:caster.id,optionKey:option.key,rank,actionCost:2,programChoice:item.id},ally.id);
   const result=executeCompiledEffectSpell(start,request,start.revision,g,{next:()=>.9}),legal=(mode==='metal'||mode==='higher')&&(rank<10||base===10);
   if(!legal){if(result.status==='completed'||JSON.stringify(result.snapshot.state)!==JSON.stringify(start.state))throw Error('Illegal rune cast changed state');accepted++;continue;}
   if(result.status!=='completed')throw Error('Cast '+result.status+' '+JSON.stringify('issues' in result?result.issues:[]));
   const [owner,recipient]=result.snapshot.state,read=projectTemporaryPropertyRunes(recipient).weapons,chosen=read[0],rune=chosen.propertyRunes.find(r=>r.name.toLowerCase()===m[2]);
   if(owner.actionsRemaining!==1||owner.spellcasters?.[0].slotsUsed[rank]!==1||chosen.potency!==Math.max(potency,item.potency??0)||chosen.attackBonus!==item.attackBonus+Math.max(0,potency-(item.potency??0))||chosen.damageDice!==item.damageDice||JSON.stringify(recipient.weapons)!==JSON.stringify(ally.weapons)||JSON.stringify(read[1])!==JSON.stringify(unchosen)||!rune)throw Error('Wrong rune, potency, slot debit or inventory mutation');
   const ordinary=propertyRuneExtraDamage(rune,chosen,person({id:'ordinary',side:'enemy'})),metal=propertyRuneExtraDamage(rune,chosen,person({id:'metal',side:'enemy',traits:['metal']}));
   if(ordinary[0]?.formula!=='1d6'||metal[0]?.formula!=='1d'+m[3]||metal[0]?.type!=='electricity')throw Error('Incorrect elemental die');
   const marker=recipient.conditions.find(c=>c.propertyRuneGrant);if(marker?.durationRounds!==10||marker.expiresOnId!==caster.id||marker.weaponId!==item.id)throw Error('Incorrect grant ownership or expiry');
   if(JSON.stringify(projectTemporaryPropertyRunes({...recipient,conditions:[]}).weapons)!==JSON.stringify(ally.weapons))throw Error('Rune survives removal');
   accepted++;
  }catch(error){failures.push(tradition+' R'+rank+' '+mode+': '+String(error));}
 }
 return {trials,accepted,disrupted:0,gaps:[],failures};
}

/** Shared turn-boundary effects: every source rank and tradition, graded
 * duration, actual movement receipts, temporary item lifecycle, end-turn
 * weapon history and target choice. Source values independently read below. */
export function checkTurnBoundarySpellEntry(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const failures:string[]=[];let trials=0,accepted=0;const sys=doc.system,kind=entry.actions[0].effects[0].type;
 const geometry={encounter:{id:'turn-spell-fuzz',name:'Fuzz',gridWidth:30,gridHeight:30,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-boundary',defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
 const run=(label:string,fn:()=>void)=>{trials++;try{fn();accepted++;}catch(error){failures.push(label+': '+String(error));}};
 const check=(ok:unknown,message:string)=>{if(!ok)throw Error(message);};
 const setup=(rank:number,tradition:SpellEntry['tradition'])=>{
  const spell=resolveSpellEntry(doc.name,rank,tradition,rank*2-1),w=weapon({id:'boundary-weapon',name:'Longsword',group:'sword',damageType:'slashing'}),other=weapon({id:'other-weapon',name:'Dagger',group:'knife',damageType:'piercing'});
  const owner=person({id:geometry.turnOwnerId,side:'pc',level:rank*2-1,freeHands:2,initiative:30,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'int',attackBonus:20,spellDC:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]} as SpellcasterProfile]});
  const ally=person({id:'boundary-ally',side:'pc',x:1,initiative:20,weapons:[w,other],heldWeaponHands:{[w.id]:1,[other.id]:1},freeHands:0});
  const foe=person({id:'boundary-enemy',side:'enemy',x:2,initiative:10});
  const option=buildCastOptions(owner).find(o=>o.spell.publishedSpellSourceId===entry.sourceId);if(!option)throw Error('Missing cast option');
  const req=(targetId:string,choice?:string)=>compiledEffectSpellRequest('boundary:'+doc.name+':'+rank,{actorId:owner.id,optionKey:option.key,rank,actionCost:kind==='spell.renewable-shield'?1:2,...(choice===undefined?{}:{programChoice:choice})},targetId);
  const cast=(actors:Combatant[],targetId:string,random:number,choice?:string)=>{const snap=initialCombatantSnapshot(actors),r=executeCompiledEffectSpell(snap,req(targetId,choice),snap.revision,geometry,{next:()=>random});if(r.status!=='completed')throw Error('Cast '+r.status+' '+JSON.stringify('issues'in r?r.issues:[]));return r.snapshot.state;};
  return {owner,ally,foe,w,other,req,cast};
 };
 const end=(state:Combatant[],id:string,round=1)=>{
  const snap=initialCombatantSnapshot(state),g={turnOwnerId:id,round,encounterId:geometry.encounter.id,sizeGeometry:{encounter:geometry.encounter,tileMap:geometry.tileMap},auraGeometry:{encounter:geometry.encounter,lightSources:[],darknessZones:[]}} as NativeTurnGeometry;
  return {result:executeEndTurn(snap,endTurnRequest('boundary:end:'+id+':'+round,id),g,snap.revision,{next:()=>0}),g};
 };
 for(const tradition of sys.traits.traditions as SpellEntry['tradition'][]){
  for(let rank=sys.level.value;rank<=10;rank++){
   if(rank===10){run(tradition+' R10 unauthorized slot',()=>{
    const {owner,ally,foe,req,w}=setup(rank,tradition),snap=initialCombatantSnapshot([owner,ally,foe]),target=kind==='spell.action-obligation'?foe.id:kind==='spell.renewable-shield'?owner.id:ally.id;
    const r=executeCompiledEffectSpell(snap,req(target,kind==='spell.weapon-end-turn-damage'?w.id:undefined),snap.revision,geometry,{next:()=>.5});
    check(r.status==='rejected'&&JSON.stringify(r.snapshot.state)===JSON.stringify(snap.state),'Unauthorized rank-ten cast changed state');
   });continue;}
   if(kind==='spell.action-obligation'){
    for(const [natural,rounds] of [[1,4],[10,2],[15,1],[20,0]])for(const move of ['none','step','stride','fly','swim'])run(tradition+' R'+rank+' '+natural+' '+move,()=>{
     const {owner,foe,cast}=setup(rank,tradition),state=cast([owner,foe],foe.id,(natural-0.5)/20);
     check(state[0].actionsRemaining===1&&state[1].currentHp===foe.currentHp,'Cast debit or immediate damage');
     const marker=state[1].conditions.find(c=>c.actionObligation);check((marker?.durationRounds??0)===rounds,'Wrong save duration');
     let next=state;if(move!=='none'&&rounds){
      const water=move==='swim'?new Map([2,3].map(x=>[x+',0',{x,y:0,terrain:'water' as const}])):geometry.tileMap;
      const snap=initialCombatantSnapshot(state.map(c=>c.id===foe.id?{...c,alternateSpeeds:{fly:25,swim:25}}:c)),moved=executeBasicAction(snap,moveRequest('boundary:move',foe.id,move as 'step'|'stride'|'fly'|'swim',3,0),snap.revision,{encounter:geometry.encounter,tileMap:water,strike:{...geometry,tileMap:water,turnOwnerId:foe.id},...(move==='swim'?{delegatedSwimActorId:foe.id}:{})});
      check(moved.state.find(a=>a.id===foe.id)?.x===3,'Native movement did not execute');next=moved.state;
      check(!!next.find(a=>a.id===foe.id)?.conditions.find(c=>c.actionObligation)?.actionObligation?.fulfilled===(['stride','fly','swim'].includes(move)),'Wrong activity receipt');
     }
     const {result}=end(next,foe.id);if(result.status!=='completed')throw Error('Turn end '+result.status+' '+JSON.stringify('issues'in result?result.issues:[]));
     const recipient=result.snapshot.state.find(a=>a.id===foe.id)!;
     check(recipient.currentHp===foe.currentHp-(rounds&&!['stride','fly','swim'].includes(move)?rank*2:0),'Incorrect recurring damage');
     check((recipient.conditions.find(c=>c.actionObligation)?.durationRounds??0)===Math.max(0,rounds-1),'Wrong recipient-end expiry');
    });
   }else if(kind==='spell.renewable-shield'){
    run(tradition+' R'+rank,()=>{
     const {owner,foe,req,cast}=setup(rank,tradition),state=cast([owner,foe],owner.id,.5),a=state[0],hard=3+3*Math.floor((rank-1)/2),mark=a.conditions.find(c=>c.renewableShield);
     check(a.actionsRemaining===2&&a.freeHands===1&&a.shield?.hardness===hard&&a.shield?.currentHp===1&&a.shield?.brokenThreshold===0&&a.shield.acBonus===2&&a.hasShieldBlock&&!!mark&&a.conditions.some(c=>c.name==='Shield Raised'),'Incorrect shield creation');
     check(shieldBlockHardness(a,{damageType:'piercing'})===hard+2&&shieldBlockHardness(a,{damageType:'slashing'})===hard+2&&shieldBlockHardness(a,{damageType:'bludgeoning'})===hard,'Wrong contextual hardness');
     const bad=initialCombatantSnapshot([{...owner,freeHands:0},foe]);check(executeCompiledEffectSpell(bad,req(owner.id),bad.revision,geometry,{next:()=>.5}).status==='rejected','Cast with occupied hands did not refuse');
     const blade=weapon({id:'shield-test-blade',name:'Longsword',group:'sword',damageType:'slashing',attackBonus:30,damageDice:4,damageDie:8,damageBonus:8});
     const striker={...foe,x:1,weapons:[blade],heldWeaponHands:{[blade.id]:1},freeHands:1},shielded={...a,reactionAvailable:true};
     const strike=initialCombatantSnapshot([shielded,striker]),blow=strikeRequest('boundary:shield-block',striker.id,shielded.id,blade.id),g={encounter:geometry.encounter,tileMap:geometry.tileMap,strike:{...geometry,turnOwnerId:striker.id}};
     const hit=dispatchCombatAction(strike,blow,strike.revision,g,{next:()=>.9});
     const pending=hit.snapshot.pending,choice=pending?.choices.find(c=>c.actionId==='reaction:shield-block');
     check(!!pending&&!!choice,'Shield Block not offered for physical Strike');
     const blocked=resumeCombatAction(hit.snapshot,{id:'boundary:block',transactionId:blow.id,windowId:pending!.windowId,choiceId:choice!.id},hit.snapshot.revision,g,{next:()=>.9});
     const unblocked=resumeCombatAction(hit.snapshot,{id:'boundary:decline',transactionId:blow.id,windowId:pending!.windowId,choiceId:null},hit.snapshot.revision,g,{next:()=>.9});
     check(!blocked.snapshot.pending&&!unblocked.snapshot.pending,'Shield Block did not settle');
     const broken=reconcileCreatedShield(blocked.snapshot.state.find(c=>c.id===a.id)!);
     check(broken.currentHp===unblocked.snapshot.state.find(c=>c.id===a.id)!.currentHp+hard+2&&!broken.reactionAvailable,'Shield Block did not prevent contextual Hardness or spend reaction');
     check(!broken.shield&&broken.freeHands===2&&!broken.hasShieldBlock,'Broken shield did not free hand/grant');
     // One owner start/end pair authorizes the next Sustain only.
     const before=initialCombatantSnapshot([broken,foe]).state;
     const first=tickConditionDurations(before,[owner.id],'end').combatants,second=tickConditionDurations(first,[owner.id],'start').combatants;
     const renewed=planSustainCondition(second.map(c=>c.id===owner.id?{...c,actionsRemaining:3}:c),owner.id,owner.id,owner.id,'Renewable Shield',mark!.applicationId);
     check(renewed?.[0].shield?.hardness===hard&&renewed[0].freeHands===1&&renewed[0].actionsRemaining===2&&renewed[0].conditions.some(c=>c.name==='Shield Raised'),'Sustain did not recreate and raise');
     const expired=tickConditionDurations(second,[owner.id],'end').combatants.map(reconcileCreatedShield);
     check(!expired[0].shield&&!expired[0].conditions.some(c=>c.renewableShield),'Unrenewed spell persisted');
    });
   }else if(kind==='spell.weapon-end-turn-damage'){
    for(const count of [0,1,4,5,'real'] as const)run(tradition+' R'+rank+' hits '+count,()=>{
     const {owner,ally,foe,w,other,cast}=setup(rank,tradition),turnId=JSON.stringify([1,ally.id]),prior={id:'prior',turnId,weaponId:w.id,targetId:foe.id,outcome:'success' as const};
     const state=cast([owner,{...ally,weaponAttemptsThisTurn:[prior]},foe],ally.id,.5,w.id);
     check(state[0].actionsRemaining===1&&state[1].conditions.some(c=>c.weaponEndTurnDamage&&c.weaponId===w.id),'Weapon marker/debit missing');
     let acted=state;
     if(count==='real'){
      const snap=initialCombatantSnapshot(state),req=strikeRequest('boundary:actual-weapon-strike',ally.id,foe.id,w.id),g={encounter:geometry.encounter,tileMap:geometry.tileMap,strike:{...geometry,turnOwnerId:ally.id}};
      const r=dispatchCombatAction(snap,req,snap.revision,g,{next:()=>.9});
      check(!r.snapshot.pending&&r.snapshot.state.find(c=>c.id===foe.id)!.currentHp<foe.currentHp,'Actual Strike did not hit');
      acted=r.snapshot.state;
     }
     const attempts=[prior,...Array.from({length:typeof count==='number'?count:0},(_,i)=>({...prior,id:'new:'+i})),{...prior,id:'miss',outcome:'failure' as const},{...prior,id:'other',weaponId:other.id},{...prior,id:'reaction',turnId:'off-turn'}];
     const {result,g}=end(count==='real'?acted:[state[0],{...state[1],weaponAttemptsThisTurn:attempts},state[2]],ally.id);
     let done=result;
     if(result.status==='pending'){
      const chosen=result.snapshot.pending?.choices.find(c=>c.decisionTargetId===foe.id);
      if(!chosen)throw Error('No adjacent choice');done=resumeEndTurn(result.snapshot,{id:'choose',transactionId:result.snapshot.pending!.request.id,windowId:result.snapshot.pending!.windowId,choiceId:chosen.id},g,result.snapshot.revision,{next:()=>0});
     }
     if(done.status!=='completed')throw Error('End turn '+done.status+' '+JSON.stringify('issues'in done?done.issues:[]));
     check(done.snapshot.state.find(a=>a.id===foe.id)!.currentHp===acted.find(c=>c.id===foe.id)!.currentHp-Math.min(count==='real'?1:count,4)*Math.ceil(rank/2),'Incorrect capped sonic damage');
     check(done.snapshot.state.find(a=>a.id===owner.id)!.currentHp===owner.currentHp,'Wrong recipient');
    });
   }
  }
 }
 return {trials,accepted,disrupted:0,gaps:[],failures};
}

/** An optional cancellation must survive a declined roll and acquire immunity
 * only on an accepted roll. Compare the actual dice and resource receipts. */
export function checkMisfortuneCancellationEntry(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const failures:string[]=[];let trials=0,accepted=0;
 const sys=doc.system,rounds=Number(/^(\d+) minute$/.exec(sys.duration.value)?.[1])*10,immunity=Number(/temporarily immune to <em>[^<]+<\/em> for (\d+) minutes/.exec(sys.description.value)?.[1])*10;
 const geometry={encounter:{id:'fortune-fuzz',name:'Fuzz',gridWidth:30,gridHeight:30,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-fortune',defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
 const check=(ok:unknown,message:string)=>{if(!ok)throw Error(message);};
 for(const tradition of sys.traits.traditions as SpellEntry['tradition'][])for(let rank=1;rank<=10;rank++)for(const answer of ['yes','no','no-misfortune','expired','other-fortune']){
  trials++;
  try{
   const level=rank*2-1,spell=resolveSpellEntry(doc.name,0,tradition,level),w=weapon({id:'fortune-weapon',name:'Longsword',group:'sword',damageType:'slashing'}),actor=person({id:geometry.turnOwnerId,side:'pc',level,freeHands:1,reactionAvailable:true,weapons:[w],heldWeaponHands:{[w.id]:1},spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:20,spellDC:25,slotsMax:{},slotsUsed:{},spells:[spell]} as SpellcasterProfile]}),enemy=person({id:'fortune-foe',side:'enemy',x:1});
   const option=buildCastOptions(actor).find(o=>o.spell.publishedSpellSourceId===entry.sourceId);if(!option)throw Error('Missing cast option');
   const castReq=(id:string)=>compiledEffectSpellRequest(id,{actorId:actor.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},actor.id);
   const snap=initialCombatantSnapshot([actor,enemy]),cast=executeCompiledEffectSpell(snap,castReq('fortune:cast'),snap.revision,geometry,{next:()=>.5});
   if(cast.status!=='completed')throw Error('Cast '+cast.status+' '+JSON.stringify('issues'in cast?cast.issues:[]));
   const caster=cast.snapshot.state[0];
   check(caster.actionsRemaining===1&&caster.conditions.some(c=>c.name==='Misfortune Cancellation'&&c.durationRounds===rounds&&c.value===immunity)&&!caster.conditions.some(c=>c.name==='Misfortune Cancellation Immunity'),'Incorrect grant or cast debit');
   const aged=answer==='expired'?Array.from({length:rounds}).reduce<Combatant[]>((a)=>tickConditionDurations(a,[caster.id],'start').combatants,[caster,enemy])[0]:caster;
   const before=initialCombatantSnapshot([{...aged,conditions:[...aged.conditions,...(answer==='no-misfortune'?[]:[{name:'Ill Omen' as const,value:1}]),...(answer==='other-fortune'?[{name:'Sure Strike' as const}]:[])]},enemy]);
   const req=strikeRequest('fortune:strike',actor.id,enemy.id,w.id),g={encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry};
   let draws=0;const rng={next:()=>draws++===0?.8:0};
   const hit=dispatchCombatAction(before,req,before.revision,g,rng),pending=hit.snapshot.pending,choice=pending?.choices.find(c=>c.actionId==='fortune:cancel-misfortune');
   check(!!choice===(answer==='yes'||answer==='no'),'Wrong optional choice eligibility');
   const finished=choice?resumeCombatAction(JSON.parse(JSON.stringify(hit.snapshot)),{id:'fortune:answer',transactionId:req.id,windowId:pending!.windowId,choiceId:answer==='yes'?choice.id:null},hit.snapshot.revision,g,rng):hit;
   check(!finished.snapshot.pending,'Strike did not settle');
   const after=finished.snapshot.state[0],roll=finished.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.after'&&e.data.kind==='attack');
   check(roll?.data.natural===(answer==='no'||answer==='expired'?1:17),'Wrong fortune/misfortune die');
   check(after.reactionAvailable&&after.actionsRemaining===0&&!after.conditions.some(c=>c.name==='Misfortune Cancellation Active'),'Fortune spent reaction or left active marker');
   check(after.conditions.some(c=>c.name==='Misfortune Cancellation')===(answer!=='yes'&&answer!=='expired'),'Grant was incorrectly consumed');
   check(after.conditions.some(c=>c.name==='Misfortune Cancellation Immunity'&&c.durationRounds===immunity)===(answer==='yes'),'Immunity must follow acceptance only');
   if(answer==='yes'){
    const retry=initialCombatantSnapshot([{...after,actionsRemaining:3},finished.snapshot.state[1]]),again=executeCompiledEffectSpell(retry,castReq('fortune:recast'),retry.revision,geometry,{next:()=>.5});
    check(again.status==='rejected'&&JSON.stringify(again.snapshot.state)===JSON.stringify(retry.state),'Immune recast changed state');
   }
   if(answer==='yes'||answer==='no'){
    const attack=resolveSpellEntry(tradition==='divine'?'Divine Lance':'Phase Bolt',0,tradition,level),magic={...caster,actionsRemaining:3,conditions:[...caster.conditions,{name:'Ill Omen' as const,value:1}],spellcasters:[{...caster.spellcasters![0],spells:[spell,attack]}]},magicSnap=initialCombatantSnapshot([magic,enemy]),option=buildCastOptions(magic).find(o=>o.spell.name===attack.name);
    if(!option)throw Error('Missing spell attack option');
    const magReq=compiledEffectSpellRequest('fortune:spell-attack',{actorId:magic.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},enemy.id);
    let draws=0;const rng={next:()=>draws++===0?.8:0},hit=executeCompiledEffectSpell(magicSnap,magReq,magicSnap.revision,geometry,rng);
    if(hit.status!=='pending')throw Error('Spell attack did not offer fortune: '+hit.status+' '+JSON.stringify('issues'in hit?hit.issues:[]));
    const choice=hit.snapshot.pending?.choices.find(c=>c.actionId==='fortune:cancel-misfortune');if(!choice)throw Error('No optional spell attack cancellation');
    const done=resumeCompiledEffectSpell(JSON.parse(JSON.stringify(hit.snapshot)),{id:'fortune:spell-answer',transactionId:magReq.id,windowId:hit.snapshot.pending!.windowId,choiceId:answer==='yes'?choice.id:null},hit.snapshot.revision,geometry,rng);
    if(done.status!=='completed')throw Error('Spell attack did not complete '+done.status);
    const after=done.snapshot.state[0],roll=done.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.after'&&e.data.kind==='attack');
    check(roll?.data.natural===(answer==='yes'?17:1)&&after.attacksThisTurn===1&&after.actionsRemaining===1&&after.reactionAvailable,'Spell attack fortune or debit mismatch');
    check(after.conditions.some(c=>c.name==='Misfortune Cancellation Immunity')===(answer==='yes')&&after.conditions.some(c=>c.name==='Misfortune Cancellation')===(answer==='no')&&!after.conditions.some(c=>c.name==='Misfortune Cancellation Active'),'Spell attack grant settlement mismatch');
   }
   accepted++;
  }catch(e){failures.push(tradition+' R'+rank+' '+answer+': '+String(e));}
 }
 return {trials,accepted,disrupted:0,gaps:[],failures};
}
