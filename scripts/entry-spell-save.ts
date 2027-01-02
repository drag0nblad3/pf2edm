// A spell that is one save against its target or area. Its text is restated in
// the wording the shared creature save reader knows, at every rank it can be
// cast at, so spells and creature abilities have one grammar for damage,
// conditions, movement and immunity by degree of success.
import type {Json} from '../src/lib/rules/core/contracts';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import {DAMAGE_TYPES,readSaveActivity,SAVE_TRAITS} from './extract-prose-ir.mjs';
import type {LinkedSource} from './entry-linked-effect';
import {literalModifier} from './literal-passive-rules.mjs';

interface Damage {readonly formula:string;readonly type:string;readonly category:string|null;readonly kinds:readonly string[];readonly applyMod?:boolean;readonly materials?:readonly string[]}
interface Heightening {readonly type:'interval'|'fixed';readonly interval?:number;readonly area?:number;readonly damage?:Readonly<Record<string,string>>;readonly levels?:Readonly<Record<string,Readonly<Record<string,any>>>>}
/** When a penalty ends: after a number of rounds, or at one turn's edge, or once the spell is no longer sustained, after this many rounds at most. */
export type PenaltyEnd={readonly rounds:number}|{readonly sustained:number}|{readonly turn:'origin-end'|'recipient-start'};
/** A penalty or weakness one degree of the save leaves behind. */
export type SavePenalty={readonly until:PenaltyEnd}&({readonly kind:'modifier';readonly selector:string;readonly type:'status'|'circumstance';readonly value:number}|{readonly kind:'weakness';readonly damageType:string;/** A number, or a share of the caster's level. */readonly value:number|LevelShare});
export type LevelShare='level'|'half-level';
/** One part of the damage, dealt to everyone or only to creatures of one kind. */
export interface SpellDamage {readonly formula:string;readonly type:string;readonly recipientTrait?:string;/** It counts as this material against weaknesses and resistances. */readonly material?:'silver'}
/** Temporary Hit Points for the caster: as much as the target took of one type of damage, or dice for each living creature in the area. */
export type CasterGain={readonly rounds:number}&({readonly damageType:string}|{readonly formula:string;readonly per:'living'});
export interface SpellSaveRank {/** Conditions of a degree that the creature ends with an Interact. */readonly interacts?:Readonly<Record<string,readonly string[]>>;readonly penalties?:Readonly<Record<string,readonly SavePenalty[]>>;/** Conditions of a degree that an Escape against the spell DC ends. */readonly escapes?:Readonly<Record<string,readonly string[]>>;readonly rank:number;readonly damage:readonly SpellDamage[];readonly sizeFt?:number;readonly targets?:number;readonly outcomes:Json}
export interface SpellSave {
 readonly save:'fortitude'|'reflex'|'will';readonly basic:boolean;/** Whoever is in the area takes the damage in full, without a save. */readonly automatic?:true;
 readonly target:{readonly kind:'creature';readonly rangeFt:number}|{readonly kind:'area';readonly shape:'burst'|'cone'|'line'|'emanation';readonly rangeFt:number;/** A cylinder: how tall it stands. */readonly heightFt?:number;/** A 5-foot cube (single square). */readonly square?:true};
 /** Some result moves creatures toward the center of the area. */readonly draws?:true;
 /** What the caster gains from it. */ readonly gain?:CasterGain;/** Creatures with this trait are left out. */readonly spares?:string;/** Traits it has beside those of the spell. */readonly effectTraits?:readonly string[];
 readonly saveModifiers?:readonly {readonly type:'status'|'circumstance'|'item';readonly value:number;readonly whenAny:readonly string[]}[];
 readonly hostileOnly?:true;readonly livingOnly?:true;readonly undeadOnly?:true;readonly groundedOnly?:true;readonly requiresPerceivingOrigin?:true;readonly immunity?:Json;readonly ranks:readonly SpellSaveRank[];
}
/** Traits that need nothing beyond what the shared spell save already does. */
const plainTraits=new Set(['curse','misfortune','cursebound','illusion','cantrip','focus','cleric','druid','sorcerer','bard','witch','wizard','oracle','psychic','champion','monk','ranger','magus','animist','necromancer','dream','plant','fungus','sanctified','prediction','scrying','subtle','spellshape','detection','teleportation','morph','death','disease','fire','rage','linguistic','contingency','structure','extradimensional','shadow','olfactory','amp','healing','aura','revelation','move','chronomancy','domain']);
const refusedTraits=new Set(['attack','hex','composition','polymorph','summon','ritual','extradimensional','contingency','healing','teleportation','aura','spellshape','move','scrying','amp','structure','disease','prediction','cursebound']);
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
export function atRank(text:string,rank:number):string{
 return text.replace(/@Damage\[((?:[^[\]]|\[[^[\]]*\])*)\]/g,(all,body:string)=>'@Damage['+body.replace(/\((?:[^()]|\([^()]*\))*\)(?=d\d|\[)/g,part=>{
  const value=resolveFoundryFormula(part,{'item:level':rank,'item:rank':rank});
  return value.ok?String(value.value):part;
 })+']');
}
const plainText=(html:string)=>html.replace(/<\/p>|<br\s*\/?>|<hr\s*\/?>|<\/li>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').split('\n').map(s=>s.trim()).filter(Boolean);
/** Words with which a sentence would do something. Without them, a sentence
 * before the result only tells what the magic looks like. */
const mechanics=/\d|@|\[\[|\b(?:if|unless|immun\w*|choos\w*|chosen|choice|terrain|bonus|penalt\w+|speeds?|temporar\w+|hit points?|heal\w*|can['’]t|cannot|can|may|must|only|gains?|loses?|save|attempts?|until|turns?|rounds?|minutes?|actions?|reactions?|fly|teleport\w*|unattended|objects?|obscur\w+|lights?|except|instead|spaces?|squares?|ends?|duration|living|undead|damage|resist\w*|weakness|extinguish\w*|adjacent|feet|foot|heal\w*|move[sd]?|conceal\w*|when\w*|while|first|subsequent\w*|each|every|all|other than|disbelieve|counteract\w*|dispel\w*|willing|size|incorporeal|summon\w*|control\w*|drop\w*|knock\w*|push\w*|pull\w*|effects? (?!of)|worse|better|degree)\b/i;
export const story=(sentence:string)=>!mechanics.test(sentence);
const clean=(tale:string)=>story(tale.replace(/\b(?:each|all) (?:nearby )?(?:creatures?|enem(?:y|ies)|foes?)(?: in the area)?\b/i,''));
const ACT='(?:@UUID\\[[^\\]]*\\.Escape\\](?:\\{[^}]*\\})?|\\[\\[\\/act escape\\]\\](?:\\{[^}]*\\})?)';
/** One result in the words the readers below know. `lasts` is the spell's own length. */
function plainer(line:string,lasts:string|undefined):string{
 return line.replace(/^((?:Critical )?(?:Success|Failure)) As a failure\b/,'$1 As failure')
  // "Is held by the iron maiden for 1 round or until it uses an Interact action to get out, whichever comes first."
  .replace(/ by the [a-z ]+(?= for \d+ (?:round|minute))/,'').replace(/ \(the DC is your spell DC\)/,'').replace(/, whichever comes first(?=\.)/,'')
  .replace(/, and (feels [^.@]*)\. The (?:target|creature) also (?:becomes|is) /,(all,tale)=>story(tale)?' and becomes ':all)
  .replace(new RegExp(', but it can attempt to '+ACT+' with an Escape DC equal to your spell DC\\.$'),all=>lasts?' for '+lasts+' or until it Escapes.':all)
  .replace(/^((?:Critical )?(?:Success|Failure) The (?:target|creature) (?:is|becomes) @UUID\[[^\]]+\.((?!Stunned|Frightened|Sickened|Drained|Doomed|Fatigued|Prone)[A-Za-z-]+)\](?:\{[^}]*\})?)\.$/,(_,body)=>lasts?body+' for '+lasts+'.':body+'.');
}
/** Who, how much and against which save, in one sentence of a spell. */
function clause(sentence:string):{damage?:string;save?:string;who?:string}|undefined{
 const D='@Damage\\[((?:[^[\\]]|\\[[^\\]]*\\])*)\\](?: damage)?',S='(basic )?(Fortitude|Reflex|Will) (?:save|saving throw)',
  tail='(?:[,;]? ?\\(?(?:(?:with|and must attempt|and attempts?|and can attempt|depending on|based on|modified by) )?(?:an? |its |their |the results? of (?:its|their|an?) )?'+S+'\\)?)?',
  who='(?:(?:to )?((?:[Ee]ach|[Aa]ll|[Aa]ny|[Tt]errestrial)?(?: ?(?:living|undead))? ?(?:creatures?|enem(?:y|ies)|foes?)) (?:(?:in|within|caught in) the (?:affected )?(?:area|cone|line|burst|emanation)(?: and on solid ground)?|within an? \\d+-foot (?:burst|cone|line|emanation)|along the line(?: and on solid ground)?)|(?:to )?(?:the|your) (?:target|creature)|Creatures|it|them)?';
 const whose=(said?:string)=>said?{who:'each '+(/living/i.test(said)?'living ':/undead/i.test(said)?'undead ':'')+(/enem|foe/i.test(said)?'enemy':'creature')+(ground.test(sentence)?' on the ground':'')}:{},ground=/ and on solid ground\b|\bterrestrial creatures\b/i;
 const kind=(basic?:string,name?:string)=>name?{save:name.toLowerCase()+(basic?' basic':'')}:{};
 const said=sentence.trim().replace(/, and the (?:target|creature) must attempt /,' and must attempt ').replace(/ and other effects(?=, depending on )/,'').replace(/ and attempting to ([^.@]+)(?=\.$)/,(all,tale)=>story(tale)?'':all).replace(/ from ([^.@]+)(?=\.$)/,(all,tale)=>story(tale)?'':all).replace(/; they must each (attempt an? [^.]+)\.$/,' and must $1.').replace(/, with the following (?:results|effects)\.$/,'.').replace(/ and becomes (?:frightened|sickened|stunned|clumsy|enfeebled|stupefied|slowed|dazzled|blinded|deafened|fascinated|drained|doomed|confused|paralyzed|prone|off-guard)(?=\.$)/,'');
 // "You ..., dealing 6d6 fire damage to creatures in the area (basic Reflex save)."
 let m=new RegExp('^(.+?)(?:,? (?:and )?|,? (?:which|that) )(dealing|deals?|takes?|taking) '+D+' ?'+who+tail+'\\.$','i').exec(said);
 const lone=new RegExp('^'+who+'$','i'),subject=m&&(lone.exec(m[1])??lone.exec(m[1].replace(/^.+?(?:, |: )(?:and )?/,'')));
 if(m&&(subject||/^deal/i.test(m[2])&&clean(m[1])||/^deal/i.test(m[2])&&/^(?:you|it|this(?: spell)?|the spell)$/i.test(m[1])))return {damage:m[3],...whose(m[4]??subject?.[1]),...kind(m[5],m[6])};
 // "... penetrates the minds of all enemies in the area."
 if(/\b(?:each|all) (?:enem|foe)/i.test(said)&&said!==said.replace(/\b(?:each|all) (?:enem(?:y|ies)|foes?) in the area\b/i,'')&&clean(said))return whose('enemy');
 m=new RegExp('^'+who+' (?:must (?:each )?(?:attempt|make)|attempts?) an? '+S+'( to avoid [^.]+)?\\.$','i').exec(said);
 if(m&&(!m[4]||story(m[4])))return {...whose(m[1]),...kind(m[2],m[3])};
 m=new RegExp('^(?:The )?(?:effects?|results?|outcome) (?:is|are|depends?) (?:determined by|based on|on) (?:the (?:target|creature)[\'’]s|its|their|the result of (?:the target[\'’]s|its|their)|a|each creature[\'’]s) '+S+'\\.$','i').exec(said);
 if(m)return kind(m[1],m[2]);
 // "You sap the target's strength, depending on its Fortitude save."
 m=new RegExp('^(.+?), (?:depending on|based on) (?:its|their|the target[\'’]s|a) '+S+'\\.$','i').exec(said);
 if(m&&story(m[1]))return kind(m[2],m[3]);
}
const sentenceEnd=/(?<=[.!?])\s+(?=[A-Z@(])/;
/** A sentence as the reviewed corrections quote it. */
const labelled=(sentence:string)=>sentence.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).trim();
const DEGREE_KEYS:Readonly<Record<string,string>>={'Critical Success':'criticalSuccess',Success:'success',Failure:'failure','Critical Failure':'criticalFailure'};
const degree=/^(?:Critical Success|Success|Failure|Critical Failure) /;

const raising=new Set(['the','initial','persistent','additional','damage','increases','increase','by','and','each','dealt','to','target','creatures','spell','spell’s','type','of','on','a','success','failure','critical','or','a','creature','takes','against','undead','living']);
const counts=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
/** How much each rank-based formula in the text rises between two ranks. */
function formulaSteps(told:string,from:number,to:number):string[]{
 const at=(rank:number)=>[...atRank(told,rank).matchAll(/@Damage\[\(?(\d+)\)?(d\d+)?\[/g)].map(m=>[Number(m[1]),m[2]??''] as const),low=at(from),high=at(to);
 return low.length===high.length?low.flatMap(([n,die],i)=>high[i][1]===die&&high[i][0]>n?[high[i][0]-n+die]:[]):[];
}
/** Heightened lines the numbers above already carry. Others end the ranks. */
function heightenedBy(line:string,height:Heightening|undefined,base:number,told:string):{upTo:number;targets?:readonly [number,number];targetEvery?:{readonly every:number;readonly by:number};wider?:{readonly every:number;readonly by:number}}|undefined{
 const m=/^Heightened \((?:\+(\d+)|(\d+)(?:st|nd|rd|th))\) (.+?)\.?$/.exec(line);
 if(!m)return;
 const every=m[1]?Number(m[1]):undefined,at=m[2]?Number(m[2]):undefined,upTo=at?at-1:base+every!-1;
 const said=m[3].replace(/@Damage\[([^[\]]+)\[[^\]]*\][^\]]*\](?:\{[^}]*\})?/g,'$1').replace(/ \(or \d+d\d+ [^)]+\)/,''),
  // Damage the text itself states by rank rises by the difference between two casts.
  stepped=every!==undefined?formulaSteps(told,base,base+every):[],known=every!==undefined?height?.type==='interval'?height.interval===every:stepped.length>0:height?.type==='fixed'&&!!height.levels?.[at!];
 const targets=/^(?:You|The spell) can target up to (\d+|[a-z]+) creatures$/.exec(said),most=Number(targets?.[1])||counts.indexOf(targets?.[1]??'');
 if(most>1&&at!==undefined)return {upTo:10,targets:[at,most]};
 const extraTargets=/^(?:You|The spell) can target (\d+|[a-z]+) additional creatures?$/.exec(said),moreBy=Number(extraTargets?.[1])||counts.indexOf(extraTargets?.[1]??'');
 if(moreBy>0&&every!==undefined)return {upTo:10,targetEvery:{every,by:moreBy}};
 if(!known)return {upTo};
 const step=every!==undefined?height?.damage:undefined,amounts=new Set([...Object.values(step??{}).filter(v=>v&&v!=='0'),...stepped]);
 // "The piercing damage increases by 2d4, and the persistent bleed damage by 1."
 const raise=new Set<string>(said.match(/\d+(?:d\d+)?(?:\+\d+)?/g)??[]);
 // "... and the area increases by 5 feet", which the data gives as its area.
 const wide=every!==undefined&&height?.area?/^(.*?)(?:,? and )?the (?:radius of the spell['’]s )?area increases by (\d+) feet(?: \(to an? [^()]*\))?$/i.exec(said):undefined;
 if(wide&&Number(wide[2])===height!.area&&!/\barea\b/.test(wide[1])){
  const rest=wide[1]?heightenedBy('Heightened (+'+every+') '+wide[1]+'.',{...height!,area:0},base,told):amounts.size?undefined:{upTo:10};
  return rest?.upTo===10&&!rest.targets?{upTo:10,wider:{every:every!,by:height!.area}}:{upTo};
 }
 const words=said.toLowerCase().replace(/[\d+,.]|(?<=\d)d(?=\d)/g,' ').split(/\s+/).filter(Boolean);
 if(amounts.size&&!height?.area&&/\bdamage\b/.test(said)&&/\bincreases? (?:the damage )?by\b/i.test(said)&&words.every(w=>raising.has(w)||DAMAGE_TYPES.has(w))&&raise.size===amounts.size&&[...raise].every(v=>amounts.has(v)))return {upTo:10};
 return {upTo};
}
const spelled=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

/** What a penalty is to, as spells print it, by the name the rules program gives
 * it, with the statistic Foundry's own rule names. */
const penalized:readonly [RegExp,string,string][]=[
 [/^(?:(?:all )?(?:its|their) )?speeds$/i,'all Speeds','all-speeds'],[/^(?:its|their) speed$/i,'Speed','land-speed'],[/^ac$/i,'AC','ac'],
 [/^(?:attacks|attack rolls)$/i,'attack rolls','attack'],[/^damage rolls$/i,'damage rolls','damage'],[/^perception(?: checks)?$/i,'Perception checks','perception'],
 [/^will (?:saves|saving throws)$/i,'Will saves','will'],[/^reflex (?:saves|saving throws)$/i,'Reflex saves','reflex'],[/^fortitude (?:saves|saving throws)$/i,'Fortitude saves','fortitude'],
 [/^(?:saves|saving throws|all saves|all saving throws)$/i,'saving throws','saving-throw'],[/^skill checks$/i,'skill checks','skill-check'],
];
/** Every check and DC the game rolls against or for a creature by a statistic of its own. */
const ALL_CHECKS='AC and attack rolls and saving throws and skill checks and Perception checks';
/** Damage only some creatures in the area take beside everyone's: "creatures with the holy trait take an additional 10 spirit damage", "plus an additional 8d4 void damage to living creatures". */
const extra=/(?:; creatures with the (\w+) trait take|, plus) an additional @Damage\[((?:[^[\]]|\[[^\]]*\])*)\](?: damage)?(?: to (undead|living) creatures)?(?=\.)| ?The \w+ deals an additional @Damage\[((?:[^[\]]|\[[^\]]*\])*)\](?: damage)? to creatures with the (\w+) trait in the area\./;
/** A hold with a length that an Escape also ends. */
const heldFor=/\b(?:is|becomes) (?:@UUID\[[^\]]*\.(Immobilized|Grabbed|Restrained)\](?:\{[^}]*\})?|(immobilized)) for \d+ (?:round|minute)s?( or until (?:it|they) (?:Escapes?|@UUID\[[^\]]*\.Escape\](?:\{[^}]*\})?|\[\[\/act escape\]\](?:\{[^}]*\})?))/;
/** A condition that an Interact of the creature ends. */
const cleared=/ or until (?:it|they) uses? an Interact action to ([^.@]+)(?=\.$)| until they Interact to ([^.@]+)(?=\.$)/;
const spans:Readonly<Record<string,number>>={round:1,minute:10};
const until="(?: (for (\\d+) (round|minute)s?|until the (?:start|beginning|end) of (?:your|its|their|the caster’s) next turn|while it['’]s [a-z-]+))?";
function endOf(said:string|undefined,count:string|undefined,unit:string|undefined,own:PenaltyEnd|undefined,conditionEnd:PenaltyEnd|undefined):PenaltyEnd|undefined{
 if(!said)return own;
 if(count&&unit)return {rounds:Number(count)*spans[unit]};
 if(said.startsWith('while'))return conditionEnd;
 const start=/(?:start|beginning) of/.test(said),mine=/(?:your|caster’s) next turn/.test(said);
 // A round that ends as the caster's next turn starts is one round.
 return start?mine?{rounds:1}:{turn:'recipient-start'}:mine?{turn:'origin-end'}:undefined;
}
/** Take the penalties out of one degree's words. Undefined when a penalty is
 * said in a way this file does not read. */
