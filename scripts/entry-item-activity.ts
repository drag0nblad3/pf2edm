// A consumable that is one save against an area: a screeching egg, a thrown
// ampoule, a bead that bursts into a fireball. The activity itself is read by
// the same reader as a creature's breath, so this only puts an item's own way
// of saying things into that form.
import type {Json} from '../src/lib/rules/core/contracts';
import {readSaveActivity,SAVE_TRAITS} from './extract-prose-ir.mjs';
import {describes,saysMechanics} from './entry-linked-effect';

interface Item {readonly name:string;readonly system:Readonly<Record<string,any>>} // eslint-disable-line @typescript-eslint/no-explicit-any
export interface ItemActivity {readonly actions:number;readonly traits:readonly string[];readonly data:Readonly<Record<string,Json>>}
/** What the item is, rather than what its effect does. */
const makings=new Set(['consumable','alchemical','expandable','gadget','potion','elixir','splash']);
/** A bead or flask is readied with one Interact and thrown with another. */
const readied=/If you or anyone else hurls (?:it|the \w+) \((?:an|another) Interact action\), it (?:explodes|detonates as a (@UUID\[Compendium\.pf2e\.spells-srd\.Item\.[^\]]+\])) where it lands\. Your toss can place the center of the (?:explosion—a (@Template\[[^\]]+\])—|\w+ )anywhere within (\d+) feet, though at the GM['’]s discretion, you might need to make an attack roll if the throw is unusually challenging\. If no one hurls the \w+ by the start of your next turn, it (?:shatters harmlessly|pops like an ostentatious but harmless firework)\./;
const plain=(html:string)=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').replace(/ ([.,;])/g,'$1').trim();
/** Sentences that only describe the item say nothing the activity could miss. */
const colour=(text:string)=>!text.trim()||text.trim().split(/(?<=[.!?])\s+/).filter(Boolean).every(s=>describes(s)||!saysMechanics(s));
/** The whole text or nothing. `html` is what follows the Activate line;
 * `areaOf` gives the area tag of a linked spell. */
export function readItemActivity(item:Item,html:string,actions:number,areaOf:(link:string)=>string|undefined,flavor:readonly string[]=[]):ItemActivity|{refused:string}{
 // Reviewed flavor goes first; what is left must all be read.
 html=flavor.reduce((t,s)=>t.replace(s,''),html.replace(/<\/?em>/g,''));
 const made=/<p>\s*<strong>Craft Requirements<\/strong>[\s\S]*?<\/p>/.exec(html);
 let text=made?html.replace(made[0],''):html,cost=actions;
 const traits:string[]=(item.system.traits?.value??[]).filter((t:string)=>!makings.has(t)),ready=readied.exec(text);
 if(ready){
  const template=ready[2]??areaOf(ready[1]),before=plain(text.slice(0,ready.index)),after=text.slice(ready.index+ready[0].length);
  if(!template||actions!==1)return {refused:'unread throw'};
  if(!colour(before))return {refused:'unread: '+before};
  // "Which has the air and cold traits."
  const named=/<p>The flask explodes in [\w -]+, which has the ([a-z]+)(?: and ([a-z]+))? traits?\. /.exec(after);
  const burst=/<p>[\w '’]+ deals (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\]) on a (@Check\[[^\]]+\])\.<\/p>\s*$/.exec(after);
  const damage=named&&/^Creatures within the area take (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\]) damage with a (@Check\[[^\]]+\]) save\.(.*)<\/p>\s*$/.exec(after.slice(named.index+named[0].length));
  const said=damage??burst;
  if(!said||!colour(plain(after.slice(0,(named??burst)!.index))))return {refused:'unread explosion'};
  traits.push(...[named?.[1],named?.[2]].filter((t):t is string=>!!t));
  cost=2;text='<p>You throw it up to '+ready[3]+' feet, and it explodes, dealing '+said[1]+' damage in a '+template+' ('+said[2]+' save).'+(damage?.[3]??'')+'</p>';
 }
 let ice:number|undefined;
 if(!traits.every(t=>SAVE_TRAITS.has(t)))return {refused:'unsupported trait'};
 const lands=/\. You can throw the \w+ up to (\d+) feet when you Activate it\./.exec(text),spared=/ except you(?= to attempt )/.exec(text);
 // Whatever takes shape there stands in the square, and its effect surrounds it.
 if(lands)text=text.replace(lands[0],'.');
 text=text.replace(/ except you(?= to attempt )/,'')
  .replace(/\bThe \w+ utters a final lament, forcing (each [^@.]+ in an? @Template\[[^\]]*\]) to attempt /,(_,who:string)=>who[0].toUpperCase()+who.slice(1)+' must attempt ')
  .replace(/\bOn a critical failure, a creature takes (?=@Damage\[[^\]]*persistent)/,'A creature that critically fails its save also takes ')
  .replace(/, creatures in the area are temporarily immune to this \w+ for /,', creatures are temporarily immune for ')
  // Said of the ground alone; the area is the one just named.
  .replace(/ The ground in the area is coated with ice and becomes difficult terrain for 1 (minute|hour)\./,(_,unit:string)=>{ice=unit==='hour'?600:10;return '';});
 const reading=readSaveActivity({type:'action',name:item.name,system:{actionType:{value:'action'},actions:{value:cost},traits:{value:[...new Set(traits)]},description:{value:text}}},undefined),read=reading.mechanics;
 if(!read)return {refused:String(reading.reason)};
 if(read.target.kind!=='area')return {refused:'no area'};
 const {actions:_cost,traits:_traits,magical:_magical,...data}=read,target=read.target;
 if(lands&&(target.shape!=='emanation'||!spared))return {refused:'unread throw'};
 // A burst reaches everyone in it, the thrower included.
 return {actions:cost,traits:[...new Set(traits)],data:{...data,...(ice?{leaves:{terrain:'difficult',rounds:ice}}:{}),target:{...target,...(lands?{rangeFt:Number(lands[1])}:{}),includeOrigin:target.shape==='burst'}} as unknown as Readonly<Record<string,Json>>};
}
/** One Activate block of a worn or held item that is a single save. `html` is
 * its whole Effect. The words before the save only set the scene. */
