// A spell that leaves an affliction on whoever fails its save. The affliction is
// printed whole after the results; its stages are read by the grammar that reads
// poisons. What is left is an ordinary spell with one save, for entry-spell-save.
import type {Json} from '../src/lib/rules/core/contracts';
import {parseStages} from './entry-affliction-grammar.mjs';
import type {LinkedSource} from './entry-linked-effect';

export interface SpellAffliction {
 readonly name:string;readonly kind:'poison'|'disease';readonly traits:readonly string[];readonly level:number;
 readonly save:'fortitude'|'will';readonly maximumSeconds?:number;readonly stages:Json;
 /** While its bleeding lasts, sickened stays at 1 or more. */readonly bleedHoldsSickened?:true;
 readonly immune?:{readonly traits:readonly string[];readonly creatures:readonly string[]};
 /** How long a critical success keeps the creature from catching it. */readonly immuneSeconds?:number;
}
export interface AfflictingSpell {readonly affliction:SpellAffliction;/** Damage dealt whatever the save. */readonly first?:{readonly formula:string;readonly type:string};/** What no stage plays. */readonly unplayed?:readonly string[];/** The spell without either. */readonly spell:LinkedSource}
const words=(html:string)=>html.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/’/g,"'").replace(/\s+/g,' ').trim();
const lengths:Readonly<Record<string,number>>={round:6,minute:60,hour:3600,day:86400,week:604800};
const slug=(s:string)=>s.toLowerCase();
/** Undefined when the spell prints no affliction; `refused` when it says more than this reads. */
export function readSpellAffliction(spell:LinkedSource):AfflictingSpell|{refused:string}|undefined{
 const {system}=spell,html=String(system.description?.value??''),all=html.split(/(?<=<\/p>)|<hr\s*\/?>/).map(p=>p.trim()).filter(Boolean);
 if(!all.some(p=>/^<p><strong>Stage 1<\/strong>/.test(p)))return;
 const stageAt=all.findIndex(p=>/^<p><strong>Stage 1<\/strong>/.test(p)),stages=all.slice(stageAt).findIndex(p=>!/^<p><strong>Stage \d<\/strong>/.test(p)),end=stages<0?all.length:stageAt+stages;
 // "Goblin Pox (disease) Level 1; ...", with the level and longest duration in it or in paragraphs of their own.
 let from=stageAt-1;
 while(from>0&&/^<p><strong>(?:Level|Maximum Duration)<\/strong>/.test(all[from]))from--;
 const head=words(all.slice(from,stageAt).join(' ')),title=/^([A-Z][A-Za-z' ]+?) \(([a-z, ]+)\)(?: Level (\d+)(?:; (.+?))?)?(?: Maximum Duration (\d+) (round|minute)s)?$/.exec(head);
 if(!title)return {refused:'affliction heading: '+head};
 const [,name,listed,level,rule,most,unit]=title,traits=listed.split(', '),kind=traits.find(t=>t==='poison'||t==='disease') as SpellAffliction['kind']|undefined;
 const later:string[]=[],read=parseStages(all.slice(stageAt,end).map(words).join(' '),later),save=system.defense?.save?.statistic;
 if(!kind||!read||save!=='fortitude'&&save!=='will'||kind==='poison'&&!most)return {refused:'affliction stages'};
 const immune=/^Creatures that have the ([a-z]+) trait(?: and ([a-z ]+)s)? are immune$/.exec(rule??''),holds=rule==="A creature can't reduce its sickened value below 1 while it's taking persistent bleed damage from "+slug(name);
 if(rule&&!immune&&!holds)return {refused:'affliction rule: '+rule};
 let immuneSeconds:number|undefined,first:AfflictingSpell['first'],lost='';
 const told=new Set<string>(),rest=[...all.slice(0,from),...all.slice(end)].flatMap(p=>{
  const said=words(p),degree=/^(Critical Success|Success|Failure|Critical Failure) /.exec(said)?.[1],strong=(text:string)=>'<p><strong>'+degree+'</strong> '+text+'</p>';
  const caught=/^(?:Critical )?Failure The (target|creature) is afflicted with (?:the )?(.+?) at stage ([12])\.?$/.exec(said);
  if(caught){
   if(slug(caught[2])!==slug(name)||caught[3]!==(degree==='Failure'?'1':'2'))lost=said;
   told.add(degree!);return [strong('The '+caught[1]+' is unaffected.')];
  }
  const spared=/^Critical Success The (target|creature) is unaffected and is immune to (.+) for (\d+) (hour|day|week)s?\.$/.exec(said);
  if(spared){
   if(slug(spared[2])!==slug(name))lost=said;
   immuneSeconds=Number(spared[3])*lengths[spared[4]];return [strong('The '+spared[1]+' is unaffected.')];
  }
  if(degree)return [p];
  // Organized-play notes settle questions, and this one is answered by the traits as printed.
  if(/^PFS Note: The poison inflicted by this spell has the incapacitation trait, but the spell itself does not\./.test(said)&&traits.includes('incapacitation')&&!system.traits.value.includes('incapacitation'))return [];
  return [p.replace(/You deal (\d+d\d+) ([a-z]+) damage to the touched creature and afflict it with ([A-Za-z' ]+)\. /,(whole,formula,type,called)=>{if(slug(called)!==slug(name))return whole;first={formula,type};return '';})
   .replace(/\bin the area of the (?:burst|cone|line|emanation)\b/g,'in the area')];
 });
 if(lost||told.size!==2)return {refused:'affliction results: '+lost};
 const own=Object.entries((system.damage??{}) as Record<string,{formula:string;type:string}>).filter(([,p])=>!(p.formula===first?.formula&&p.type===first.type));
 if(first&&own.length===Object.keys(system.damage).length)return {refused:'affliction damage'};
 // "Success The target takes 1d4 poison damage", and no other result deals any.
 const once=rest.findIndex(p=>/^<p><strong>Success<\/strong>/.test(p)),dealt=/^Success The (target|creature) takes (?:@Damage\[)?(\d+d\d+)(?:\[| )([a-z]+)(?:\]\])? damage\.$/.exec(words(rest[once]??''));
 const damage=dealt?{success:{formula:dealt[2],type:dealt[3],category:null,kinds:['damage'],applyMod:false,materials:[]}}:Object.fromEntries(own);
 if(dealt){
  if(own.some(([,p])=>p.formula!==dealt[2]||p.type!==dealt[3])||own.length>1)return {refused:'affliction damage'};
  rest[once]='<p><strong>Success</strong> The '+dealt[1]+' takes full damage.</p>';
  rest.unshift(system.area?'<p>Each creature in the area takes @Damage['+dealt[2]+'['+dealt[3]+']] damage.</p>':'<p>The target takes @Damage['+dealt[2]+'['+dealt[3]+']] damage.</p>');
 }
 const affliction:SpellAffliction={name,kind,traits,level:Number(level??2*system.level.value-1),save,...(most?{maximumSeconds:Number(most)*lengths[unit]}:{}),stages:read as unknown as Json,...(holds?{bleedHoldsSickened:true}:{}),
  ...(immune?{immune:{traits:[immune[1]],creatures:immune[2]?[immune[2]]:[]}}:{}),...(immuneSeconds?{immuneSeconds}:{})};
 // A disease is the affliction itself, which is read above.
 return {affliction,...(first?{first}:{}),...(later.length?{unplayed:later}:{}),spell:{...spell,system:{...system,traits:{...system.traits,value:system.traits.value.filter((t:string)=>t!=='disease')},damage,description:{...system.description,value:rest.join('')}}}};
}
