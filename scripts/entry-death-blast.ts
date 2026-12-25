// What a creature's death does to those around it. The sentence that says so is
// put in the words extract-prose-ir.mjs already reads; anything unread leaves
// the ability manual.
import {readSaveActivity,SAVE_TRAITS,strip} from './extract-prose-ir.mjs';
import type {SourceDoc} from './compile-entries';

export interface DeathBlast {radiusFt:number;
 /** Healing for those that void energy restores, in place of the damage. */
 restores?:string;
 mechanics:Record<string,unknown>;unplayed:string[]}
const D='(@Damage\\[(?:[^\\[\\]]|\\[[^\\]]*\\])*\\])(?:\\{[^}]*\\})?(?: damage)?',C='\\(?(@Check\\[[^\\]]*\\]) save\\)?',T='(@Template\\[[^\\]]*\\])(?:\\{[^}]*\\})?';
const WHO='^When (?:the |an? )?[\\w\'’ -]+? dies, ';
/** Each names its damage, save and area in the order of `at`. */
const FORMS:readonly {text:RegExp;at:readonly [number,number,number]}[]=[
 {text:new RegExp(WHO+'it explodes, dealing '+D+' to each creature in an? '+T+' '+C+'\\.'),at:[1,3,2]},
 {text:new RegExp(WHO+'its body explodes in an? '+T+' of [a-z ]+ that deals '+D+' to each creature in the area '+C+'\\.'),at:[2,3,1]},
 {text:new RegExp(WHO+'its body explodes in a blast of [a-z ]+ that deals '+D+' to creatures within an? '+T+' '+C+'\\.'),at:[1,3,2]},
 {text:new RegExp(WHO+'their (?:soul|body) [a-z ]+\\. All creatures (?:with)?in an? '+T+' take '+D+' '+C+'\\.'),at:[2,3,1]},
 {text:new RegExp(WHO+'the [a-z ]+ explodes outward, dealing '+D+' to each creature in an? '+T+' with an? '+C+'\\.'),at:[1,3,2]},
 {text:new RegExp(WHO+'their [a-z -]+ gas that fills an? '+T+' around the body\\. This gas deals '+D+' to creatures in this area as their flesh curdles and rots '+C+'\\.'),at:[2,3,1]},
];
const HARM=/^When the [\w -]+? is destroyed, it explodes in a wave of void energy with the effects of a 3-action @UUID\[Compendium\.pf2e\.spells-srd\.Item\.Harm\] spell \((@Check\[[^\]]*\])\)\. (The [\w -]+? is destroyed, so it doesn['’]t gain any Hit Points from this use of harm, and it doesn['’]t need to have any harm spells remaining to use this ability)\.?$/;
/** The highest rank at which it has harm prepared. */
function harmRank(root:SourceDoc):number|undefined{
 const items=(root.items??[]) as any[],own=new Set(items.filter(i=>i.type==='spell'&&i.name==='Harm').map(i=>i.id.split('/item:').at(-1)));
 const ranks=items.filter(i=>i.type==='spellcastingEntry'&&i.system.prepared?.value==='prepared').flatMap(i=>Object.entries(i.system.slots??{}).flatMap(([key,slot]:[string,any])=>(slot.prepared??[]).some((p:any)=>own.has(p.id))?[Number(key.slice(4))]:[]));
 return ranks.length?Math.max(...ranks):undefined;
}
export function readDeathBlast(item:any,root:SourceDoc|undefined):DeathBlast|undefined{
 const sys=item.system??{},printed:string[]=sys.traits?.value??[];
 if(item.type!=='action'||sys.actionType?.value!=='passive'||sys.rules?.length||!printed.every(t=>SAVE_TRAITS.has(t)))return;
 const text=strip(String(sys.description?.value??'')).join(' ').replace(/\s+/g,' ').trim();
 let damage:string,check:string,area:string,rest='',restores:string|undefined;
 const harm=HARM.exec(text);
 if(harm){
  const rank=root&&harmRank(root);
  if(!rank)return;
  damage='@Damage['+rank+'d8[void]]';check=harm[1].replace(/\]$/,'|basic]');area='@Template[emanation|distance:30]';restores=rank+'d8';
 }else{
  const form=FORMS.map(f=>({f,m:f.text.exec(text)})).find(x=>x.m);
  if(!form)return;
  [damage,check,area]=form.f.at.map(i=>form.m![i]);rest=text.slice(form.m![0].length).trim();
 }
 const size=/distance:(\d+)/.exec(area)?.[1],shape=/emanation|burst/.exec(area)?.[0];
 if(!size||!shape||Number(size)%5)return;
 // Its belongings, and its own armor, are no part of a fight.
 const unplayed:string[]=[];
 rest=rest.replace(/The [\w' ’-]+? (?:possessions are left in a pile where they died|armor is destroyed in the blaze, but their other gear is unaffected and left in a pile where they died)\./,said=>{unplayed.push(said);return '';}).trim();
 const lines=['Each creature in a @Template[emanation|distance:'+size+'] takes '+damage+' damage ('+check+' save).',rest].filter(Boolean);
 const read=readSaveActivity({type:'action',name:item.name,system:{actionType:{value:'action'},actions:{value:1},traits:{value:printed},rules:[],description:{value:lines.map(l=>'<p>'+l+'</p>').join('')}}},root as any,[]) as {mechanics?:any};
 if(!read.mechanics)return;
 const {actions:_a,frequency,traits:_t,magical:_m,target,...mechanics}=read.mechanics;
 if(frequency!=='unlimited'||target.kind!=='area'||target.shape!=='emanation'||mechanics.leaves||mechanics.sharesSpace)return;
 return {radiusFt:Number(size),...(restores?{restores}:{}),mechanics,unplayed};
}
