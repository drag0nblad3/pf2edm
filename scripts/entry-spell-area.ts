// A spell whose area stays and is met there: "a creature that enters the storm
// or starts its turn in the storm". The timing is read here, and what remains
// is put in the words of a spell that is one save, which entry-spell-save.ts
// reads. The auras creatures give off are read the same way (entry-save-aura.ts).
import type {LinkedSource} from './entry-linked-effect';
import type {AuraMoment} from './entry-save-aura';
import {readSpellSave,story,type SpellSave} from './entry-spell-save';

/** One save, asked again of whoever meets the area later. */
export interface SpellArea extends SpellSave {
 readonly on:readonly AuraMoment[];
 /** It also asks everyone inside when the spell is cast. */readonly initial:boolean;
 readonly rounds:number;readonly sustained?:true;
 /** "Only once per turn", or round, or "the first time it enters each round". */readonly once?:'turn'|'round'|'entry';
 readonly difficult?:true;readonly concealment?:true;readonly excludeCaster?:true;
}
const AREA='(?:the|this)(?: (?:spell|area|cloud|pattern|rainbow|burst)[\'’]s)? (?:area|aura|emanation|burst|storm|cloud|pattern|rainbow|space|mist|fog|zone|field|veil|swarm|current)(?: of the spell)?';
const TURN='(?:its|their) turn',IN='(?:in|within|inside|into)';
const MOMENT='(?:(?:first )?enter(?:s|ing)? '+AREA+'(?: each round)?|enters?(?= or (?:start|begin|end))|(?:start|begin|end)(?:s|ning|ing)? '+TURN+' '+IN+' '+AREA+'|(?:(?:is|are|[\'’]s) )?'+IN+' '+AREA+' when (?:you cast (?:it|the spell|this spell)|it[\'’]s created|the spell is cast))';
const JOIN='(?:,? (?:and|or)|,)(?: (?:if |when )?(?:it[\'’]s|it|they|that|who|each creature that|any creature that))?(?: |(?<=[\'’]s) )';
const WHO='((?:living )?(?:creatures?|enem(?:y|ies)|foes?))';
const met=new RegExp('\\b(?:(?:a|an|any|each|all|the first time an?) )?'+WHO+'( other than you)?(?: (?:that|who))?[ ]?('+MOMENT+'(?:'+JOIN+MOMENT+')*)( each round| for the first time (?:on a turn|each round))?(?: during the spell[\'’]s duration)?,?(?: (?:it|they) (?=must|takes?|attempts?))?','i');
/** "When a creature begins its turn within the area, it must": the same said first. */
const plainHtml=(html:string)=>html.replace(/<\/?(?:em|i|b)>/g,'').replace(/&nbsp;/g,' ').replace(/ +/g,' ');
const moments=(text:string):AuraMoment[]=>[...(/\benter/i.test(text)?['enter' as const]:[]),...(/\b(?:start|begin)/i.test(text)?['start' as const]:[]),...(/\bend/i.test(text)?['end' as const]:[])];
const concealing=/All creatures (?:in|within) the ([\w ]+) become @UUID\[[^\]]*\.Concealed\](?:\{[^}]*\})?, and all creatures outside the [\w ]+ become (?:@UUID\[[^\]]*\.Concealed\](?:\{[^}]*\})?|concealed) to creatures within it\. ?/i;