function takePenalties(line:string,own:PenaltyEnd|undefined):{line:string;penalties:SavePenalty[]}|undefined{
 const penalties:SavePenalty[]=[];
 let lost=false;
 const holds=/\buntil the start of (?:your|the caster’s) next turn\b/.test(line)?{rounds:1}:own;
 const lead='(?:,? (?:and|but) (?:the (?:target|creature) |it )?(?:also )?(?:(?:takes|has|gains) )?| (?:also )?(?:takes|has|gains) )';
 // "is clumsy 1 and takes a –10-foot penalty for 1 minute": the one length is of both.
 const both=(said:string|undefined,at:number)=>said&&/ (?:is|becomes) (?!unaffected)(?:(?! for \d| until |[.;]).)*$/.test(line.slice(0,at).replace(/@UUID\[[^\]]*\]/g,'@'))?' '+said:'';
 let left=line.replace(new RegExp(lead+'an? [–-](\\d+)(?:-foot)? (status|circumstance) penalty to (its checks and DCs|[A-Za-z ]+?)'+until+'(?=[.,;]| and )','g'),(all,n,type,to,said,count,unit,at)=>{
  const end=endOf(said,count,unit,own,holds),names=String(to).replace(/^its checks and DCs$/,ALL_CHECKS).split(/,? and |, /).map(t=>penalized.find(([words])=>words.test(t.trim()))?.[1]);
  if(!end||names.includes(undefined)){lost=true;return all;}
  penalties.push(...names.map(selector=>({kind:'modifier' as const,selector:selector!,type,value:-Number(n),until:end})));return both(said,at);
 }).replace(new RegExp(lead+'weakness (?:(\\d+) to ([a-z]+)|to ([a-z]+) (\\d+))'+until+'(?=[.,;]| and )','g'),(all,n,to,to2,n2,said,count,unit,at)=>{
  const end=endOf(said,count,unit,own,holds),damageType=to??to2;
  if(!end||!DAMAGE_TYPES.has(damageType)){lost=true;return all;}
  penalties.push({kind:'weakness',damageType,value:Number(n??n2),until:end});return both(said,at);
 });
 // "Gains a weakness to spirit damage equal to half your level."
 left=left.replace(new RegExp(lead+'a weakness to ([a-z]+) damage equal to (half )?your level'+until+'(?: as ([^.,;@\\d]+))?(?=[.,;]| and )','g'),(all,damageType,half,said,count,unit,tale,at)=>{
  const end=endOf(said,count,unit,own,holds);
  if(!end||!DAMAGE_TYPES.has(damageType)||tale&&!story(tale)){lost=true;return all;}
  penalties.push({kind:'weakness',damageType,value:half?'half-level':'level',until:end});return both(said,at);
 });
 const lockSpeeds=/ During this time, it can['’]t benefit from bonuses to its Speeds or take other penalties to its Speeds\./;
 if(lockSpeeds.test(left)){
  const speedPen=penalties.find(p=>p.kind==='modifier'&&p.selector==='all Speeds'&&p.value<0);
  if(speedPen){left=left.replace(lockSpeeds,'');(speedPen as {lockSpeeds?:true}).lockSpeeds=true;}
  else lost=true;
 }
 if(lost)return;
 left=left.replace(/^((?:Critical )?(?:Success|Failure) (?:The (?:target|creature)|It))\.$/,'$1 is unaffected.').replace(/^((?:Critical )?(?:Success|Failure) The (?:target|creature)) and (?=(?:is|becomes) )/,'$1 ');
 return {line:left,penalties};
}
/** Whether Foundry's linked effects say the same as the penalties read from
 * the words: each of their numbers is one the words give, at the same rank. */
