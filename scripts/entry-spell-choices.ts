// A spell whose caster chooses what it does as they cast it: a damage type from
// a list, or one of several named kinds that each have their own damage and
// their own worst result. Each choice is written out here as a spell of its own,
// so the readers of ordinary spells read it unchanged (entry-spell-casts.ts does
// the same for counts of actions). So is a spell that does more when something
// is so: there the game knows which of the two it is.
import type {LinkedSource} from './entry-linked-effect';

/** What the game knows of the caster or the target, and nobody chooses. */
export type DecidedBy='dealt-damage'|'target-casts-divine';
export interface SpellChoice {readonly key:string;readonly label:string;/** This one is used when the fact holds, the other when it does not. */readonly decidedBy?:DecidedBy}
export interface ChosenSpell {readonly choice:SpellChoice;readonly spell:LinkedSource;/** The linked effects with that choice made. */readonly effects:readonly LinkedSource[];/** What it says and the game does not do. */readonly unplayed?:string}
type Fields=Record<string,any>;
const named=(name:string):SpellChoice=>({key:name.toLowerCase().replace(/[^a-z]+/g,'-'),label:name[0].toUpperCase()+name.slice(1)});
const retold=(spell:LinkedSource,value:string,more:Fields={}):LinkedSource=>({...spell,system:{...spell.system,...more,description:{...spell.system.description,value}}});

/** "Choose one type of damage from the following list: acid, cold, or sonic." */
const listed=/ ?Choose one type of damage from the following list: ([a-z]+(?:, (?:or )?[a-z]+)+)\./;
/** The effect asks for the same choice, and has to know this one. */
function chosenEffect(effect:LinkedSource,type:string):LinkedSource|undefined{
 const rules=(effect.system.rules??[]) as Fields[],set=rules.find(r=>r.key==='ChoiceSet'&&r.choices?.some((c:Fields)=>c.value===type));
 if(!set?.flag)return;
 return {...effect,system:{...effect.system,rules:rules.map(r=>r.type==='{item|flags.system.rulesSelections.'+set.flag+'}'?{...r,type}:r)}};
}
function byType(spell:LinkedSource,html:string,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const list=listed.exec(html);
 if(!list)return;
 const types=list[1].split(/, (?:or )?/),told=html.replace(list[0],'');
 if(!told.includes(' the chosen damage type'))return {refused:'a chosen type nothing uses'};
 const casts=types.map(type=>({choice:named(type),spell:retold(spell,told.replaceAll(' the chosen damage type',' '+type)),effects:effects.map(e=>chosenEffect(e,type))}));
 return casts.some(c=>c.effects.includes(undefined))?{refused:'the effect lacks a choice'}:casts as ChosenSpell[];
}
/** "Cacti: Piercing damage, and (@item.level) bleed damage on a critical failure." */
const kind=/<li>\s*<strong>([A-Z][a-z]+)<\/strong> ([A-Z][a-z]+) damage, and (.+?) on a critical failure\.\s*<\/li>/g;
function byKind(spell:LinkedSource,html:string,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const list=/<ul>([\s\S]*)<\/ul>/.exec(html),amount=/ ?All creatures in the target area take (\d+d\d+) damage\. The type of damage depends on the type of (\w+) you choose to [^.]+\. On a critical failure, targets experience additional effects, also depending on what you choose to [^.]+\. The type of \2 and its effects are chosen when you Cast the Spell\./.exec(html);
 if(!list||!amount)return;
 const {system}=spell,kinds=[...list[1].matchAll(kind)],rise=/<strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+d\d+)((?:, and the persistent \w+ damage from \w+ increases by \d+)?)\./.exec(html);
 if(kinds.length<2||list[1].replace(kind,'').trim()||!rise||Object.keys(system.damage??{}).length||!system.defense?.save?.basic||system.heightening)return {refused:'unread choices'};
 // The data gives each kind its own damage and heightening, which have to be those of the text.
 const {overlays,...plain}=system as Fields,laid=(Object.values(overlays??{}) as Fields[]).map(o=>({name:/\(([A-Z][a-z]+)\)$/.exec(o.name)?.[1],damage:Object.values(o.system.damage??{}) as Fields[],height:o.system.heightening as Fields,only:Object.keys(o.system).every(k=>k==='damage'||k==='heightening')}));
 const agrees=(name:string,type:string)=>{const own=laid.filter(o=>o.name===name),[o]=own;return own.length===1&&o.only&&o.damage.length===1&&o.damage[0].formula===amount[1]&&o.damage[0].type===type&&!o.damage[0].category&&o.height?.interval===Number(rise[1])&&Object.values(o.height.damage).join()===rise[2];};
 if(laid.length!==kinds.length||kinds.some(([,name,type])=>!agrees(name,type.toLowerCase())))return {refused:'a choice differs from its data'};
 return kinds.map(([,name,type,worst])=>{
  // What only a critical failure adds is told by the four results of the save.
  const also=/^the affected creatures fall (?=@UUID)/.test(worst)?'and is '+worst.replace(/^the affected creatures fall /,''):/^@Damage/.test(worst)?'and takes '+worst+' damage':'and is '+worst;
  const told=html.replace(list[0],'<p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature takes half damage.</p><p><strong>Failure</strong> The creature takes full damage.</p><p><strong>Critical Failure</strong> The creature takes double damage '+also.replace(/ damage damage$/,' damage')+'.</p>')
   .replace(amount[0],' Each creature in the area takes '+amount[1]+' '+type.toLowerCase()+' damage.').replace(rise[3]||'\0',/@item/.test(worst)?rise[3].replace(/ from \w+(?= increases)/,''):'');
  return {choice:{...named(name),label:name+' ('+type.toLowerCase()+')'},effects,spell:retold({...spell,system:plain} as LinkedSource,told,{defense:{...system.defense,save:{...system.defense.save,basic:false}},
   damage:{chosen:{formula:amount[1],type:type.toLowerCase(),category:null,kinds:['damage']}},heightening:{type:'interval',interval:Number(rise[1]),damage:{chosen:rise[2]}}})};
 });
}
/** "The damage is either bludgeoning, piercing, or slashing based on the animal that was conjured, as determined by the GM." */
function byForm(spell:LinkedSource,html:string,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const form=/ ?The damage is either ([a-z]+(?:, (?:or )?[a-z]+)+) based on [^.@\d]+, as determined by the GM\./.exec(html);
 if(!form)return;
 const {overlays,...plain}=spell.system as Fields,types=form[1].split(/, (?:or )?/),laid=Object.values(overlays??{}) as Fields[];
 // What the caster has to be is told with the spell; no sheet records it for every class.
 const needs=/^<p><strong>Requirements<\/strong> ([^<]+)<\/p>\s*(?:<hr\s*\/?>\s*)?/.exec(html);
 if((needs?.[1]??'')!==String(plain.requirements??'')||Object.keys(plain.damage??{}).length||plain.heightening||laid.length!==types.length)return {refused:'unread choices'};
 const casts=types.map(type=>{
  const own=laid.filter(o=>Object.values(o.system.damage??{}).some(d=>(d as Fields).type===type)),[o]=own,parts=Object.values(o?.system.damage??{}) as Fields[];
  if(own.length!==1||parts.length!==1||Object.keys(o.system).some(k=>k!=='damage'&&k!=='heightening')||!html.includes(', dealing '+parts[0].formula+' damage.'))return;
  const told=html.replace(needs?.[0]??'\0','').replace(form[0],'').replace(', dealing '+parts[0].formula+' damage.',', dealing '+parts[0].formula+' '+type+' damage.');
  return {choice:named(type),effects,...(needs?{unplayed:needs[1].replace(/\.$/,'')+' (the game does not check this requirement)'}:{}),spell:retold({...spell,system:plain} as LinkedSource,told,{requirements:'',...o.system})};
 });
 return casts.includes(undefined)?{refused:'a choice differs from its data'}:casts as ChosenSpell[];
}
/** Larger dice when something is so. The words without it are the ordinary cast;
 * the words with it are a cast of its own, whose damage has to be the data's. */