export function readSpellArea(spell:LinkedSource,flavor:readonly string[]=[],left:readonly string[]=[],effects:readonly LinkedSource[]=[]):{data:SpellArea;unplayed:readonly string[]}|{refused:string}{
 const {system}=spell,length=/^(\d+) (round|minute)s?$/.exec(String(system.duration?.value??'')),area=system.area as {type:string;value:number;details?:string}|null;
 if(!length||!area)return {refused:'no lasting area'};
 if(area.details&&!new RegExp('^'+area.value+'-foot(?:-radius)? (?:burst|emanation)(?:,? centered on you)?$').test(area.details))return {refused:'area'};
 let html=plainHtml(String(system.description?.value??''));
 for(const sentence of [...flavor,...left])html=html.replace(sentence,'');
 const told=met.exec(html);
 if(!told)return {refused:'no meeting with the area'};
 const [whole,who,apart,when,first]=told,on=moments(when),initial=/ when /.test(when),unplayed:string[]=[];
 let once:SpellArea['once']=/^the first time/i.test(whole)&&/ each round/.test(when+(first??''))?'entry':undefined;
 if(!on.length||!!first&&!once)return {refused:'timing'};
 const enemy=/^(?:enem|foe)/i.test(who),capital=/^[A-Z]/.test(whole);
 const each=(/^living/i.test(who)?'living ':'')+(enemy?'enemy':'creature')+' in the area';
 html=html.replace(whole,(capital?'Each ':'each ')+each+(/ (?:it|they) $/i.test(whole)?' ':''))
  // "Creatures that start their turn within the cloud take 2d4 fire damage as their lungs fill, with a Fortitude save."
  .replace('Each '+each+' take ','Each '+each+' takes ').replace(new RegExp('(Each '+each+' takes [^.]*? damage) as [^.]*?, (with an? \\w+ save\\.)'),'$1 $2')
  // "It takes 2d10 slashing damage", said of the creature the sentence before met.
  .replace(new RegExp('Each '+each+' is (?:[a-z-]+ )+by [^.@\\d]*\\. It takes '),'Each '+each+' takes ')
  // "The cloud deals 5d10 slashing damage to each creature in the area, with a basic Fortitude save."
  .replace(new RegExp('The \\w+ deals ([^.]*? damage)( with an? (?:basic )?\\w+ save)? to each '+each+',?( with an? (?:basic )?\\w+ save)?\\.'),(_,amount,before,after)=>'Each '+each+' takes '+amount+(before??after??'')+'.');
 if(met.test(html))return {refused:'two meetings'};
 // "Must succeed at a Fortitude saving throw or become dazzled for 1 round (or blinded for 1 round on a critical failure)."
 const L='(?:@UUID\\[[^\\]]*\\](?:\\{[^}]*\\})?|[^.()@])+?';
 html=html.replace(new RegExp('must succeed at an? (\\w+) (?:save|saving throw) or (?:become|be) ('+L+')(?: \\(or ('+L+') on a critical failure\\))?\\.(?=(.*?)</p>)(?:.*?)</p>'),(_,save,plain,worse,rest)=>
  'must attempt a '+save+' save.'+rest+'</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is '+plain+'.</p><p><strong>Critical Failure</strong> The creature is '+(worse??plain)+'.</p>');
 html=html.replace(/(<\/strong> )The \w+['’]s (?=\w+ damage increases)/,'$1The ');
 // A Heightened line may also raise what a reviewed sentence already leaves out.
 if(left.some(l=>/\[persistent,/.test(l))&&!Object.values(system.damage??{}).some(p=>(p as {category?:unknown}).category==='persistent'))html=html.replace(/( increases by \d+d\d+) and the persistent damage increases by \d+d\d+\./,'$1.');
 // Met as its turn starts, "this turn" is over at the next end of a turn of its own.
 if(on.join()==='start'&&!initial)html=html.replace(/ this turn\.<\/p>/g,' until the end of its next turn.</p>');
 const take=(form:RegExp)=>{const found=form.exec(html);if(found)html=html.replace(found[0],'');return found;};
 const limit=take(/ ?(?:A|Each) creature can (?:take (?:this )?damage(?: from the \w+)?|be damaged(?: this way)?|attempt this save) only once (?:per|each) (turn|round)\./i);
 if(limit){if(once)return {refused:'two limits'};once=limit[1] as 'turn'|'round';}
 const difficult=!!take(/ ?(?:The|This) (?:spell['’]s )?area is difficult terrain\./i),concealment=!!take(concealing);
 for(const said of [take(/ ?You can Dismiss (?:the|this) \w+\./)])if(said)unplayed.push(said[0].trim());
 const read=readSpellSave({...spell,system:{...system,traits:{...system.traits,value:(system.traits?.value??[]).filter((t:string)=>t!=='aura')},duration:{value:'',sustained:false},area:{type:area.type,value:area.value},description:{...system.description,value:html}}},flavor,left,effects);
 if('refused' in read)return read;
 if(read.data.ranks.some(r=>r.penalties||r.escapes||r.damage.length>1))return {refused:'a result the area cannot give yet'};
 return {unplayed:[...unplayed,...read.unplayed],data:{...read.data,on,initial,rounds:Number(length[1])*(length[2]==='minute'?10:1),...(system.duration.sustained?{sustained:true as const}:{}),
  ...(once?{once}:{}),...(difficult?{difficult:true as const}:{}),...(concealment?{concealment:true as const}:{}),...(apart?{excludeCaster:true as const}:{})}};
}

/** An area that stays and asks for no save: a cloud, difficult ground, or
 * damage for whoever is there. The engine's own terrain plays all three. */
export interface SpellGround {
 readonly target:{readonly kind:'area';readonly shape:'burst';readonly rangeFt:number};
 readonly rounds:number;readonly difficult?:true;readonly concealment?:true;
 readonly damage?:{readonly type:string;readonly trigger:'start-turn'|'end-turn'|'enter-area-or-start-turn'};
 readonly ranks:readonly {readonly rank:number;readonly sizeFt:number;readonly formula?:string}[];
}
const hurting=/ ?Creatures (entering or starting|starting|ending) their turn in the [\w ]+ take (\d+)d(\d+) (\w+) damage\./;
/** Mist's own effect, told by a spell that borrows it. */
const asMist=/ (?:The [\w ]+ obscures vision, with|(?:This|It) has) the effects? of @UUID\[[^\]]*\.Mist\](?:\{[^}]*\})?\./;
export function readSpellGround(spell:LinkedSource,flavor:readonly string[]=[],left:readonly string[]=[]):{data:SpellGround;unplayed:readonly string[]}|{refused:string}{
 const {system}=spell,length=/^(\d+) (round|minute)s?$/.exec(String(system.duration?.value??'')),range=/^(\d+) feet$/.exec(String(system.range?.value??'')),area=system.area as {type:string;value:number;details?:string}|null,height=system.heightening as {type?:string;interval?:number;damage?:Record<string,string>}|undefined;
 if(!length||!range||area?.type!=='burst'||area.details&&area.details!==area.value+'-foot-radius burst'||system.duration.sustained||system.defense?.save||!/^[123]$/.test(String(system.time?.value))||String(system.target?.value??''))return {refused:'not plain ground'};
 let html=plainHtml(String(system.description?.value??''));
 for(const sentence of [...flavor,...left])html=html.replace(sentence,'');
 const take=(form:RegExp)=>{const found=form.exec(html);if(found)html=html.replace(found[0],'');return found;};
 const concealment=!!(take(concealing)??take(asMist)),difficult=!!take(/ ?(?:The|This) (?:(?:spell['’]s )?area|mud) (?:is|becomes) difficult terrain\./i),hurt=take(hurting),dismiss=take(/ ?You can Dismiss (?:the|this) \w+\./);
 const packets=Object.values(system.damage??{}) as {formula:string;type:string;category?:unknown}[],raise=Object.values(height?.damage??{});
 let every=0,more=0;
 if(hurt){
  if(packets.length!==1||packets[0].category||packets[0].formula!==hurt[2]+'d'+hurt[3]||packets[0].type!==hurt[4])return {refused:'damage differs from its data'};
  const told=take(/<strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+)d(\d+)\./);
  if(!!told!==!!height||told&&(height!.type!=='interval'||height!.interval!==Number(told[1])||raise.length!==1||raise[0]!==told[2]+'d'+told[3]||told[3]!==hurt[3]))return {refused:'heightening'};
  if(told){every=Number(told[1]);more=Number(told[2]);}
 }else if(packets.length||height)return {refused:'unread damage'};
 const rest=html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
 if(rest&&!rest.split(/(?<=[.!?]) /).every(story))return {refused:'unread-sentence: '+rest};
 if(!concealment&&!difficult&&!hurt)return {refused:'nothing stays'};
 const base=Number(system.level.value);
 return {unplayed:dismiss?[dismiss[0].trim()]:[],data:{target:{kind:'area',shape:'burst',rangeFt:Number(range[1])},rounds:Number(length[1])*(length[2]==='minute'?10:1),...(difficult?{difficult:true as const}:{}),...(concealment?{concealment:true as const}:{}),
  ...(hurt?{damage:{type:hurt[4],trigger:hurt[1]==='starting'?'start-turn' as const:hurt[1]==='ending'?'end-turn' as const:'enter-area-or-start-turn' as const}}:{}),
  ranks:Array.from({length:11-base},(_,i)=>({rank:base+i,sizeFt:area.value,...(hurt?{formula:(Number(hurt[2])+(every?Math.floor(i/every)*more:0))+'d'+hurt[3]}:{})}))}};
}
