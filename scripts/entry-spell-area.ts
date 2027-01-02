// A spell whose area stays and is met there: "a creature that enters the storm
// or starts its turn in the storm". The timing is read here, and what remains
// is put in the words of a spell that is one save, which entry-spell-save.ts
// reads. The auras creatures give off are read the same way (entry-save-aura.ts).
import type {LinkedSource} from './entry-linked-effect';
import type {AuraMoment} from './entry-save-aura';
import {readAreaMoves,readFreeMove} from './entry-area-moves';
import type {AreaMoves} from '../src/lib/rules/imports/compiledSpellAreas';
import {asBurst,atRank,readSpellSave,story,type SpellSave,type SpellSaveRank} from './entry-spell-save';

/** One save, asked again of whoever meets the area later. */
export interface SpellArea extends SpellSave {
 readonly on:readonly AuraMoment[];
 /** It also asks everyone inside when the spell is cast. */readonly initial:boolean;
 readonly rounds:number;readonly sustained?:true;
 /** "Only once per turn", or round, or "the first time it enters each round". */readonly once?:'turn'|'round'|'entry'|'damage';
 readonly difficult?:true;readonly concealment?:true;readonly excludeCaster?:true;
 /** Damage without a save for whoever is there at that moment: the amounts are `lingers` of each rank. */readonly lingering?:'start-turn'|'end-turn';
 /** Who has an immunity to this damage type is left alone. */readonly unlessImmune?:string;
 /** Sustaining it asks everyone inside again, the first time each round; `soon` in the round it is cast, too. */readonly repeats?:'soon'|'later';
 /** Whoever fails is slowed by this many feet until it leaves the area or Escapes; a critical failure also holds it. */readonly entangles?:number;
 /** Whoever fails is slowed by this many feet until it leaves the area (no Escape). */readonly slowsInArea?:number;
 /** Difficult terrain for flying creatures. */readonly difficultForFliers?:true;
 /** Creatures in the area cannot detect anything using scent. */readonly suppressesScent?:true;
 /** What Sustaining it does to the area. */readonly moves?:AreaMoves;
 /** Whom its save grabs or restrains, it holds until it ends or they Escape. */readonly grips?:true;
 /** The caster can spend 1 action (concentrate) to Dismiss the area. */readonly dismissible?:true;
 /** Creatures confused by this area never harm its caster. */readonly confusedSparesOrigin?:true;
 /** Creatures dazzled on a failed save against this area cannot use imprecise spiritsense while dazzled this way. */readonly suppressesSpiritsense?:true;
 readonly ranks:readonly (SpellSaveRank&{/** Whoever fails rolls the first attack of the round twice for the lower result, and takes this much if it fails. */readonly jinx?:{readonly formula:string;readonly type:string};/** What Sustaining it does to those it holds, the first time each round. */readonly squeezes?:Readonly<Record<'Grabbed'|'Restrained',{readonly formula:string;readonly type:string}>>;/** At this rank. */readonly lingers?:{readonly formula:string;readonly type:string};/** A save asked when it moves has these results. */readonly again?:SpellSaveRank['outcomes']})[];
}
/** "When you Cast the Spell and the first time you Sustain it each turn on subsequent rounds, each creature in the area ..." */
/** "On subsequent rounds, the first time you Sustain the spell each round, the waves crash again with the same effect." */
const crashing=/ On subsequent rounds, the first time you Sustain the spell each round, the \w+ \w+ again with the same effect\./;
const sustaining=/When you Cast the Spell and the first time you Sustain it each turn( on subsequent rounds)?, (?=each creature in the area )/;
const AREA='(?:the|this)(?: (?:spell|area|cloud|pattern|rainbow|burst)[\'’]s)? (?:area|aura|emanation|burst|storm|cloud|pattern|rainbow|space|mist|fog|zone|field|veil|swarm|current)(?: of (?:the|this) spell)?';
const TURN='(?:its|their) turn',IN='(?:in|within|inside|into)';
const MOMENT='(?:(?:first )?enter(?:s|ing)? '+AREA+'(?: each round)?|enters?(?= or (?:start|begin|end))|(?:start|begin|end)(?:s|ning|ing)? '+TURN+' '+IN+' '+AREA+'|(?:(?:is|are|[\'’]s) )?'+IN+' '+AREA+' when (?:you cast (?:it|the spell|this spell)|it[\'’]s created|the spell is cast))';
const JOIN='(?:,? (?:and|or)|,)(?: (?:if |when )?(?:it[\'’]s|it|they|that|who|each creature that|any creature that))?(?: |(?<=[\'’]s) )';
const WHO='((?:living )?(?:creatures?|enem(?:y|ies)|foes?))';
const met=new RegExp('\\b(?:(?:a|an|any|each|all|the first time an?) )?'+WHO+'( other than you)?(?: (?:that|who))?[ ]?('+MOMENT+'(?:'+JOIN+MOMENT+')*)( each round| for the first time (?:on a turn|each round))?(?: during the spell[\'’]s duration)?,?(?: (?:it|they) (?=must|takes?|attempts?))?','i');
/** "When a creature begins its turn within the area, it must": the same said first. */
const plainHtml=(html:string)=>html.replace(/<\/?(?:em|i|b)>/g,'').replace(/&nbsp;/g,' ').replace(/ +/g,' ');
const moments=(text:string):AuraMoment[]=>[...(/\benter/i.test(text)?['enter' as const]:[]),...(/\b(?:start|begin)/i.test(text)?['start' as const]:[]),...(/\bend/i.test(text)?['end' as const]:[])];
const concealing=/(?:All )?creatures (?:in|within) the ([\w ]+) (?:become|are) @UUID\[[^\]]*\.Concealed\](?:\{[^}]*\})?(?:, and all|\.) creatures outside the [\w ]+ (?:become|are) (?:@UUID\[[^\]]*\.Concealed\](?:\{[^}]*\})?|concealed) to (?:creatures within|those inside) (?:it|the [\w ]+)\. ?/i;