function sameAsLinked(effects:readonly LinkedSource[],told:readonly SavePenalty[],rank:number):boolean{
 for(const {system} of effects)for(const rule of (system.rules??[]) as Record<string,any>[]){
  if(rule.key==='ChoiceSet'||rule.key==='GrantItem'||rule.key==='AdjustModifier')continue;
  const flag=/^@item\.flags\.system\.rulesSelections\.(\w+)$/.exec(String(rule.value))?.[1],set=flag&&(system.rules as Record<string,any>[]).find(r=>r.key==='ChoiceSet'&&r.flag===flag);
  const values:unknown[]=set?set.choices.map((c:{value:unknown})=>c.value):[rule.value];
  for(const raw of values){
   const value=typeof raw==='string'?resolveFoundryFormula(raw,{'item:level':rank,'item:rank':rank}):undefined,n=typeof raw==='number'?raw:value?.ok?value.value:undefined;
   const share=raw==='@item.origin.level'?'level':raw==='(@item.origin.level / 2)'?'half-level':undefined;
   if(n===undefined&&!share)return false;
   if(rule.key==='Weakness'){if(![rule.type].flat().every(t=>told.some(p=>p.kind==='weakness'&&p.damageType===t&&p.value===(share??n))))return false;}
   else if(rule.key==='FlatModifier'){
    const known=literalModifier({...Object.fromEntries(Object.entries(rule).filter(([k])=>k!=='predicate')),value:n},undefined,['attack']);
    if(!known||![rule.selector].flat().every(to=>told.some(p=>p.kind==='modifier'&&p.type===rule.type&&p.value===n&&penalized.some(([,name,statistic])=>name===p.selector&&(statistic===to||to==='attack-roll'&&statistic==='attack')))))return false;
   }else return false;
  }
 }
 return true;
}
/** "As failure, but the target takes double damage" repeats the other degree. */
function repeated(line:string,said:ReadonlyMap<string,string>):string{
 const same=/^((?:Critical )?(?:Success|Failure)) As (success|failure)\.$/i.exec(line),copy=same&&said.get(same[2].toLowerCase());
 if(copy)return same![1]+' '+copy;
 const whole=/^((?:Critical )?(?:Success|Failure)) As (success|failure|critical failure), but the weakness is equal to your level\.$/i.exec(line),half=whole&&said.get(whole[2].toLowerCase());
 if(half?.includes(' equal to half your level'))return whole![1]+' '+half.replace(' equal to half your level',' equal to your level');
 // The other result with its weakness doubled, or with one more condition.
 const twice=/^((?:Critical )?(?:Success|Failure)) As (success|failure), (?:but|except) the weakness is doubled\.$/i.exec(line),once=twice&&said.get(twice[2].toLowerCase());
 if(once&&/\bweakness \d+ to /.test(once))return twice![1]+' '+once.replace(/\bweakness (\d+) to /,(_,n)=>'weakness '+2*Number(n)+' to ');
 const more=/^((?:Critical )?(?:Success|Failure)) As (success|failure), and the creature becomes ([^.]+(?:\.\w[^.]*)*)\.$/i.exec(line),less=more&&said.get(more[2].toLowerCase());
 if(less&&/\bgains weakness [^.]*\.$/.test(less))return more![1]+' '+less.replace(/ (gains weakness )/,' is '+more![3]+' and $1');
 const m=/^((?:Critical )?(?:Success|Failure)) As (success|failure|critical failure), (?:but|except) (?:that )?(?:the (?:target|creature)|it) takes double damage\.$/i.exec(line),also=/^((?:Critical )?(?:Success|Failure)) As (success|failure|critical failure), (?:but|except|and) ((?:the (?:target|creature)|it) also (?:takes|has|gains) .+)$/i.exec(line),from=m&&said.get(m[2].toLowerCase());
 const worse=/^((?:Critical )?(?:Success|Failure)) As (failure), but (?:the (?:target|creature)|it) takes double damage and is ([^.]+(?:\.\w[^.]*)*)\.$/i.exec(line),base=worse&&said.get('failure');
 if(base&&/\btakes full damage and is [^,]+\.$/.test(base))return worse![1]+' '+base.replace('takes full damage','takes double damage').replace(/\.$/,' and '+worse![3]+'.');
 return from&&/\btakes full damage\b/.test(from)?m![1]+' '+from.replace(/\btakes full damage\b/,'takes double damage'):also&&said.get(also[2].toLowerCase())?also[1]+' '+said.get(also[2].toLowerCase())!.replace(/\.$/,'')+', and '+also[3]:line;
}

