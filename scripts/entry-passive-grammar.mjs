// Constant abilities of a stat block: extra dice on its own Strikes, and saves
// whose degree changes. The whole text must be one of these sentences, and the
// ability's Rule Elements must state the same numbers; otherwise nothing compiles.
import {asSelf} from './entry-triggers-grammar.mjs';

const conditions=new Set(['blinded','clumsy','confused','dazzled','deafened','doomed','drained','enfeebled','fascinated','fatigued','fleeing','frightened','grabbed','immobilized','off-guard','paralyzed','prone','restrained','sickened','slowed','stunned','stupefied','unconscious']);
const damageTypes=new Set(['acid','bludgeoning','piercing','slashing','cold','electricity','fire','force','mental','poison','sonic','spirit','vitality','void']);
const saves=['fortitude','reflex','will'];
const any=options=>options.length===1?{option:options[0]}:{any:options.map(option=>({option}))};
const listed=text=>{
 const names=text.split(/,\s*(?:or\s+)?|\s+or\s+/);
 return names.every(n=>conditions.has(n))?any(names.map(n=>'target:condition:'+n)):undefined;
};
/** Which targets take the extra dice. */
function targets(text){
 if(text==='living creatures')return {option:'target:mode:living'};
 if(/^undead(?: creatures)?$/.test(text))return {option:'target:mode:undead'};
 if(text==='animals')return {option:'target:trait:animal'};
 const trait=/^creatures with the ([a-z]+) trait$/.exec(text)?.[1];
 if(trait)return {option:'target:trait:'+trait};
 const list=/^(?:creatures|targets) (?:that|who) are (.+)$/.exec(text)?.[1]??/^(.+) (?:creatures|targets)$/.exec(text)?.[1];
 return list&&listed(list);
}
function dice(text){
 const m=/^(\d+)d(4|6|8|10|12)(?: (precision|persistent bleed|[a-z]+))? damage(?: to (.+))?$/.exec(text);
 if(!m)return;
 const [,count,sides,kind,to]=m,when=to===undefined?undefined:targets(to);
 if(to!==undefined&&!when||kind&&kind!=='precision'&&kind!=='persistent bleed'&&!damageTypes.has(kind))return;
 return {when,data:{selector:'strike-damage',count:+count,sides:+sides,type:kind==='persistent bleed'?'bleed':kind==='precision'||!kind?'weapon':kind,
  category:kind==='precision'?'precision':kind==='persistent bleed'?'persistent':'ordinary',criticalOnly:false}};
}
const simplify=text=>text.toLowerCase().replace(/@damage\[(\d+d\d+)\[([a-z]+)\]\]/g,(_,d,t)=>d+(t==='untyped'?'':' '+t))
 .replace(/\ban (?:additional|extra) (?=\d)/g,'').replace(/(\d+d\d+) (?:additional|extra)\b/g,'$1').replace(/^(?:an?|the) you/,'you').replace(/^you does /,'you deals ').replace(/^you strikes /,'your strikes ').replace(/\s+/g,' ').trim().replace(/\.$/,'');
/** The ability belongs to one creature, so its opening subject may also be "the
 * creature" or any words of its name: "a morlock's Strikes" of a Morlock Tinkerer. */