const CASES:readonly {readonly by:DecidedBy;readonly plain:string;readonly met:string;/** The words that say the case, and what stands there when it is so and when it is not. */readonly told:readonly (readonly [RegExp,string,string])[]}[]=[
 {by:'dealt-damage',plain:'Ordinary',met:'Already dealt damage',told:[
  [/ If you already dealt damage to an enemy this turn with a Strike or spell, increase the damage dice from this spell to d12s\./,'',''],
 ]},
 {by:'target-casts-divine',plain:'Ordinary',met:'Casts divine spells',told:[
  [/, or (\d+d\d+ [a-z]+ damage) if it can cast divine spells(?=\.)/,'',''],
  [/; if the target can cast divine spells, it['’]s (@UUID\[[^\]]+\](?:\{[^}]*\})? for \d+ rounds?)(?=\.)/,' and is $1',''],
  [/, is (@UUID\[[^\]]+\](?:\{[^}]*\})? for \d+ rounds?), (and can['’]t cast divine spells for \d+ rounds?)(?=\.)/,' and is $1 $2',' and is $1'],
  [/ \(or by \d+d\d+ if the target is a divine spellcaster\)(?=\.)/,'',''],
 ]},
];
function byCase(spell:LinkedSource,html:string,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const found=CASES.find(c=>c.told[0][0].test(html));
 if(!found)return;
 const {overlays,...plain}=spell.system as Fields,laid=(Object.values(overlays??{}) as Fields[]).map(o=>o.system as Fields),more=laid.filter(o=>Object.keys(o).length),ids=Object.keys(plain.damage??{});
 if(found.told.some(([words])=>!words.test(html))||laid.length!==2||more.length!==1||ids.length!==1)return {refused:'unread cases'};
 const [id]=ids,own=plain.damage[id] as Fields,raise=String(plain.heightening?.damage?.[id]),over=more[0],bigger=String(over.damage?.[id]?.formula),step=String(over.heightening?.damage?.[id]);
 const [dice,die]=[bigger.split('d')[0],bigger.split('d')[1]],said=/ (\d+d\d+) [a-z]+ damage if| to (d\d+)s\./.exec(html);
 // The data and the text have to agree on the larger dice, and nothing else may change.
 if(dice!==own.formula.split('d')[0]||step!==raise.split('d')[0]+'d'+die||(said?.[1]??dice+said?.[2])!==bigger||Object.keys(over).some(k=>k!=='damage'&&k!=='heightening')||found.by==='target-casts-divine'&&!html.includes('(or by '+step+' '))return {refused:'a case differs from its data'};
 const each=(met:boolean)=>found.told.reduce((s,[words,so,not])=>s.replace(words,met?so:not),html).replaceAll('Each creature and unattended object in the area','Each creature in the area');
 const grown=each(true).replace(own.formula+' '+own.type+' damage',bigger+' '+own.type+' damage').replace('The damage increases by '+raise+'.','The damage increases by '+step+'.');
 return [{choice:{key:'ordinary',label:found.plain,decidedBy:found.by},effects,spell:retold({...spell,system:plain} as LinkedSource,each(false))},
  {choice:{key:found.by,label:found.met,decidedBy:found.by},effects,spell:retold({...spell,system:plain} as LinkedSource,grown,{damage:{[id]:{...own,formula:bigger}},heightening:{...plain.heightening,damage:{[id]:step}}})}];
}
/** "The divine power within the flames scorches the spirit as well; a creature takes spirit damage instead of fire damage from divine immolation if that would be more detrimental to the creature (as determined by the GM)." */
function byInstead(spell:LinkedSource,html:string,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const alt=/ ?[^.<>@\d]+; a creature takes ([a-z]+) damage instead of ([a-z]+) damage from [^.<>@\d]+ if that would be more detrimental to the creature \(as determined by the GM\)\./.exec(html);
 if(!alt)return;
 const [,to,from]=alt,plain=spell.system as Fields,parts=Object.entries((plain.damage??{}) as Record<string,Fields>);
 if(!parts.length||!parts.every(([,p])=>p.type===from))return {refused:'unread alternative damage'};
 const stripped=html.replace(alt[0],''),swapped=stripped.replaceAll(' '+from+' damage',' '+to+' damage').replaceAll(','+from+']',','+to+']').replaceAll('['+from+']','['+to+']');
 const swappedDmg=Object.fromEntries(parts.map(([id,p])=>[id,{...p,type:to}]));
 const note='In tabletop play the GM chooses whether '+to+' or '+from+' damage is more detrimental to each creature; here the caster chooses the damage type.';
 const graded=/<strong>Failure<\/strong>/.test(html)&&plain.defense?.save?.basic?{defense:{...plain.defense,save:{...plain.defense.save,basic:false}}}:{};
 return [
  {choice:named(from),effects,unplayed:note,spell:retold(spell,stripped,graded)},
  {choice:named(to),effects,unplayed:note,spell:retold(spell,swapped,{...graded,damage:swappedDmg})},
 ];
}
/** "When you Cast the Spell, decide whether the disease inflicts the clumsy, enfeebled, or stupefied condition." */
function byCondition(spell:LinkedSource,html:string,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const asked=/ ?When you Cast the Spell, decide whether [^.@]*? inflicts the ([a-z]+(?:, (?:or )?[a-z]+)+) condition\./.exec(html);
 if(!asked)return;
 const names=asked[1].split(/, (?:or )?/),one=(name:string)=>'(?:@UUID\\[[^\\]]*\\]\\{)?'+name+' (\\d)\\}?',list=new RegExp(names.map((n,i)=>(i===names.length-1?'or ':'')+one(n)).join(', '),'gi');
 // Each list of the three has one value.
 const told=html.replace(asked[0],''),found=[...told.matchAll(list)];
 if(!found.length||found.some(m=>new Set(m.slice(1)).size!==1))return {refused:'unread conditions'};
 return names.map(name=>({choice:named(name),effects,spell:retold(spell,told.replace(list,(_,value)=>name+' '+value))}));
}
/** The spell once for each choice, or undefined for a spell without one. */
export function spellChoices(spell:LinkedSource,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const html=String(spell.system.description?.value??'').replace(/&nbsp;/g,' ');
 return byType(spell,html,effects)??byKind(spell,html,effects)??byForm(spell,html,effects)??byInstead(spell,html,effects)??byCase(spell,html,effects)??byCondition(spell,html,effects);
}