/** "1d4 persistent fire damage" in the text whose rise only a Heightened line
 * tells: the data of such a spell leaves its persistent damage out. */
function saidPersistent(told:readonly string[],rises:readonly string[],data:Readonly<Record<string,Damage>>|undefined):{part:Damage;more:string}|undefined{
 if(Object.values(data??{}).some(p=>p.category==='persistent'||p.type==='bleed'))return;
 const tags=[...told.join('\n').matchAll(/@Damage\[(\d+d\d+)\[persistent,([a-z]+)\]\]/g)],more=/\bpersistent (?:([a-z]+) )?damage(?: a creature takes)?(?: on a (?:critical )?failure)? increases by (\d+d\d+)\b/.exec(rises.join('\n'));
 if(tags.length!==1||!more||more[1]&&more[1]!==tags[0][2])return;
 return {part:{formula:tags[0][1],type:tags[0][2],category:'persistent',kinds:['damage']},more:more[2]};
}
/** "... and the weakness on a critical failure increases by 1", taken out of a Heightened line. */
function weaknessStep(line:string):{line:string;every?:number;by?:number;/** Doubled results rise twice as fast. */multiplied?:true}{
 const alone=/^Heightened \(\+(\d+)\) The weakness gained on a success increases by (\d+)\.$/.exec(line);
 if(alone)return {line:'',every:Number(alone[1]),by:Number(alone[2]),multiplied:true};
 const plain=/^Heightened \(\+(\d+)\) The weakness increases by (\d+)\.$/.exec(line);
 if(plain)return {line:'',every:Number(plain[1]),by:Number(plain[2])};
 const m=/^(Heightened \(\+(\d+)\) .+?),? and (?:the )?weakness(?: to [a-z]+)?(?: on a critical failure)? increases by (\d+)\.$/.exec(line);
 return m?{line:m[1]+'.',every:Number(m[2]),by:Number(m[3])}:{line};
}
/** Whether the spell's own rules all wait for an effect that something else
 * gives, as Heaven's Thunder changes a monk's qi spells. */
function onlyElsewhere(rules:readonly Record<string,any>[]=[]):boolean{
 const [first,...rest]=rules;
 return !first||first.key==='RollOption'&&first.predicate?.length===1&&/^self:effect:/.test(String(first.predicate[0]))&&rest.every(r=>r.predicate?.length===1&&r.predicate[0]===first.option);
}
/** Conditions that end on their own, however long the spell lasts. */
const recovers=new Set(['Frightened','Stunned','Prone','Sickened','Drained','Doomed']);
/** The most rounds a sustained spell can last. Without a length of its own that is 10 minutes. */
const longest:Readonly<Record<string,number>>={'':100,'1 minute':10,'10 minutes':100};
interface Sustained {readonly told:string[];/** What each degree leaves on the creature, until the caster stops sustaining or for the length it states. */readonly conditions:ReadonlyMap<string,readonly Record<string,unknown>[]>}
/** The results of a sustained spell. What has no length of its own is taken out of the words, for
 * the ordinary reader to read the rest, and a degree that repeats a failure has the words of one. */