function ownSubject(text,name){
 const m=/^(?:the|an?) ([a-z -]+?)(?:'s|')? (strikes deal|(?:melee|ranged) strikes deal|deals|does) /.exec(text);
 if(!m)return text;
 const words=new Set(name.toLowerCase().split(/[^a-z]+/));
 if(m[1]!=='creature'&&!m[1].split(/[ -]/).every(w=>words.has(w)||words.has(w.replace(/s$/,''))))return text;
 return (m[2].includes('strikes')?'your ':'you ')+m[2].replace('does','deals')+text.slice(m[0].length-1);
}
/** The attacks a wording names, by the slug of their published name. */
const slugOf=name=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function weaponOptions(name,attacks){
 const found=[...new Set(attacks.filter(a=>a.toLowerCase()===name||a.toLowerCase().endsWith(' '+name)).map(slugOf))];
 return found.length?any(found.map(s=>'item:slug:'+s)):undefined;
}
function strikeDice(text,attacks){
 const touch=/^your strikes (?:affect incorporeal creatures (?:with the effects of|as though etched with)|have the benefit of) a ghost touch property rune and deal (.+)$/.exec(text)?.[1];
 let range,weapon,rest=touch;
 if(!rest){
  let m;
  if((m=/^your (?:(melee|ranged) )?strikes deal (.+)$/.exec(text)))[,range,rest]=m;
  else if((m=/^you deals? (.+?) targets (?:you|it|they) hits? with (?:its|their|your) ([a-z ]+)$/.exec(text)))rest=m[1]+' targets',weapon=m[2];
  else if((m=/^you deals? (.+)$/.exec(text)))rest=m[1];
  else if((m=/^when you hits? a creature that has the (.+?) conditions? with a (melee|ranged) ([a-z ]+) strike, the strike deals (.+)$/.exec(text)))rest=m[4]+' to '+m[1]+' creatures',range=m[2],weapon=m[3];
  else if((m=/^your ([a-z -]+?) deals (.+)$/.exec(text)))[,weapon,rest]=m;
  else return;
 }
 const parts=rest.split(/,? (?:and|or) (?=\d)/).map(dice),only=weapon&&weaponOptions(weapon,attacks);
 if(!parts.every(Boolean)||weapon&&!only||!touch&&parts.length!==1)return;
 // Dice without a condition are already in the printed Strike.
 if(parts.some(p=>!p.when))return;
 return [...parts.map(p=>({type:'DamageDice',data:p.data,predicate:{all:[...(range?[{option:'item:'+range}]:[]),...(only?[only]:[]),p.when]}})),
  ...(touch?[{type:'AdjustStrike',data:{property:'property-runes',value:'ghost-touch'}}]:[])];
}
function saveDegrees(text){
 let m=/^when you rolls? a success on an? (fortitude|reflex|will|saving) (?:save|throw)(?: against an? ([a-z]+) effect)?, (?:it|he|she|they|you) gets? a critical success instead$/.exec(text),selectors,trait,adjustment={success:'one-degree-better'};
 if(m)[selectors,trait]=[m[1]==='saving'?saves:[m[1]],m[2]];
 else if((m=/^when you succeeds? against an? ([a-z]+) effect, (?:it|he|she|they|you) gets? a critical success instead$/.exec(text)))[selectors,trait]=[saves,m[1]];
 else if((m=/^you that attempts? a saving throw against an? ([a-z]+) effect can't get a result better than failure$/.exec(text)))[selectors,trait,adjustment]=[saves,m[1],{success:'to-failure',criticalSuccess:'to-failure'}];
 else return;
 return selectors.map(selector=>({type:'AdjustDegreeOfSuccess',data:{selector,adjustment},...(trait?{predicate:{option:'item:trait:'+trait}}:{})}));
}
const optionNames=(p,out=new Set())=>{
 if(typeof p==='string')out.add(p);
 else if(p&&typeof p==='object')for(const v of Object.values(p))optionNames(v,out);
 return out;
};
/** Rule Elements that only show text or remember a fact the engine already knows. */
const shown=r=>r?.key==='Note'&&/^\{item\|(?:system\.)?description(?:\.value)?\}$/.test(r.text)||r?.key==='RollOption'&&r.toggleable==='totm'&&/^target:condition:[a-z-]+$/.test(r.option);
/** Do the published Rule Elements say what the sentence says? A rule may leave
 * out the attack or range, never the numbers, damage type or targets. */
function agrees(parts,rules){
 const read=[];
 for(const r of rules??[]){
  if(shown(r))continue;
  const when=[...optionNames(r?.predicate)].filter(o=>!o.startsWith('item:melee')&&!o.startsWith('item:ranged')).sort().join();
  if(r?.key==='DamageDice')read.push(['dice',r.diceNumber+r.dieSize,r.category==='precision'?'precision':r.damageType??'weapon',when].join('|'));
  else if(r?.key==='AdjustDegreeOfSuccess')for(const s of r.selector==='saving-throw'?saves:[r.selector].flat())read.push(['degree',s,JSON.stringify(Object.entries(r.adjustment??{}).sort()),when].join('|'));
  else if(r?.key==='AdjustStrike'&&r.mode==='add'&&r.predicate===undefined)read.push(['rune',r.property,r.value].join('|'));
  else return false;
 }
 const said=parts.map(p=>{
  const when=[...optionNames(p.predicate)].filter(o=>!/^item:(?:melee|ranged|slug:)/.test(o)).sort().join();
  return p.type==='DamageDice'?['dice',p.data.count+'d'+p.data.sides,p.data.category==='precision'?'precision':p.data.type,when].join('|')
   :p.type==='AdjustDegreeOfSuccess'?['degree',p.data.selector,JSON.stringify(Object.entries(p.data.adjustment).sort()),when].join('|'):['rune',p.data.property,p.data.value].join('|');
 });
 return JSON.stringify(read.sort())===JSON.stringify(said.sort());
}
/** A printed automatic first-hit limit, not a player-facing toggle.
 * The named attack and exact Foundry dice/toggle must agree with the text. */
function firstHitDice(text,name,attacks,rules){
 const m=/^the first time the ([a-z -]+) hits with an? ([a-z -]+) attack in a round, (?:it|they) deals? (\d+)d(4|6|8|10|12) precision damage$/.exec(simplify(text));
 if(!m||Number(m[3])<1||Number(m[3])>10||!m[1].split(/[ -]/).every(w=>name.toLowerCase().split(/[^a-z]+/).includes(w))||rules.length!==2)return;
 const weapon=weaponOptions(m[2],attacks.filter(w=>w.toLowerCase()===m[2])),[toggle,die]=rules;
 if(!weapon||toggle.key!=='RollOption'||toggle.domain!=='damage'||toggle.toggleable!==true||toggle.value!==true||
    typeof toggle.option!=='string'||die.key!=='DamageDice'||die.selector!==slugOf(m[2])+'-damage'||die.category!=='precision'||
    die.damageType!==undefined||die.diceNumber!==Number(m[3])||die.dieSize!=='d'+m[4]||JSON.stringify(die.predicate)!==JSON.stringify([toggle.option])||
    Object.keys(toggle).some(k=>!['key','domain','toggleable','value','option'].includes(k))||
    Object.keys(die).some(k=>!['key','selector','category','diceNumber','dieSize','predicate'].includes(k)))return;
 return [{type:'DamageDice',data:{selector:'strike-damage',count:Number(m[3]),sides:Number(m[4]),type:'weapon',category:'precision',criticalOnly:false},
   predicate:{all:[weapon,{option:'self:round-first-hit'}]}}];
}
/** A geometry-backed TOTM option, not a user-facing toggle. Require the
 * entire passive sentence and exactly matching structured predicate/dice. */
function rangeGatedDice(text,rules){
 const m=/^(?:a|an|the) [a-z -]+(?:'s|') melee strikes and ranged strikes made against targets within their weapon's first range increment [a-z ]+ on the target, dealing (\d+)d(4|6|8|10|12) persistent ([a-z]+) damage$/.exec(simplify(text));
 if(!m||!damageTypes.has(m[3])||+m[1]<1||+m[1]>10||rules.length!==2)return;
 const option='target:range-increment:1',toggle=rules.find(r=>r.key==='RollOption'),die=rules.find(r=>r.key==='DamageDice');
 if(!toggle||toggle.option!==option||toggle.toggleable!=='totm'||Object.keys(toggle).some(k=>!['key','label','option','toggleable'].includes(k))||
    !die||die.category!=='persistent'||die.damageType!==m[3]||die.diceNumber!==+m[1]||die.dieSize!=='d'+m[2]||die.selector!=='strike-damage'||
    JSON.stringify(die.predicate)!==JSON.stringify([{or:['item:melee',option]}])||Object.keys(die).some(k=>!['key','category','damageType','diceNumber','dieSize','selector','predicate'].includes(k)))return;
 return [{type:'DamageDice',data:{selector:'strike-damage',count:+m[1],sides:+m[2],type:m[3],category:'persistent',criticalOnly:false},predicate:{any:[{option:'item:melee'},{option}]}}];
}
/** Registry-shaped parts of one constant ability, or undefined.
 * @param {string} text @param {string} name the creature
 * @param {readonly string[]} attacks names of its Strikes @param {readonly any[]} rules its Rule Elements */
export function parseCreaturePassive(text,name,attacks,rules){
 const first=firstHitDice(text,name,attacks,rules??[]);
 if(first)return first;
 const ranged=rangeGatedDice(text,rules??[]);
 if(ranged)return ranged;
 const said=ownSubject(simplify(asSelf(text,name)),name).replace(/when (?:a|an|the) you /,'when you '),parts=strikeDice(said,attacks)??saveDegrees(said);
 return parts&&agrees(parts,rules)?parts:undefined;
}
