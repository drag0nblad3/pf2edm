// Closed grammar for a mutagen: an opening, a Benefit, a Drawback and one
// duration. Each row is one whole published sentence, and every grant is read
// only from its words. One unread sentence leaves the mutagen uncompiled.
const time="([1-9][0-9]*) (round|minute|hour)s?",seconds={round:6,minute:60,hour:3600};
const span=(n,unit)=>Number(n)*seconds[unit];
const skill='acrobatics|arcana|athletics|crafting|deception|diplomacy|intimidation|lore|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery';
const energy='acid|cold|electricity|fire',bonus='\\+([1-9][0-9]*)',penalty='[-–−]([1-9])',sizes={two:2,three:3};
const slug=words=>words.replace(/ /g,'-');
const split=list=>list.split(/,? and |, /);

/** What each entry of a printed list of checks, saves and rolls changes. */
const terms=[
 [`(${skill})(?: checks)?`,([,name])=>({kind:'skill-modifier',skill:name})],
 ['all (?:skill )?checks to recall knowledge',()=>({kind:'skill-modifier',skill:'any',actions:['recall-knowledge']})],
 ['perception(?: checks)?',()=>({kind:'perception-modifier'})],
 ['initiative rolls',()=>({kind:'initiative-modifier'})],
 ['(fortitude|reflex|will) saves',([,save])=>({kind:'save-modifier',save,traits:[]})],
 ['attack rolls',()=>({kind:'attack-modifier',attacks:'all'})],
 ['strike attack rolls',()=>({kind:'attack-modifier',attacks:'strike'})],
 ['unarmed attack rolls',()=>({kind:'attack-modifier',attacks:'unarmed'})],
 ['dexterity-based attack rolls',()=>({kind:'attack-modifier',attacks:'dexterity'})],
 ['save dcs of offensive spells',()=>({kind:'spell-dc-modifier',spells:'offensive'})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** Undefined when one entry of the list is not understood. */
function each(list,type,value){
 const found=split(list.replace('weapon and unarmed attack rolls','strike attack rolls')).map(entry=>{
  for(const [pattern,build] of terms){const match=pattern.exec(entry);if(match)return {...build(match),type,value};}
 });
 return found.every(Boolean)?found:undefined;
}
const also=(grants,...more)=>grants&&[...grants,...more];
const item=(list,value)=>each(list,'item',Number(value)),drawback=(list,value,type='untyped')=>each(list,type,-Number(value));
const degree=(kind,from,to,rest)=>({kind,from,to,...rest});
const better=['criticalFailure','failure'],critical=['success','criticalSuccess'];

const openings=[
 [`for ${time} your limbs become extremely limber, letting you stretch and twist to extreme degrees at the cost of fine motor skills`,([,n,unit])=>({seconds:span(n,unit)})],
 [`for ${time} your joints loosen and bones thicken, making your body incredibly weighty and difficult to maneuver around`,([,n,unit])=>({seconds:span(n,unit)})],
 [`when created, this mutagen is attuned to one of four energy types: (${energy}), (${energy}), (${energy}), or (${energy})`,([,...options])=>({grants:[{kind:'attunement',options,chosen:'creation'}]})],
];
const benefits=[
 [`you gain an? ${bonus} item bonus to ([a-z ,-]+?), and you gain an? ${bonus} foot status bonus to your speed`,([,value,list,feet])=>also(item(list,value),{kind:'speed-modifier',type:'status',value:Number(feet),speeds:'land'})],
 [`you gain an? ${bonus} item bonus to ([a-z ]+?) and ([1-9][0-9]*) temporary hit points`,([,value,list,hp])=>also(item(list,value),{kind:'temporary-hp',value:Number(hp)})],
 ['whenever you are at maximum hit points for at least 1 full minute, you regain the temporary hit points',(_,grants)=>complete(grants,'temporary-hp',{renewsAfterFullHealthSeconds:60})],
 [`you gain an? ${bonus} item bonus to acrobatics checks to (escape), (squeeze), and (tumble through), and you increase your reach by ([1-9][0-9]*) feet`,
  ([,value,a,b,c,feet])=>[{kind:'skill-modifier',skill:'acrobatics',actions:[a,b,c].map(slug),type:'item',value:Number(value)},{kind:'reach-increase',feet:Number(feet)}]],
 [`you gain an? ${bonus} item bonus to athletics checks to (shove) and (trip), to your fortitude and reflex dcs against attempts to \\2 or \\3 you, and to saving throws against effects that attempt to force you to move or knock you prone`,
  ([,value,...actions])=>[{kind:'skill-modifier',skill:'athletics',actions,type:'item',value:Number(value)},...['fortitude','reflex'].map(save=>({kind:'save-dc-modifier',save,against:actions,type:'item',value:Number(value)})),{kind:'save-modifier',save:'all',traits:[],inflicts:['forced-movement','prone'],type:'item',value:Number(value)}]],
 ['you can attempt to (shove) or (trip) creatures up to (two|three) sizes larger than you',([,a,b,n])=>[{kind:'maneuver-size',actions:[a,b],sizes:sizes[n]}]],
 [`you gain ${bonus} item bonus to ac, a dexterity cap of \\+([0-9]) \\(as usual, use your lowest dexterity cap if you have more than one\\), and an? ${bonus} item bonus to (perception) checks`,
  ([,ac,cap,value,list])=>also([{kind:'ac-modifier',type:'item',value:Number(ac)},{kind:'dexterity-cap',value:Number(cap)}],...item(list,value))],
 ["if you're wearing armor, you still calculate your proficiency bonus to ac based on your proficiency in the armor you're wearing, even if the drakeheart mutagen has a higher item bonus",(_,grants)=>complete(grants,'ac-modifier',{proficiency:'worn-armor'})],
 ['you also gain the (final surge) action',([,name])=>[{kind:'action',action:slug(name)}]],
 [`you gain all-around vision, an? ${bonus} item bonus to visual perception checks, and low-light vision if you don't already have it`,
  ([,value])=>[{kind:'sense',sense:'all-around-vision'},{kind:'sense',sense:'low-light-vision'},{kind:'perception-modifier',traits:['visual'],type:'item',value:Number(value)}]],
 ['you gain resistance ([1-9][0-9]*) to (physical) damage \\(except (bludgeoning)\\)',([,value,damageType,except])=>[{kind:'resistance',damageType,except:[except],value:Number(value)}]],
 ['you gain resistance ([1-9][0-9]*) to the attuned energy type',([,value])=>[{kind:'resistance',damageType:'attuned',value:Number(value)}]],
 ['whenever you score a hit with a melee weapon, add (?:([1-9][0-9]*)|\\[\\[/r ([1-9]d[1-9][0-9]*)\\]\\]) damage of the attuned energy type',([,flat,dice])=>[{kind:'strike-damage',attacks:'melee-weapon',formula:flat??dice,damageType:'attuned'}]],
 ['in addition, you can end the benefits of this mutagen to unleash a @template\\[cone\\|distance:([1-9][0-9]*)\\] of energy as a ([23])-action activity',([,feet,actions])=>[{kind:'burst',area:'cone',feet:Number(feet),actions:Number(actions),ends:true,damageType:'attuned'}]],
 ['this deals \\[\\[/r ([1-9])d6\\]\\] damage of the attuned type for every full 10 minutes of duration remaining \\(maximum ([1-9][0-9]*)d6\\) to each creature in the area, with a @check\\[reflex\\|dc:([1-9][0-9])\\|basic(?:\\|name:[a-z ]+)?\\] save',
  ([,dice,most,dc],grants)=>complete(grants,'burst',{dicePerInterval:Number(dice),intervalSeconds:600,die:6,maxDice:Number(most),save:'reflex',dc:Number(dc),basic:true})],
 [`you gain an? (claw) unarmed attack \\(([1-9]d(?:4|6|8|10)) (slashing) damage\\) with the (agile) trait and a (jaws) unarmed attack \\(([1-9]d(?:4|6|8|10)) (piercing) damage\\)`,
  ([,a,clawDice,clawType,trait,b,jawsDice,jawsType])=>[{kind:'unarmed-attack',name:a,formula:clawDice,damageType:clawType,traits:[trait]},{kind:'unarmed-attack',name:b,formula:jawsDice,damageType:jawsType,traits:[]}]],
 ["striking runes don't modify the damage caused by these attacks",(_,grants)=>complete(grants,'unarmed-attack',{strikingRunes:false})],
 ['you gain weapon specialization with the claw and jaws, or greater weapon specialization if you already have weapon specialization with these unarmed attacks',(_,grants)=>complete(grants,'unarmed-attack',{specialization:true})],
 ['(?:when you roll )a success on a (fortitude) save,? you get a critical success instead(, and your critical failures on \\1 saves become failures instead)?',([,save,both])=>[degree('save-degree',...critical,{save,traits:[]}),...(both?[degree('save-degree',...better,{save,traits:[]})]:[])]],
 ['when you roll a success on a (will) save against a (mental) effect, you get a critical success instead(, and your critical failures on \\1 saves against \\2 effects become failures instead)?',
  ([,save,trait,both])=>[degree('save-degree',...critical,{save,traits:[trait]}),...(both?[degree('save-degree',...better,{save,traits:[trait]})]:[])]],
 [`this bonus improves to ${bonus} when you attempt (will) saves against (mental) effects`,([,value,save,trait])=>[{kind:'save-modifier',save,traits:[trait],type:'item',value:Number(value)}]],
 ['your critical failures on recall knowledge checks become failures instead',()=>[degree('skill-degree',...better,{skill:'any',actions:['recall-knowledge']})]],
 ['your critical failures with any of these skills become failures instead',(_,grants)=>grants.filter(g=>g.kind==='skill-modifier').map(g=>degree('skill-degree',...better,{skill:g.skill}))],
 [`you become trained in one intelligence-based skill \\[(${skill}), (${skill}), (${skill}), (${skill}), (${skill})\\], chosen at creation`,([,...skills])=>[{kind:'skill-rank',rank:'at-least-trained',chosen:'creation',skills}]],
 ['you become trained in one skill, chosen at creation',()=>[{kind:'skill-rank',rank:'at-least-trained',chosen:'creation'}]],
 [`you gain an? ${bonus} item bonus to ([a-z ,-]+)`,([,value,list])=>item(list,value)],
];
const drawbacks=[
 [`you take an? ${penalty} penalty to ([a-z ,-]+?), and an? ${penalty} penalty per damage die to all weapon(?: and unarmed attack|, unarmed attack, and (spell)) damage`,
  ([,value,list,per,spell])=>also(drawback(list,value),{kind:'damage-per-die',value:-Number(per),damage:['weapon','unarmed',...(spell?[spell]:[])]})],
 [`you take an? ${penalty} item penalty to ([a-z ,-]+)`,([,value,list])=>drawback(list,value,'item')],
 [`you take an? ${penalty} penalty to ([a-z ,-]+)`,([,value,list])=>drawback(list,value)],
 [`for ${time}, you take an? ${penalty} penalty to saving throws against effects that have the (visual) trait`,([,n,unit,value,trait],_,duration)=>span(n,unit)===duration&&[{kind:'save-modifier',save:'all',traits:[trait],type:'untyped',value:-Number(value)}]],
 [`your speeds are reduced by ([1-9][0-9]*) feet \\(minimum 5 feet\\) and you take an? ${penalty} penalty to ([a-z ]+)`,([,feet,value,list])=>also(drawback(list,value),{kind:'speed-modifier',type:'untyped',value:-Number(feet),speeds:'all'})],
 ["you take damage equal to twice your level; you can't recover hit points lost this way by any means while the mutagen lasts",()=>[{kind:'damage-taken',perLevel:2,unrecoverable:true}]],
 ['you can carry ([1-9]) less bulk than normal before becoming encumbered, and the maximum bulk you can carry is reduced by ([1-9])',([,encumbered,maximum])=>[{kind:'bulk-limit-decrease',encumbered:Number(encumbered),maximum:Number(maximum)}]],
 ["you gain the (encumbered) condition and can't remove it while under the effects of the mutagen",([,condition])=>[{kind:'condition',condition,removable:false}]],
 ['you gain weakness ([1-9][0-9]*) to the other three energy types',([,value])=>[{kind:'weakness',damageType:'not-attuned',value:Number(value)}]],
 ['choose one skill in which you are trained; for the duration, you become untrained in that skill',()=>[{kind:'skill-rank',rank:'untrained',chosen:'activation'}]],
 ['all your failures to recall knowledge become critical failures',()=>[degree('skill-degree','failure','criticalFailure',{skill:'any',actions:['recall-knowledge']})]],
];
const compile=rows=>rows.map(([source,build])=>[new RegExp('^'+source+'$'),build]);
const [opening,benefit,cost]=[openings,benefits,drawbacks].map(compile);
/** Completes every grant of a kind printed in the sentences before it, once. */
function complete(grants,kind,more){
 const found=grants.filter(g=>g.kind===kind);
 if(!found.length||found.some(g=>Object.keys(more).some(k=>g[k]!==undefined)))return;
 for(const g of found)Object.assign(g,more);
 return [];
}
const normal=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,'');
const sentences=text=>text.split(/(?<=\.)\s+/).filter(Boolean);
const read=(rows,sentence,...context)=>{for(const [pattern,build] of rows){const match=pattern.exec(normal(sentence)),found=match&&build(match,...context);if(found)return found;}};

/** @param {string} text The item's text without its Activate line and effect link.
 * @param {readonly string[]} [flavor] Exact reviewed sentences without mechanics.
 * @returns {{seconds:number,grants:object[],drawbacks:object[]}|undefined} */
export function parseMutagen(text,flavor=[]){
 const parts=/^(.*?)\s*\bBenefit (.+?) Drawback (.+?)(?: Duration (.+))?$/.exec(text);
 if(!parts)return;
 const unused=new Set(flavor),grants=[],against=[];
 let duration=0,until;
 for(const sentence of sentences(parts[1])){
  if(unused.delete(sentence))continue;
  const found=read(opening,sentence);
  if(!found||found.seconds&&duration)return;
  duration=found.seconds??duration;grants.push(...found.grants??[]);
 }
 if(parts[4]){
  const printed=new RegExp(`^${time}(?: or until you use (final surge), whichever comes first)?$`).exec(normal(parts[4]));
  if(!printed||duration)return;
  duration=span(printed[1],printed[2]);until=printed[3]&&slug(printed[3]);
 }
 for(const [text,rows,into] of [[parts[2],benefit,grants],[parts[3],cost,against]])for(const sentence of sentences(text)){
  const lasts=new RegExp(`^these effects last for ${time}$`).exec(normal(sentence));
  if(lasts){if(duration)return;duration=span(lasts[1],lasts[2]);continue;}
  const found=read(rows,sentence,into,duration);
  if(!found)return;
  into.push(...found);
 }
 // The duration can also end with the action the mutagen grants.
 if(until&&!complete(grants,'action',{ends:true}))return;
 return unused.size||!duration?undefined:{seconds:duration,grants,drawbacks:against};
}