function readSustained(lines:readonly string[],reviewed:readonly string[],sustainRounds:number):Sustained{
 const said=new Map<string,string>(),conditions=new Map<string,Record<string,unknown>[]>(),manip=new Set<string>(),held={durationRounds:2,sustainRounds,expiresOn:'caster',expiresAt:'end'};
 const manipTurnStart=/ The [a-z ]+ is so involved that it has the manipulate trait\. This triggers reactions based on the manipulate trait at the start of the (?:target|creature)['’]s turn\.$/;
 const told=lines.map(line=>{
  const label=degree.exec(line)?.[0].trim();
  if(!label)return line;
  let body=line.slice(label.length+1).split(sentenceEnd).filter(s=>!reviewed.includes(labelled(s))).join(' ').replace(/ The spell can['’]t be sustained\.$/,'');
  if(manipTurnStart.test(body)){manip.add(label);body=body.replace(manipTurnStart,'');}
  const found:Record<string,unknown>[]=[],failure=said.get('Failure')?.replace(/^The (?:target|creature) (.+)\.$/,'$1');
  // "Can't use actions or reactions for 1 round. It then takes the effects of a failure."
  const helpless=/^(The (?:target|creature) .+?) and can['’]t use actions or reactions for 1 round\. It then takes the effects of a failure\.$/.exec(body),more=/^As failure, plus the (?:target|creature) is so [^@]*? that it['’]s (@UUID\[[^\]]*\](?:\{[^}]*\})?) with you\.$/.exec(body),knocked=/^As failure, but [^@.]*? also knocks the (?:target|creature) (@UUID\[[^\]]*\.Prone\])\.$/.exec(body);
  if(failure&&helpless){body=helpless[1]+' and '+failure+'.';found.push({name:'Stunned',durationRounds:1,expiresOn:'caster',expiresAt:'start'});}
  else if(failure&&more){body='The target is '+more[1]+' and '+failure+'.';if(manip.has('Failure'))manip.add(label);}
  else if(failure&&knocked)body='The target falls '+knocked[1]+' and '+failure+'.';
  body=body.replace(/^(The (?:target|creature)) [^@.]*? so [^@.]*? that it (?=can['’]t use reactions and is )/,'$1 ').replace(/ is encumbered(?= and | for |\.)/,' is @UUID[Compendium.pf2e.conditionitems.Item.Encumbered]');
  said.set(label,body);
  const one=/ until the end of your next turn\.$/.test(body)?{durationRounds:1,expiresOn:'caster',expiresAt:'end'}:held;
  body=body.replace(/(?: and)? is @UUID\[Compendium\.pf2e\.conditionitems\.Item\.([\w-]+)\](?:\{\w+ (\d)\})?(?: for (?:(\d+) rounds?|the duration of the spell))?(?= and |\.)/g,(all,name,value,rounds)=>{if(recovers.has(name))return all;found.push({name,...(value?{value:Number(value)}:{}),...(rounds?{durationRounds:Number(rounds),expiresOn:'caster',expiresAt:'start'}:one),...(name==='Slowed'&&manip.has(label)?{triggersManipulateOnTurnStart:true}:{})});return '';})
   .replace(/(?:(?:^| )It| and|) can['’]t use reactions(?= and |\.)/,()=>{found.push({name:'No Reactions',...one});return '';}).replace(/^(?:The (?:target|creature)(?: is plagued with [^@.\d]*)?)?\.+$/,'The target is unaffected.').replace(/^(The (?:target|creature)) and /,'$1 ');
  if(found.length)conditions.set(DEGREE_KEYS[label],found);
  return label+' '+body;
 });
 return {told,conditions};
}
/** A cylinder is a burst that says how tall it is, in a line of its own or behind its range. */
export function asBurst(spell:LinkedSource):LinkedSource{
 const {system}=spell,area=system.area as {type:string;value:number}|null;
 if(area?.type!=='cylinder')return spell;
 const size=area.value+'-foot radius, (\\d+)-foot[- ]tall cylinder',html=String(system.description?.value??''),range=String(system.range?.value??'');
 const own=new RegExp('<p><strong>Area</strong> '+size+'</p>').exec(html),behind=new RegExp('^(\\d+ feet); '+size+'$').exec(range),heightFt=Number(own?.[1]??behind?.[2]);
 return !heightFt||own&&behind?spell:{...spell,system:{...system,area:{type:'burst',value:area.value,heightFt},...(behind?{range:{...system.range,value:behind[1]}}:{}),...(own?{description:{...system.description,value:html.replace(own[0],'')}}:{})}};
}
/** The spell as one save at every rank the text settles, or why not. */
export function readSpellSave(printed:LinkedSource,flavor:readonly string[]=[],left:readonly string[]=[],effects:readonly LinkedSource[]=[],met:boolean|'held'=false):{data:SpellSave;unplayed:readonly string[]}|{refused:string}{
 const spell=asBurst(printed),{system}=spell,
  // A save the data calls basic though the spell deals no damage has results of its own.
  save=system.defense?.save&&{...system.defense.save,basic:system.defense.save.basic&&Object.keys(system.damage??{}).length>0},traits:readonly string[]=system.traits?.value??[],height=(system.heightening&&{...system.heightening}) as {-readonly [K in keyof Heightening]:Heightening[K]}|undefined;
 if(!save)return {refused:'no save'};
 if(![1,2,3].includes(Number(system.time?.value)))return {refused:'cost'};
 if(system.publication?.remaster!==true)return {refused:'not a Remaster spell'};
 const sustained=system.duration?.sustained?longest[String(system.duration.value??'')]:undefined;
 if(system.duration?.sustained&&(!sustained||system.area))return {refused:'sustained'};
 if(system.requirements&&!left.some(l=>l.startsWith('Requirements: '))||system.ritual||system.counteraction&&!left.some(l=>/ counteract /.test(l))||!onlyElsewhere(system.rules)||Object.keys(system.overlays??{}).length||system.defense.passive)return {refused:'more than one save'};
 const odd=traits.find(t=>refusedTraits.has(t)||!SAVE_TRAITS.has(t)&&!plainTraits.has(t));
 if(odd)return {refused:'trait '+odd};
 const lasts=/^(1 round|\d+ rounds|1 minute)$/.exec(String(sustained?'':system.duration?.value??''))?.[1],length:PenaltyEnd|undefined=sustained?{sustained}:lasts?{rounds:Number(/\d+/.exec(lasts)![0])*(lasts.endsWith('minute')?10:1)}:undefined;
 if(system.duration?.value&&!lasts&&!sustained&&system.duration.value!=='varies')return {refused:'duration '+system.duration.value};
 const range=String(system.range?.value??'').trim(),feet=range==='touch'?5:Number(/^(\d+)(?: feet)?$/.exec(range)?.[1]),aim=String(system.target?.value??'').trim(),area=system.area as {type:string;value:number;details?:string;heightFt?:number}|null;
 let target:SpellSave['target'],living=false,most=1;
 if(area){
  const square=area.type==='cube'&&area.value===5;
  if(area.details&&area.details!==area.value+'-foot-radius '+area.type&&area.details!==area.value+'-foot-radius '+area.type+' centered on you'||aim||!square&&!['burst','cone','line','emanation'].includes(area.type)||(area.type==='burst'||square)!==!!feet||range&&area.type!=='burst'&&!square)return {refused:'area'};
  target={kind:'area',shape:(square?'burst':area.type) as 'burst',rangeFt:area.type==='burst'||square?feet:area.value,...(area.heightFt?{heightFt:area.heightFt}:{}),...(square?{square:true as const}:{})};
 }else{
  const who=/^(?:1|(\d+)|up to (\d+)) (living )?(?:creatures?|enem(?:y|ies))(?: with a land Speed greater than yours| that has a soul| with bones or a natural exoskeleton| or an undattended object of 2 Bulk or less)?$/.exec(aim);
  if(!who||!feet)return {refused:'target '+aim+' / '+range};
  living=!!who[3];most=Number(who[1]??who[2]??1);target={kind:'creature',rangeFt:feet};
 }
 const base=Number(system.level.value),lines=plainText(String(system.description?.value??'')),rises=lines.filter(l=>l.startsWith('Heightened (')),kept=sustained?readSustained(lines.filter(l=>!l.startsWith('Heightened (')),[...flavor,...left],sustained):undefined,told=kept?.told??lines.filter(l=>!l.startsWith('Heightened ('));
 // A death effect slays whom it takes to 0 Hit Points: the shared damage settlement does that for the trait.
 if(traits.includes('death'))for(const [i,l] of told.entries())told[i]=l.replace(/ If the target is reduced to 0 HP by this spell, [^.@\d]* kills it instantly\./,'');
 if(told.some(l=>/\bsustain/i.test(l))&&sustained)return {refused:'more than its length when sustained'};
 let gain:CasterGain|undefined,spares:string|undefined,requiresPerceivingOrigin=false;
 const effectTraits=new Set<string>();
 const lingering=saidPersistent(told,rises,system.damage);
 if(lingering&&height)height.damage={...height.damage,said:lingering.more};
 let last=10;
 const unplayed:string[]=[...(/with bones or a natural exoskeleton$/.test(aim)?['The game does not check that the target has bones or a natural exoskeleton.']:[]),...(traits.includes('morph')?['Conflicts with other morph effects are not checked.']:[]),...(told.some(l=>l.includes(' and unsecured objects in the area move'))?['Unsecured objects are not moved.']:[]),...(told.some(l=>l.includes('; unattended objects automatically fail'))?['Unattended objects are not damaged or moved.']:[]),...(told.some(l=>l.includes('penalty to its checks and DCs'))?['Its spell and class DCs are not lowered.']:[])],targetSteps:(readonly [number,number])[]=[];
 let weaker:{readonly every:number;readonly by:number;readonly multiplied?:true}|undefined,wider:{readonly every:number;readonly by:number}|undefined,targetEvery:{readonly every:number;readonly by:number}|undefined;
 for(const printed of rises){
  if(left.includes(labelled(printed)))continue;
  const {line,every,by,multiplied}=weaknessStep(printed);
  if(every&&by)weaker={every,by,...(multiplied?{multiplied}:{})};
  if(!line)continue;
  const activeTold=told.map(l=>l.split(sentenceEnd).filter(s=>!left.includes(labelled(s))).join(' ')).join('\n');
  const read=heightenedBy(line,height,base,activeTold);
  if(!read||read.upTo<base)return {refused:'heightening'};
  if(read.upTo<10){last=Math.min(last,read.upTo);unplayed.push(printed);}
  if(read.targets)targetSteps.push(read.targets);
  if(read.targetEvery)targetEvery=read.targetEvery;
  if(read.wider)wider=read.wider;
 }
 if(!rises.length&&height)return {refused:'heightening without text'};
 // Bleed is always persistent, however the data marks it.
 const parts=(Object.entries({...system.damage,...(lingering?{said:lingering.part}:{})}) as [string,Damage][]).map(([id,p])=>[id,p.type==='bleed'?{...p,category:'persistent'}:p] as const);
 const silver=parts.filter(([,p])=>p.materials?.length),counts=/ ?[A-Z][\w ]*['’]s (\w+) damage is silver damage for the purposes of weaknesses, resistances, and the like\./;
 if(silver.length&&(silver.length>1||silver[0][1].materials!.join()!=='silver'||counts.exec(told.join('\n'))?.[1]!==silver[0][1].type))return {refused:'damage of a material'};
 if(parts.some(([,p])=>p.applyMod||p.kinds?.length!==1||p.kinds[0]!=='damage'||p.category&&p.category!=='persistent'))return {refused:'damage'};
 // An area's damage is one shared roll, of at most three types.
 if(area&&new Set(parts.filter(([,p])=>!p.category).map(([,p])=>p.type)).size>3)return {refused:'four damage types in an area'};
 const ranks:SpellSaveRank[]=[];
 let shared:Omit<SpellSave,'ranks'>|undefined;
 for(let rank=base;rank<=last;rank++){
  const times=height?.type==='interval'?Math.floor((rank-base)/height.interval!):0,stated:string[]=[];
  let lost=false;
  const now=parts.map(([id,p])=>{const formula=raised(p.formula.replace(/\s/g,''),height?.damage?.[id],times);if(!formula)lost=true;return {...p,formula:formula??'',was:p.formula.replace(/\s/g,'')};});
  if(lost)return {refused:'damage heightening'};
  const spoken:{damage?:string;save?:string;who?:string}={};
  const sizeFt=area&&area.value+(wider?Math.floor((rank-base)/wider.every)*wider.by:0);
  let unclear=false,lostPenalty=false,only='';
  const added:SpellDamage[]=[],lasting:(readonly [string,Record<string,unknown>])[]=[],saveModifiers:{readonly type:'status'|'circumstance'|'item';readonly value:number;readonly whenAny:readonly string[]}[]=[];
  const penalties:Record<string,readonly SavePenalty[]>={},saidAt=new Map<string,string>(),escapes:Record<string,readonly string[]>={},interacts:Record<string,readonly string[]>={},persists:Record<string,.5|1|2>={},lone=now.length===1&&now[0].category==='persistent'&&!lingering?now[0]:undefined;
  const said=told.flatMap(line=>{
   // "On a critical failure, the target also gains weakness 1 to bludgeoning."
   const own:string[]=[],rest=line.split(sentenceEnd).filter(sentence=>{
    const m=/^On a (critical failure|failure|success), (the target|the creature|it) (also .+\.)$/i.exec(sentence),taken=m&&takePenalties('Failure The target '+m[3],length);
    if(!taken?.penalties.length||taken.line!=='Failure The target is unaffected.')return true;
    own.push(m![1]);penalties[DEGREE_KEYS[m![1].replace(/\b[a-z]/g,c=>c.toUpperCase())]]=taken.penalties;return false;
   });
   return own.length?rest.length?[rest.join(' ')]:[]:[line];
  });
  const text=said.flatMap(line=>{
   let s=atRank(silver.length?line.replace(counts,''):line,rank).replace(/\bthe beginning of (?=(?:its|their|your) next turn)/g,'the start of ');
   for(const p of now){
    const kind=(p.category?'persistent,':'')+p.type,plain=p.was+' '+(p.category?'persistent ':'')+p.type+' damage',tagged=new RegExp('@Damage\\['+spelled(p.was)+'\\['+kind+'\\][^\\]]*\\](?:\\{[^}]*\\})?');
    const put=(all:string)=>{stated.push(kind);return '@Damage['+p.formula+'['+kind+']]'+(all.endsWith(' damage')?' damage':'');};
    if(tagged.test(s))s=s.replace(tagged,put);else if(s.includes(plain))s=s.replace(plain,put);
   }
   for(let n=1;n<now.length+1;n++)s=s.replace(/(@Damage\[(?:[^[\]]|\[[^\]]*\])*)\](?: damage)? (?:plus|and) @Damage\[((?:[^[\]]|\[[^\]]*\])*)\]/,'$1,$2]');
   s=s.replace(extra,(_,holder,body,wearer,body2,traitWearer)=>{added.push(...(body??body2).split(/,(?=[^\]]*\[)/).map((part:string)=>{const [,formula,type]=/^([^[]+)\[(\w+)\]$/.exec(part)??[];return {formula,type,recipientTrait:holder??wearer??traitWearer};}));return '';});
   s=s.replace(/ You gain temporary Hit Points equal to the ([a-z]+) damage the target takes \(after applying resistances, weaknesses, and the like\)\. You lose any remaining temporary Hit Points after (\d+) (minute|round)s?\./,(all,type,n,unit)=>{if(!DAMAGE_TYPES.has(type)||area)return all;gain={damageType:type,rounds:Number(n)*spans[unit]};return '';})
    .replace(/ You gain (\d+d\d+) temporary Hit Points for every living creature in the (?:area|line|cone|burst|emanation)(?:, as ([^.@]*))?\. The temporary Hit Points last for (\d+) (minute|round)s?\./,(all,formula,tale,n,unit)=>{if(!area||tale&&!story(tale.replace(/\bdamaged\b/,'')))return all;gain={formula,per:'living',rounds:Number(n)*spans[unit]};return '';})
    // "All enemies within the area other than dragons ...; to these enemies, the spell is a fear effect."
    .replace(/\bAll enemies within the area other than ([a-z]+)s must attempt an? (\w+) save; to these enemies, ([\w' ]+) is an? ([a-z]+) effect\./,(all,kin,kind,name,trait)=>{if(name!==spell.name.toLowerCase()||!SAVE_TRAITS.has(trait))return all;spares=kin;effectTraits.add(trait);return 'All enemies in the area must attempt a '+kind+' save.';})
    .replace(/\bAll creatures in the area other than ([a-z]+)s must attempt an? (\w+) saving throw\./,(_,kin,kind)=>{spares=kin;return 'All creatures in the area must attempt a '+kind+' save.';})
    // The printed "circumstance bonus" of -1 is a penalty.
    .replace(/ A target wearing metal armor or made of metal takes a [–-](\d+) circumstance (?:bonus|penalty) to its save, and if damaged by the spell is @UUID\[[^\]]*\.(\w+)\]\{\w+ (\d+)\} for 1 round\./,(_,less,name,value)=>{
     saveModifiers.push({type:'circumstance',value:-Number(less),whenAny:['self:metal']});
     for(const d of ['criticalFailure','failure','success'])lasting.push([d,{name,value:Number(value),durationRounds:1,expiresOn:'caster',expiresAt:'start',ifDamaged:true,ifMetal:true}]);
     return '';
    })
    .replace(/; creatures with the ([a-z-]+) trait take a [–-](\d+) (circumstance|status|item) penalty to this save\./,(_,trait,n,kind)=>{saveModifiers.push({type:kind as 'status'|'circumstance'|'item',value:-Number(n),whenAny:['self:trait:'+trait]});return '.';});
   s=s.replace(/^An affected creature attempts /,'Each creature in the area attempts ').replace(/\b(Each creature) and object(?= in the area\b)/,'$1').replace(/; unattended objects automatically fail(?=\.)/,'')
    .replace(/\bCreatures(?: and objects)? that fail are also knocked back (\d+) feet \((\d+) feet on a critical failure\)\./,'Creatures that fail are pushed $1 feet (or $2 feet on a critical failure).')
    .replace(/\bAll creatures(?: and unsecured objects)? in the area move towards? the center, depending on their (\w+) saving throws\./,'All creatures in the area must attempt a $1 save.')
    .replace(/\b(half|full|double) the (?:[a-z]+ )?damage/g,'$1 damage').replace(/\byour next turn\b/g,'the caster’s next turn')
    .replace(/ (?:and|, and is|and is) immune to (?:this spell|the spell|[\w' ]+) for /,' and temporarily immune for ')
    .replace(/ is disoriented by [^.,@]+, becoming (?=@UUID)/,' becomes ');
   if(/^@UUID\[Compendium\.pf2e\.spell-effects\.Item\.[^\]]*\]$/.test(s))return [];
   s=s.replace(/\) and (?:are|become) (@UUID\[[^\]]+\](?:\{[^}]*\})?) on a (critical )?failure\./g,'). On a $2failure, the creature is $1.').replace(/; (on a (?:critical )?failure,)/,(_,on)=>'. O'+on.slice(1)).replace(/^(On a|If) /,'$1 ');
   s=s.replace(/ ?The target of this spell must be able to see, hear, or otherwise understand you\./,()=>{requiresPerceivingOrigin=true;return '';});
   if(traits.includes('auditory'))s=s.replace(/ (?:that|who) can hear(?: you)?(?= must)/,'');
   const reviewed=[...flavor,...left].map(c=>atRank(c,rank));
   const first=degree.exec(s)?.[0]??'',body=reviewed.filter(c=>c.startsWith('and ')).reduce((t,c)=>t.replace(', '+c,''),s.slice(first.length)).split(sentenceEnd).filter(sentence=>!reviewed.includes(labelled(sentence))).join(' ');
   if(!body)return [];
   s=first+body;
   // "Moves 5 feet toward the center"; "is drawn to the center of the whirlpool", from anywhere in it.
   if(area?.type==='burst'&&degree.test(s))s=s.replace(/ (?:moves|is drawn) (\d+) feet toward the center(?: of the \w+)?(?=\.)/,' is drawn $1 feet toward the center').replace(/ is drawn to the center(?: of the \w+)?(?=\.)/,' is drawn '+sizeFt+' feet toward the center');
   if(degree.test(s)){
    const label=degree.exec(s)![0].trim(),full=repeated(plainer(s,lasts),saidAt);
    s=plainer(s,lasts);
    saidAt.set(label.toLowerCase(),full.slice(label.length+1));
    const forever=/ and becomes @UUID\[[^\]]*\.(\w+)\] (?:permanently|by the \w+ for an unlimited duration)(?=\.)/.exec(s);
    if(forever){lasting.push([DEGREE_KEYS[label],{name:forever[1]}]);s=s.replace(forever[0],'');}
    const permPair=label==='Critical Failure'?/^As failure, but the (?:target|creature) is permanently (enfeebled|clumsy|stupefied|drained|doomed|frightened|sickened) (\d+) and @UUID\[[^\]]*\.(\w+)\]\{[^}]* (\d+)\}(?: \(although magic such as @UUID\[[^\]]*\] can remove these conditions\))?\.$/.exec(s.slice(label.length+1)):null;
    if(permPair){lasting.push([DEGREE_KEYS[label],{name:permPair[1][0].toUpperCase()+permPair[1].slice(1),value:Number(permPair[2])}],[DEGREE_KEYS[label],{name:permPair[3],value:Number(permPair[4])}]);s=label+' The target is unaffected.';}
    const silenced=/ and can['’]t cast divine spells for 1 round(?=\.)/.exec(s);
    if(silenced){lasting.push([DEGREE_KEYS[label],{name:'No Divine Spells',durationRounds:1,expiresOn:'caster',expiresAt:'start'}]);s=s.replace(silenced[0],'');}
    const cursed=/ (The first|Every) time during the duration that the (?:target|creature) attempts an attack roll or skill check, it must roll twice and use the worse result\.$/.exec(s);
    if(cursed&&lasts==='1 round'){lasting.push([DEGREE_KEYS[label],{name:'Ill Omen',value:cursed[1]==='Every'?2:1,durationRounds:1,expiresOn:'caster',expiresAt:'start'}]);s=s.replace(cursed[0],' The target is unaffected.');}
    // Damage that a critical failure alone deals: "As failure, plus the creature takes 1d6 bludgeoning damage."
    const alone=now.length===1&&!spoken.damage&&label==='Critical Failure'?/^As failure, plus the (?:target|creature) takes @Damage\[((?:[^[\]]|\[[^\]]*\])*)\](?: damage)?\.$/.exec(s.slice(label.length+1)):null,failed=alone&&/^The (?:target|creature) (.+)$/.exec(saidAt.get('failure')??'')?.[1];
    if(alone&&failed){only=alone[1];return [label+' The creature takes full damage and '+failed];}
    if(lone){
     // Persistent damage is all it deals: "takes half the persistent cold damage".
     const own=/^(.*?The (?:target|creature)) takes (half |the full |double )(?:the )?persistent ([a-z]+) damage(?:\.$| and (?=is |becomes ))/.exec(s),more=/ As failure, but double the persistent ([a-z]+) damage, and the (?:target|creature) is @UUID\[[^\]]*\.([\w-]+)\](?:\{[^}]*\})? for as long as it['’]s ([a-z]+)\.$/.exec(s),before=saidAt.get('failure');
     if(own?.[3]===lone.type){persists[DEGREE_KEYS[label]]=own[2]==='half '?.5:own[2]==='double '?2:1;s=/ damage\.$/.test(own[0])?own[1]+' is unaffected.':own[1]+' '+s.slice(own[0].length);saidAt.set(label.toLowerCase(),s.slice(label.length+1));}
     else if(more?.[1]===lone.type&&before){persists[DEGREE_KEYS[label]]=2;s=label+' '+before;lasting.push([DEGREE_KEYS[label],{name:more[2],expiresWhileCondition:more[3][0].toUpperCase()+more[3].slice(1)}]);}
     else if(!/ is unaffected\.$/.test(s))unclear=true;
    }
    const freed=cleared.exec(s);
    if(freed&&story((freed[1]??freed[2]).replace(/\bclear\b/,''))){
     const names=[...s.matchAll(/\.conditionitems\.Item\.([\w-]+)\]/g)].map(m=>m[1]);
     if(names.length!==1||freed[2]&&!lasts)unclear=true;
     interacts[DEGREE_KEYS[label]]=names;s=s.replace(freed[0],freed[2]?' for '+lasts:'');
    }
    const whole=lone||freed?s:full,held=heldFor.exec(whole);
    if(held){escapes[DEGREE_KEYS[label]]=[held[1]??'Immobilized'];s=whole.replace(held[3],'');}
    const taken=takePenalties(held?s:whole,length);
    if(!taken)lostPenalty=true;
    else if(taken.penalties.length){penalties[DEGREE_KEYS[label]]=taken.penalties;s=taken.line;}
    else if(/^As failure\.$/i.test(s.slice(label.length+1))||/^As failure/i.test(s.slice(label.length+1))&&/ takes double damage and is /.test(full))s=full;
   }
   if(degree.test(s))return [s.replace(/ for (?:the spell['’]s duration|the duration(?: of the spell)?)\b/g,lasts?' for '+lasts:'$&').replace(/\bThe (?:affected )?enemy\b/g,'The creature').replace(/, and it (?=falls|is|becomes)/g,' and ')
     // "The target takes no damage, with a brief sensation of pain"; "babbles incoherently and is stunned 1".
     .replace(/^((?:Critical )?(?:Success|Failure) The (?:target|creature) takes no damage), with ([^.]*)\.$/,(all,kept,tale)=>story(tale)?kept+'.':all).replace(/, with no save to end early\.$/,'.')
     .replace(/^((?:Critical )?(?:Success|Failure) The (?:target|creature)) (?!is |takes |falls |becomes )([^,.@]*?) and (?=(?:is|takes|falls|becomes) )/,(all,who,tale)=>story(tale)?who+' ':all)
     .replace(/; while it['’]s ([a-z-]+), it['’]s also ([^;]+)\.$/,' and $2 for as long as it\'s $1.').replace(/ until it['’]s no longer ([a-z-]+)\.$/,' for as long as it\'s $1.').replace(/, is (frightened|clumsy|enfeebled|stupefied|sickened|slowed|stunned|drained|doomed) (\d+), and is /g,(_,c,n)=>' and is @UUID[Compendium.pf2e.conditionitems.Item.'+c[0].toUpperCase()+c.slice(1)+']{'+c[0].toUpperCase()+c.slice(1)+' '+n+'} and is ').replace(/, is (@UUID\[[^\]]+\](?:\{[^}]*\})?), and is /g,' and is $1 and is ').replace(/\band is (dazzled|deafened|blinded|confused|paralyzed|prone|immobilized|grabbed|restrained|fascinated|fatigued|fleeing)(?= for |\.)/g,(_,c)=>'and is @UUID[Compendium.pf2e.conditionitems.Item.'+c[0].toUpperCase()+c.slice(1)+']').replace(/, (is @UUID[^,]*?) and is (.+ for as long as )/,' and $1 and is $2')];
   const kept=s.split(sentenceEnd).filter(sentence=>{
    const heard=clause(sentence);
    if(!heard){if(/^(?!On a |An? creature that |Creatures that ).*@Damage/.test(sentence))unclear=true;return !story(sentence);}
    if((['damage','save','who'] as const).some(k=>heard[k]!==undefined&&spoken[k]!==undefined&&spoken[k]!==heard[k]))unclear=true;
    Object.assign(spoken,heard);return false;
   });
   return kept.length?[kept.join(' ')]:[];
  });
  if(lone){if(spoken.damage!==lone.formula+'[persistent,'+lone.type+']')unclear=true;delete spoken.damage;}
  if(only){
   spoken.damage=only;
   for(const [i,l] of text.entries())if(degree.test(l)&&!l.startsWith('Critical Failure '))text[i]=l.replace(/ (The (?:target|creature)) (?=is (?!unaffected)|becomes |falls )/,' $1 takes no damage and ');
  }
  if(unclear)return {refused:'unread damage or save'};
  if(lostPenalty)return {refused:'unread penalty'};
  const least=Math.min(...Object.values(penalties).flat().flatMap(p=>p.kind==='weakness'&&typeof p.value==='number'?[p.value]:[]));
  if(weaker)for(const [d,list] of Object.entries(penalties))penalties[d]=list.map(p=>p.kind==='weakness'&&typeof p.value==='number'?{...p,value:p.value+(weaker!.multiplied?p.value/least:1)*weaker!.by*Math.floor((rank-base)/weaker!.every)}:p);
  const every=Object.values(penalties).flat();
  // Only an area met later settles where the caster's level is known.
  if(!met&&every.some(p=>typeof p.value!=='number'))return {refused:'a weakness by level'};
  if(every.length&&!sameAsLinked(effects,every,rank))return {refused:'penalties differ from the linked effect'};
  const own=save.statistic+(save.basic?' basic':'');
  // The save is part of the spell's data; the text need not repeat it.
  if(spoken.save!==undefined&&spoken.save!==own&&spoken.save+' basic'!==own)return {refused:'another save'};
  const undeadOnly=spoken.who==='each undead creature';
  const each=target.kind==='area'?(undeadOnly?'each creature':spoken.who??'each creature')+' in a @Template['+target.shape+'|distance:'+sizeFt+']'+(target.shape==='burst'?' within '+target.rangeFt+' feet':''):'a creature within '+target.rangeFt+' feet';
  const check='@Check['+save.statistic+'|dc:20'+(save.basic?'|basic':'')+']';
  // A burst's own distance is not one of its recipients.
  text.unshift(...(target.kind==='area'?[each[0].toUpperCase()+each.slice(1)+(spoken.damage?' takes @Damage['+spoken.damage+'] damage ('+check+' save).':' must attempt a '+check+' save.')]
   :['The magic reaches '+each+'. The target '+(spoken.damage?'takes @Damage['+spoken.damage+'] damage ('+check+' save).':'must attempt a '+check+' save.')]));
  const item={type:'action',name:spell.name,system:{actionType:{value:'action'},actions:{value:1},traits:{value:traits.filter(t=>SAVE_TRAITS.has(t))},description:{value:text.map(l=>'<p>'+l.replace(degree,m=>'<strong>'+m.trim()+'</strong> ')+'</p>').join('')}}};
  const read=readSaveActivity(item,undefined,[],!!kept?.conditions.size||every.length>0||lasting.length>0||met==='held') as {mechanics?:any;reason?:string;said?:string};
  if(!read.mechanics)return {refused:read.reason+(read.said?': '+read.said:'')};
  const {save:kind,target:at,damage,outcomes,immunity,hostileOnly,livingOnly,groundedOnly,magical:_m,dc:_d,actions:_a,traits:_t,frequency:_f,requiresVisualOrigin:_v,...rest}=read.mechanics;
  if(Object.keys(rest).length)return {refused:'recipients '+Object.keys(rest)};
  for(const [d,times] of Object.entries(persists))outcomes[d].persistent=[{formula:lone!.formula,type:lone!.type,...(times===1?{}:{persistentMultiplier:times})}];
  for(const [d,condition] of lasting)outcomes[d].conditions.push(condition);
  for(const [d,list] of kept?.conditions??[])outcomes[d].conditions.push(...list);
  if(kept&&![...kept.conditions.values()].flat().some(c=>c.sustainRounds)&&!every.some(p=>'sustained' in p.until))return {refused:'nothing to sustain'};
  if(every.some(p=>'sustained' in p.until&&p.kind!=='weakness'))return {refused:'a sustained penalty'};
  if(kind!==save.statistic)return {refused:'another save'};
  if(new Set(stated).size!==new Set(parts.map(([,p])=>(p.category?'persistent,':'')+p.type)).size)return {refused:'damage the text does not state'};
  void at;
  shared={save:kind,basic:!!save.basic,target,...(hostileOnly?{hostileOnly}:{}),...(living||livingOnly?{livingOnly:true}:{}),...(undeadOnly?{undeadOnly:true}:{}),...(groundedOnly?{groundedOnly:true}:{}),...(requiresPerceivingOrigin?{requiresPerceivingOrigin:true}:{}),...(gain?{gain}:{}),...(spares?{spares}:{}),...(effectTraits.size?{effectTraits:[...effectTraits]}:{}),...(saveModifiers.length?{saveModifiers}:{}),...(immunity?{immunity}:{}),...(shared?.draws||Object.values(outcomes as Record<string,{forcedMovement?:{center?:true}}>).some(o=>o.forcedMovement?.center)?{draws:true as const}:{})};
  const targets=(targetSteps.filter(([r])=>rank>=r).at(-1)?.[1]??most)+(targetEvery?Math.floor((rank-base)/targetEvery.every)*targetEvery.by:0);
  ranks.push({rank,damage:[...damage.map((p:SpellDamage)=>p.type===silver[0]?.[1].type?{...p,material:'silver' as const}:p),...added],...(sizeFt?{sizeFt}:{}),...(targets>1?{targets}:{}),outcomes,...(every.length?{penalties}:{}),...(Object.keys(escapes).length?{escapes}:{}),...(Object.keys(interacts).length?{interacts}:{})});
 }
 return shared?{data:{...shared,ranks},unplayed}:{refused:'no rank settled'};
}
