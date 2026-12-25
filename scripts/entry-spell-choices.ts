// A spell whose caster chooses what it does as they cast it: a damage type from
// a list, or one of several named kinds that each have their own damage and
// their own worst result. Each choice is written out here as a spell of its own,
// so the readers of ordinary spells read it unchanged (entry-spell-casts.ts does
// the same for counts of actions).
import type {LinkedSource} from './entry-linked-effect';

export interface SpellChoice {readonly key:string;readonly label:string}
export interface ChosenSpell {readonly choice:SpellChoice;readonly spell:LinkedSource;/** The linked effects with that choice made. */readonly effects:readonly LinkedSource[]}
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
/** The spell once for each choice, or undefined for a spell without one. */
export function spellChoices(spell:LinkedSource,effects:readonly LinkedSource[]):readonly ChosenSpell[]|{refused:string}|undefined{
 const html=String(spell.system.description?.value??'').replace(/&nbsp;/g,' ');
 return byType(spell,html,effects)??byKind(spell,html,effects);
}