const lingers=new RegExp(' ?(?:Any|A|Each) creature that (?:start|end)s '+TURN+' '+IN+' '+AREA+' takes (@Damage\\[[^\\]]*\\[(\\w+)\\]\\]) damage\\.');
const lingersMore=/<strong>Heightened \(\+(\d+)\)<\/strong> (?=[^<]*(, and the \w+ damage creatures take at the (?:start|end) of their turns increases by (\d+)\.))/;
function lingersAt(said:RegExpExecArray,rank:number):{formula:string;type:string}|undefined{
 const formula=/^@Damage\[(\d+(?:d\d+)?)\[/.exec(atRank(said[1],rank))?.[1];
 return formula?{formula,type:said[2]}:undefined;
}
const alsoFails=/ A creature that fails its save is also (@UUID\[[^\]]*\](?:\{[^}]*\})?|\w+ \d) for (\d+ (?:round|minute)s?) \((@UUID\[[^\]]*\](?:\{[^}]*\})?|\w+ \d) on a critical failure\)( and takes [^.]*)?\./;
const without=(outcomes:SpellSaveRank['outcomes'],name:string)=>Object.fromEntries(Object.entries(outcomes as unknown as Record<string,{conditions:{name:string}[]}>).map(([degree,o])=>[degree,{...o,conditions:o.conditions.filter((c:{name:string})=>c.name!==name)}])) as unknown as SpellSaveRank['outcomes'];
/** "Additionally, creatures that critically fail the save are Frightened 2 and are Fleeing for 1 round." */
const alsoCritical=/ Additionally, creatures that critically fail the save are ([^.]*@UUID[^.]*(?:\.(?! |<)[^.]*)*?)\.(?=<| )/;
/** "On a failure, it takes a –10-foot circumstance penalty to its Speeds until it leaves the area, and on a critical failure, it's also Immobilized for 1 round. Creatures can attempt to Escape to remove these effects." */
const entangling=/ On a failure, it takes a [–-](\d+)-foot circumstance penalty to its Speeds until it leaves the area, and on a critical failure, it['’]s also (@UUID\[[^\]]*\.Immobilized\]) for 1 round\. Creatures can attempt to @UUID\[[^\]]*\.Escape\] to remove these effects\.<\/p>/;
/** "On a failure, it takes a –10-foot circumstance penalty to its Speeds until it leaves the area, and on a critical failure, it is also knocked Prone." */
const areaSlowing=/ On a failure, it takes a [–-](\d+)-foot circumstance penalty to its Speeds until it leaves the area, and on a critical failure, it is also knocked (@UUID\[[^\]]*\.Prone\])\.<\/p>/;
/** "The cloud is difficult terrain for flying creatures, and creatures in the cloud can't detect anything using their sense of smell." */
const ashCloudEffects=/ ?The cloud is difficult terrain for flying creatures, and creatures in the cloud can['’]t detect anything using their sense of smell\./;
/** "A creature with spiritsense can't use that imprecise sense while it's dazzled in this way." */
const spiritSenseSuppression=/ ?A creature with spiritsense can['’]t use that imprecise sense while it['’]s dazzled in this way\./;
/** "The first time each round you Sustain this spell, each creature still Grabbed by the earth takes 1d6 bludgeoning damage, and each creature Restrained by the earth takes 2d6 ... A creature can attempt to Escape, rolling against your spell DC." */
const gripping=/ The first time each round you Sustain this spell, each creature still @UUID\[[^\]]*\.Grabbed\] by the (\w+) takes @Damage\[(\d+)d(\d+)\[(\w+)\]\] damage, and each creature @UUID\[[^\]]*\.Restrained\] by the \1 takes @Damage\[(\d+)d\3\[\4\]\] damage\. A creature can attempt to @UUID\[[^\]]*\.Escape\], rolling against your spell DC\./;
const gripsMore=/<p><strong>Heightened \(\+(\d+)\)<\/strong> The (\w+) damage dealt when you Sustain this spell increases by (\d+)d(\d+) for grabbed creatures and (\d+)d\4 for restrained creatures\.<\/p>/;
/** "Must succeed at a Will save or roll twice on their first attack roll that round and take the lower result. If an attack
 * roll modified in this way results in a failure, the creature that rolled the failed attack takes 1d6 void damage." */