export function readUseActivity(name:string,html:string,actions:number,traits:readonly string[],magical:boolean,rangeFt?:number):Readonly<Record<string,Json>>|undefined{
 const all=[...new Set([...traits,...(magical?['magical']:[])])].filter(t=>t!=='healing');
 if(!all.every(t=>SAVE_TRAITS.has(t)))return;
 let kind:{trait:string;damage:{formula:string;type:string}[]}|undefined;
 let text='<p>'+html.replace(/<\/?em>/g,'').replace(/<p>\s*@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]*\]\s*<\/p>/g,'').replace(/^\s*/,'');
 // "... flashes in a cone. Each creature in the area of effect must attempt ..."
 text=text.replace(/<p>(?:[^<@]*\. )?[^<@.]* in an? (@Template\[[^\]]*\])\. Each creature in the area(?: of effect)? must attempt /,'<p>Each creature in a $1 must attempt ')
  .replace(/Choose a point within (\d+) feet\. The [^.@]*? calls down [^.@]*? in a (@Template\[(?:type:)?burst[^\]]*\]) centered on that point, dealing (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\]) damage to creatures in the area \(/,'Each creature in a $2 within $1 feet takes $3 damage (')
  // Discharged at whoever stands within a hand's reach.
  .replace(/<p>(?:[^<@.]*\. )?You deal (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\]) damage to one creature within reach \((@Check\[[^\]]+\]) save\)\./,'<p>You target a creature within 5 feet, dealing $1 damage ($2 save).')
  .replace(/ damage, or (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\]) damage if they're an? ([a-z]+) \(/,(_,more:string,trait:string)=>{kind={trait,damage:[...more.matchAll(/(\d+d\d+)\[([a-z]+)\]/g)].map(m=>({formula:m[1],type:m[2]}))};return ' damage (';})
  // "... firing a beam in a line. Creatures in the area take ... (save)."
  .replace(/<p>[^<@.]*(?:firing|causing|unleashing) [^<@.]* in an? (@Template\[[^\]]*\])\. (?:All c|C)reatures in (?:the|this) area take (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\](?: damage and @Damage\[(?:[^[\]]|\[[^[\]]*\])*\])?) damage \((@Check\[[^\]]+\]) save\)/,'<p>Each creature in a $1 takes $2 damage ($3 save)')
  // A gun aims it as far as its first range increment.
  .replace(/<p>(?:[^<@.]*\. )?The gun fires [^<@.]*, creating a (@Template\[(?:type:)?burst[^\]]*\]) at a point of impact within the gun's first range increment\. Creatures in the area take (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\]) damage \((@Check\[[^\]]+\]) save\)\./,(all,area:string,damage:string,check:string)=>rangeFt?`<p>Each creature in a ${area} within ${rangeFt} feet takes ${damage} damage (${check} save).`:all)
  .replace(/ save\); those who critically fail this save are knocked (@UUID\[[^\]]*\.Prone\])\. You are immune to the effects of [^<@.]*, but your allies are not\./,' save). A creature that critically fails is knocked $1.')
  // It bites whoever the wearer picks, within a hand's reach.
  .replace(/<p>[^<@.]* (?:snap|swing|crack) it at an enemy within your reach\. As you do, [^.@]* that foe, dealing (@Damage\[(?:[^[\]]|\[[^[\]]*\])*\]) damage with a (@Check\[[^\]]+\]) save\. On a critical failure, the target is also (@UUID\[[^\]]*\](?:\{[^}]*\})?)\./,'<p>You target a creature within 5 feet, dealing $1 damage ($2 save). On a critical failure, the target is also $3.');
 const lead=/^<p>((?:[^<@.]*\. )+)(?=[^<.]*@)/.exec(text);
 if(lead&&colour(lead[1]))text='<p>'+text.slice(lead[0].length);
 const read=readSaveActivity({type:'action',name,system:{actionType:{value:'action'},actions:{value:actions},traits:{value:all},description:{value:text}}},undefined).mechanics;
 if(!read||!['area','single-hostile'].includes(read.target.kind))return;
 const {actions:_cost,traits:_traits,magical:_magical,frequency:_frequency,...data}=read,target=read.target;
 if(kind&&(read.damage?.length!==1||kind.damage.length!==1))return;
 return {...data,...(kind?{kindDamage:kind}:{}),target:{...target,...(target.kind==='area'?{includeOrigin:target.shape==='burst'}:{})}} as unknown as Readonly<Record<string,Json>>;
}