const jinxing=/ must succeed at an? (\w+) save or roll twice on (?:its|their) first attack roll that round and take the lower result\. If an attack roll modified in this way results in a failure, the creature that rolled the failed attack takes (\d+)d(\d+) (\w+) damage\.<\/p>/;
const jinxMore=/<p><strong>Heightened \(\+(\d+)\)<\/strong> The (\w+) damage dealt on a failure increases by (\d+)d(\d+)\.<\/p>/;
/** The damage of a failed attack at a rank, by its text, which its data has to match; the rest is a save without damage. */
function readJinx(html:string,system:LinkedSource['system'],effects:readonly LinkedSource[]):{html:string;at:(rank:number)=>NonNullable<SpellArea['ranks'][number]['jinx']>}|{refused:string}|undefined{
 const told=jinxing.exec(html),more=told&&jinxMore.exec(html);
 if(!told)return;
 const [whole,save,few,die,type]=told,packets=Object.entries(system.damage??{}) as [string,{formula:string;type:string;category?:unknown}][],height=system.heightening as {type?:string;interval?:number;damage?:Record<string,string>}|undefined;
 if(packets.length!==1||packets[0][1].category||packets[0][1].formula!==few+'d'+die||packets[0][1].type!==type||
  !!more!==!!height||more&&(more[2]!==type||more[4]!==die||height!.type!=='interval'||height!.interval!==Number(more[1])||height!.damage?.[packets[0][0]]!==more[3]+'d'+die))return {refused:'damage differs from its data'};
 const link=/<p>@UUID\[Compendium\.pf2e\.spell-effects\.Item\.[^\]]*\]<\/p>/.exec(html),rules=effects.flatMap(e=>(e.system.rules??[]) as {key?:string;keep?:string;removeAfterRoll?:boolean;selector?:unknown}[]);
 if(link&&!(rules.length===1&&rules[0].key==='RollTwice'&&rules[0].keep==='lower'&&rules[0].removeAfterRoll===true&&rules[0].selector==='attack'))return {refused:'its effect says otherwise'};
 const base=Number(system.level.value);
 return {html:html.replace(whole,' must attempt a '+save+' save.</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is unaffected.</p>').replace(link?.[0]??'','').replace(more?.[0]??'',''),
  at:rank=>({formula:Number(few)+(more?Math.floor((rank-base)/Number(more[1]))*Number(more[3]):0)+'d'+die,type})};
}
/** What it does to those it holds at a rank, by its text, which its data has to match; the rest is a save without damage. */
function readGrip(html:string,system:LinkedSource['system']):{html:string;readonly holds:Readonly<Partial<Record<'failure'|'criticalFailure',readonly ['Grabbed'|'Restrained']>>>;at:(rank:number)=>NonNullable<SpellArea['ranks'][number]['squeezes']>}|{refused:string}|undefined{
 const held=gripping.exec(html),more=held&&gripsMore.exec(html);
 if(!held)return;
 const [,by,few,die,type,many]=held,packets=Object.entries(system.damage??{}) as [string,{formula:string;type:string;category?:unknown}][],height=system.heightening as {type?:string;interval?:number;damage?:Record<string,string>}|undefined;
 if(system.duration.sustained!==true||packets.length!==1||packets[0][1].category||packets[0][1].formula!==few+'d'+die||packets[0][1].type!==type||
  !!more!==!!height||more&&(more[2]!==type||more[4]!==die||height!.type!=='interval'||height!.interval!==Number(more[1])||height!.damage?.[packets[0][0]]!==more[3]+'d'+die))return {refused:'damage differs from its data'};
 const base=Number(system.level.value),amount=(n:string,up:string|undefined,rank:number)=>({formula:Number(n)+(more?Math.floor((rank-base)/Number(more[1]))*Number(up):0)+'d'+die,type});
 const degree=(label:string,name:string)=>'<strong>'+label+'</strong> The creature is '+name+' by the '+by+'.</p>';
 if(!html.includes(degree('Failure','grabbed'))||!html.includes(degree('Critical Failure','restrained')))return {refused:'an unread hold'};
 return {holds:{failure:['Grabbed'],criticalFailure:['Restrained']},
  html:html.replace(held[0],'').replace(more?.[0]??'','').replace(new RegExp(' is (?:grabbed|restrained) by the '+by+'\\.','g'),' is unaffected.'),
  at:rank=>({Grabbed:amount(few,more?.[3],rank),Restrained:amount(many,more?.[5],rank)})};
}
/** An area told as the squares of it that have plants. The board does not record where plants grow. */
const planted=/^all squares in an? (\d+)-foot-radius burst that contain plants$/;
export function readSpellArea(printed:LinkedSource,flavor:readonly string[]=[],left:readonly string[]=[],effects:readonly LinkedSource[]=[]):{data:SpellArea;unplayed:readonly string[]}|{refused:string}{
 const spell=asBurst(printed),{system}=spell,length=/^(\d+) (round|minute)s?$/.exec(String(system.duration?.value??'')),area=system.area as {type:string;value:number;details?:string;heightFt?:number}|null;
 const briefTerrain=!length&&!system.duration?.value&&/until the start of your next turn, making the area difficult terrain\./i.test(String(system.description?.value??''));
 if((!length&&!briefTerrain)||!area)return {refused:'no lasting area'};
 const plants=Number(planted.exec(area.details??'')?.[1])===area.value;
 if(area.details&&!plants&&!new RegExp('^'+area.value+'-foot(?:-radius)? (?:burst|emanation)(?:,? centered on you)?$').test(area.details))return {refused:'area'};
 let html=plainHtml(String(system.description?.value??''));
 for(const sentence of [...flavor,...left])html=html.replace(sentence,'');
 const unplayed:string[]=[],take=(form:RegExp)=>{const found=form.exec(html);if(found)html=html.replace(found[0],'');return found;};
 const held=entangling.exec(html),slowed=held?null:areaSlowing.exec(html);
 if(plants)unplayed.push('Every square of the area counts, whether or not plants grow there.');
 if(held){
  html=html.replace(held[0],'</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is unaffected.</p><p><strong>Critical Failure</strong> The creature is '+held[2]+' for 1 round.</p>').replace('Each round that a creature starts its turn','A creature that starts its turn').replace('in the area, it must','in the area must').replace('All surfaces in the area are difficult terrain.','The area is difficult terrain.');
 }
 if(slowed){
  html=html.replace(slowed[0],'</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is unaffected.</p><p><strong>Critical Failure</strong> The creature is '+slowed[2]+'.</p>').replace('The area becomes difficult terrain, similarly to a shallow bog.','The area is difficult terrain.').replace('Each round that a creature starts its turn','A creature that starts its turn').replace('in the area, it must','in the area must').replace(' against the shifting waves of thought.','.');
 }
 const ash=take(ashCloudEffects);
 const suppressesSpiritsense=take(spiritSenseSuppression);
 const grip=readGrip(html,system);
 if(grip&&'refused' in grip)return grip;
 if(grip)html=grip.html;
 const jinx=readJinx(html,system,effects);
 if(jinx&&'refused' in jinx)return jinx;
 // Whoever makes an emanation chooses whether it reaches them, and nobody asks for bad luck.
 if(jinx)html=jinx.html;
 const repeated=system.duration.sustained?sustaining.exec(html):null;
 if(repeated)html=html.replace(repeated[0],'').replace(/(^|\. |<p>)each (?=creature in the area )/,'$1Each ');
 const crashes=!repeated&&system.duration.sustained?take(crashing):null;
 if(crashes)html=html.replace(/(All creatures in the area take [^.]*? damage) as the \w+ \w+ into them\./,'$1.');
 const again=repeated||crashes,later=!!repeated?.[1]||!!crashes;
 const moved=again?undefined:readAreaMoves(html,area.value);
 if(moved&&'refused' in moved)return moved;
 if(moved)html=moved.html;
 const square=area.type==='square';
 if(square&&(area.value!==5||!moved?.moves.flies))return {refused:'area'};
 // "Any creature that ends its turn in the storm takes 2 cold damage", beside a save asked only at the cast.
 const stay=take(lingers),raise=stay&&lingersMore.exec(html);
 if(raise)html=html.replace(raise[2],'.');
 const unless=/ that isn['’]t immune to (\w+) damage(?= (?:start|begin|end))/.exec(html)?.[1];
 if(unless)html=html.replace(" that isn't immune to "+unless+' damage','').replace(' that isn’t immune to '+unless+' damage','');
 const mist=take(asMist);
 const free=readFreeMove(mist?.[1]);
 if(mist?.[1]&&!free)return {refused:'an unread move'};
 // "A creature that fails its save is also Clumsy 1 for 1 minute (Clumsy 2 on a critical failure) and takes a –10-foot status penalty to Speeds for as long as it's clumsy."
 const critical=moved&&take(alsoCritical),rider=take(alsoFails);
 if(critical)html=html.replace(/,? with a basic (\w+ save)\./,' with a $1.').replace('</p>','</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature takes half damage.</p><p><strong>Failure</strong> The creature takes full damage.</p><p><strong>Critical Failure</strong> The creature takes double damage and is '+critical[1].replace(/^(.+?) and are (.+ for \d+ rounds?)$/,'$2 and $1')+'.</p>');
 if(rider){
  const [,plain,span,worse,rest='']=rider,also=rest.replace(/ for as long as it['’]s [a-z-]+$/,' for '+span);
  // A basic save whose failures do more is told by its four results.
  html=html.replace(' with a basic ',' with a ').replace('</p>','</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature takes half damage.</p><p><strong>Failure</strong> The creature takes full damage and is '+plain+' for '+span+also+'.</p><p><strong>Critical Failure</strong> The creature takes double damage and is '+worse+' for '+span+also+'.</p>');
 }
 const casting=stay&&/When you Cast the Spell, (?=an? )/.exec(html);
 if(stay){
  if(!casting)return {refused:'damage that stays without a cast'};
  // "A burst of magical hail deals 2d8 damage to each creature in the area below the cloud (basic Reflex save)."
  html=html.replace(casting[0],'').replace(/\ban? [\w ]+? deals (?=\d)/,'The spell deals ').replace(/(creature in the area) below the \w+/,'$1');
 }
 const told=stay||moved||again||briefTerrain?['','creature','',moved&&!moved.initial?'':'when it’s created',''] as const:met.exec(html);
 if(!told)return {refused:'no meeting with the area'};
 const [whole,who,apart,when,first]=told,on=moments(when),initial=!!stay||!!again||!!briefTerrain||!!moved?.initial||/ when /.test(when);
 let once:SpellArea['once']=moved?.once??(/^the first time/i.test(whole)&&/ each round/.test(when+(first??''))?'entry':undefined);
 if(!on.length&&!stay&&!moved&&!again&&!briefTerrain||!!first&&!once)return {refused:'timing'};
 const stands=!!stay||!!moved||!!again||!!briefTerrain,enemy=/^(?:enem|foe)/i.test(who),capital=/^[A-Z]/.test(whole);
 const each=(/^living/i.test(who)?'living ':'')+(enemy?'enemy':'creature')+' in the area';
 if(!stands)html=html.replace(whole,(capital?'Each ':'each ')+each+(/ (?:it|they) $/i.test(whole)?' ':''))
  // "Creatures that start their turn within the cloud take 2d4 fire damage as their lungs fill, with a Fortitude save."
  .replace('Each '+each+' take ','Each '+each+' takes ').replace(new RegExp('(Each '+each+' takes [^.]*? damage) as [^.]*?, (with an? \\w+ save\\.)'),'$1 $2')
  .replace(new RegExp('(Each '+each+' takes [^.]*? damage) as ([^.<>@\\d]+)\\.'),(_,dealt,tale)=>story(tale)?dealt+'.':dealt+' as '+tale+'.')
  // "It takes 2d10 slashing damage", said of the creature the sentence before met.
  .replace(new RegExp('Each '+each+' is (?:[a-z-]+ )+by [^.@\\d]*\\. It takes '),'Each '+each+' takes ')
  // "The cloud deals 5d10 slashing damage to each creature in the area, with a basic Fortitude save."
  .replace(new RegExp('The \\w+ deals ([^.]*? damage)( with an? (?:basic )?\\w+ save)? to each '+each+',?( with an? (?:basic )?\\w+ save)?\\.'),(_,amount,before,after)=>'Each '+each+' takes '+amount+(before??after??'')+'.');
 if(!stands&&met.test(html))return {refused:'two meetings'};
 // "Must succeed at a Fortitude saving throw or become dazzled for 1 round (or blinded for 1 round on a critical failure)."
 const L='(?:@UUID\\[[^\\]]*\\](?:\\{[^}]*\\})?|[^.()@])+?';
 html=html.replace(new RegExp('must succeed at an? (\\w+) (?:save|saving throw) or (?:become|be) ('+L+')(?: \\(or ('+L+') on a critical failure\\))?\\.(?=(.*?)</p>)(?:.*?)</p>'),(_,save,plain,worse,rest)=>
  'must attempt a '+save+' save.'+rest+'</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is '+plain+'.</p><p><strong>Critical Failure</strong> The creature is '+(worse??plain)+'.</p>');
 html=html.replace(/(<\/strong> )The \w+['’]s (?=\w+ damage increases)/,'$1The ');
 // A Heightened line may also raise what a reviewed sentence already leaves out.
 if(left.some(l=>/\[persistent,/.test(l))&&!Object.values(system.damage??{}).some(p=>(p as {category?:unknown}).category==='persistent'))html=html.replace(/( increases by \d+d\d+) and the persistent damage increases by \d+d\d+\./,'$1.');
 // Met as its turn starts, "this turn" is over at the next end of a turn of its own.
 if(on.join()==='start'&&!initial)html=html.replace(/ this turn\.<\/p>/g,' until the end of its next turn.</p>');
 const limit=take(/ ?(?:A|Each) creature can (?:take (?:this )?damage(?: from the \w+)?|be damaged(?: this way)?|attempt this save) only once (?:per|each) (turn|round)\./i);
 if(limit){if(once)return {refused:'two limits'};once=limit[1] as 'turn'|'round';}
 const heavy=take(/ ?(?:The|This) (?:spell['’]s )?area(?: they fill)? is difficult terrain\./i)??take(/ ?All squares in the \w+ are difficult terrain\./)??take(/ ?[^.<>@\d]*(?:, making| make) the area difficult terrain(?: and (extinguish non-magical fires))?\./),difficult=!!heavy,concealment=!!mist||!!take(concealing);
 if(heavy?.[1])unplayed.push('It can '+heavy[1]+'.');
 const dismiss=take(/ ?You can Dismiss (?:the|this) \w+\./);
 const sparesOrigin=take(/ ?While confused by this effect, the creature['’]s confused actions never include harming you\./);
 const read=readSpellSave({...spell,system:{...system,...(grip||jinx?{damage:{},heightening:undefined}:{}),...(rider||critical?{defense:{save:{...system.defense?.save,basic:false}}}:{}),traits:{...system.traits,value:(system.traits?.value??[]).filter((t:string)=>t!=='aura'&&t!=='composition'&&!(jinx&&t==='misfortune'))},duration:{value:'',sustained:false},area:{type:square?'cube':area.type,value:area.value,...(area.heightFt?{heightFt:area.heightFt}:{})},description:{...system.description,value:html}}},flavor,left,effects,grip||jinx?'held':true);
 if('refused' in read)return read;
 if(!again&&read.data.ranks.some(r=>r.escapes||on.length&&r.damage.length>1||r.penalties&&initial))return {refused:'a result the area cannot give yet'};
 if(grip&&read.data.ranks.some(r=>r.damage.length||Object.values(r.outcomes as unknown as Record<string,{conditions:{name:string}[]}>).some(o=>o.conditions.length)))return {refused:'a hold beside other results'};
 const caught=(r:SpellSaveRank)=>Object.fromEntries(Object.entries(r.outcomes as unknown as Record<string,object>).map(([d,o])=>[d,{...o,conditions:(grip!.holds[d as 'failure']??[]).map(name=>({name}))}])) as unknown as SpellSaveRank['outcomes'];
 const base=read.data.ranks[0].rank,ranks=stay?read.data.ranks.map(r=>({...r,lingers:lingersAt(stay,r.rank)})):jinx?read.data.ranks.map(r=>({...r,jinx:jinx.at(r.rank)})):grip?read.data.ranks.map(r=>({...r,outcomes:caught(r),escapes:grip.holds,squeezes:grip.at(r.rank)})):read.data.ranks;
 // What stays grows with the formula its text gives; the Heightened line has to say the same.
 if(ranks.some(r=>'lingers' in r&&!r.lingers)||stay&&read.data.ranks.length>1&&(!raise||'lingers' in ranks[0]&&Number((ranks.find(r=>r.rank===base+Number(raise[1])) as {lingers?:{formula:string}}|undefined)?.lingers?.formula)-Number((ranks[0] as {lingers:{formula:string}}).lingers.formula)!==Number(raise[3])))return {refused:'damage that stays'};
 return {unplayed:[...unplayed,...read.unplayed],data:{...read.data,...(rider||critical?{basic:!!system.defense?.save?.basic}:{}),ranks:(moved?.spares?ranks.map(r=>({...r,again:without(r.outcomes,moved.spares!)})):ranks) as SpellArea['ranks'],...(again?{repeats:later?'later' as const:'soon' as const}:{}),...(moved||free?{moves:moved?.moves??free}:{}),on,initial,rounds:length?Number(length[1])*(length[2]==='minute'?10:1):1,...(system.duration.sustained?{sustained:true as const}:{}),...(dismiss?{dismissible:true as const}:{}),...(sparesOrigin?{confusedSparesOrigin:true as const}:{}),...(suppressesSpiritsense?{suppressesSpiritsense:true as const}:{}),
  ...(once?{once}:{}),...(difficult?{difficult:true as const}:{}),...(concealment?{concealment:true as const}:{}),...(apart||jinx?{excludeCaster:true as const}:{}),...(stay?{lingering:/^ ?\w+ creature that end/.test(stay[0])?'end-turn' as const:'start-turn' as const}:{}),...(unless?{unlessImmune:unless}:{}),...(held?{entangles:Number(held[1])}:{}),...(slowed?{slowsInArea:Number(slowed[1])}:{}),...(ash?{difficultForFliers:true as const,suppressesScent:true as const}:{}),...(grip?{grips:true as const}:{})}};
}

/** An area that stays and asks for no save: a cloud, difficult ground, or
 * damage for whoever is there. The engine's own terrain plays all three. */
export interface SpellGround {
 readonly target:{readonly kind:'area';readonly shape:'burst';readonly rangeFt:number};
 readonly rounds:number;readonly difficult?:true;readonly concealment?:true;readonly dismissible?:true;
 readonly damage?:{readonly type:string;readonly trigger:'start-turn'|'end-turn'|'enter-area-or-start-turn'};
 readonly ranks:readonly {readonly rank:number;readonly sizeFt:number;readonly formula?:string}[];
}
const hurting=/ ?Creatures (entering or starting|starting|ending) their turn in the [\w ]+ take (\d+)d(\d+) (\w+) damage\./;
/** Mist's own effect, told by a spell that borrows it. */
const asMist=/ (?:The [\w ]+ obscures vision, with|(?:This|It) has) the effects? of @UUID\[[^\]]*\.Mist\](?:\{[^}]*\})?(?:, except that (you can Sustain [^.]*))?\./;
export function readSpellGround(spell:LinkedSource,flavor:readonly string[]=[],left:readonly string[]=[]):{data:SpellGround;unplayed:readonly string[]}|{refused:string}{
 const {system}=spell,length=/^(\d+) (round|minute)s?$/.exec(String(system.duration?.value??'')),range=/^(\d+)(?: feet)?$/.exec(String(system.range?.value??'')),area=system.area as {type:string;value:number;details?:string}|null,height=system.heightening as {type?:string;interval?:number;damage?:Record<string,string>}|undefined;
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
 return {unplayed:[],data:{target:{kind:'area',shape:'burst',rangeFt:Number(range[1])},rounds:Number(length[1])*(length[2]==='minute'?10:1),...(difficult?{difficult:true as const}:{}),...(concealment?{concealment:true as const}:{}),...(dismiss?{dismissible:true as const}:{}),
  ...(hurt?{damage:{type:hurt[4],trigger:hurt[1]==='starting'?'start-turn' as const:hurt[1]==='ending'?'end-turn' as const:'enter-area-or-start-turn' as const}}:{}),
  ranks:Array.from({length:11-base},(_,i)=>({rank:base+i,sizeFt:area.value,...(hurt?{formula:(Number(hurt[2])+(every?Math.floor(i/every)*more:0))+'d'+hurt[3]}:{})}))}};
}
