// A spellheart: a permanent item affixed to a weapon or a suit of armor. Its
// text has a fixed layout (the item's own statistics, what it does on armor, what
// it does on a weapon, and the spells it casts), so one reader serves them all.
// The numbers of the armor and weapon benefits come from the linked Foundry
// effects; a sentence of the item must state each one.
import type {EffectDefinition,Json,RuleElement,RuleSource} from '../src/lib/rules/core/contracts';
import {afterItemSpell,type SpellheartGrant} from '../src/lib/rules/imports/spellheartRules';
import {variantRules} from './entry-linked-effect';
import {statedBonuses,statedResistances} from './entry-worn-grammar.mjs';

type Rule=Record<string,unknown>;
interface Doc {readonly id:string;readonly name:string;readonly pack?:string;readonly system:Readonly<Record<string,any>>} // eslint-disable-line @typescript-eslint/no-explicit-any
export interface SpellFacts {readonly n:string;readonly a?:string;readonly t:readonly string[];readonly sv?:string;
 /** It can be cast on the battle board. */
 readonly battle?:boolean}
export interface HeartSpell {readonly name:string;readonly cost:number;readonly traits:readonly string[];readonly daily:boolean;readonly effect:EffectDefinition}
export interface Spellheart {
 /** What the wearer of the armor always has: published rules, and the sentence that must state them. */
 readonly armor:{readonly rules:readonly Rule[];readonly text:string};
 readonly after:readonly Pick<RuleElement,'id'|'type'|'source'|'data'>[];
 readonly spells:readonly HeartSpell[];readonly unplayed:readonly string[]}
export const isSpellheart=(d:Doc&{type?:string}):boolean=>d.type==='equipment'&&(d.system.traits?.value??[]).includes('spellheart')&&/^affixed-to-/.test(String(d.system.usage?.value));

const tidy=(s:string)=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/\s+([,.;])/g,'$1').trim();
const effectLink=/@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.([^\]]+)\](?:\{[^}]*\})?/g,checkLine=/<p>\s*(?:@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]+\](?:\{[^}]*\})?|@Check\[[^\]]*\](?:\{[^}]*\})?)\s*<\/p>/g;
/** The published rules that belong to this strength of the item. A choice of
 * weapon is the one it is affixed to, and a larger die replaces the smaller. */
function ownRules(d:Doc,effect:Doc):readonly Rule[]|undefined{
 const all=(effect.system.rules??[]) as Rule[],names=(r:Rule)=>Array.isArray(r.choices);
 const read=variantRules(d,{...effect,system:{...effect.system,rules:all.filter(r=>r.key!=='ChoiceSet'||names(r))}});
 if('refused' in read)return;
 const slugged=all.filter(r=>r.key==='DamageDice'&&r.slug!==undefined).length,larger=read.filter(r=>r.key==='DamageAlteration');
 if(!larger.length)return read;
 const dice=read.filter(r=>r.key!=='DamageAlteration');
 return slugged===1&&dice.length===1&&larger.every(r=>r.mode==='upgrade'&&r.property==='dice-faces'&&Number.isSafeInteger(r.value))?[{...dice[0],dieSize:'d'+Math.max(...larger.map(r=>Number(r.value)))}]:undefined;
}
const spellWords='(?:a|an) ([a-z]+(?:-[a-z]+)?(?: or [a-z]+)?) spell|a spell',opening=new RegExp("^(?:after you cast (?:"+spellWords+")|after casting a spell) by activating the [a-z' ]+?, (.*)$",'i');
/** "Until the end of your next turn" and the other lengths they print. */
const lengths:readonly (readonly [RegExp,SpellheartGrant['until']])[]=[[/ until (?:the )?end of your next turn$/,'end-of-next-turn'],[/ until the (?:start|beginning) of your next turn$/,'start-of-next-turn'],[/ for (?:the next minute|1 minute)$/,60],[/ for 3 rounds$/,18]];
const damage='(?:acid|bludgeoning|cold|electricity|fire|force|mental|physical|piercing|poison|slashing|sonic|spirit|vitality|void)';
const listed=(s:string)=>s.split(/,? and |, /).filter(Boolean);
const die=/^(?:(\d+)d(\d+)|(\d+))$/;
/** One benefit that follows a spell cast from the heart, read whole. */
function afterCast(host:'armor'|'weapon',text:string):SpellheartGrant|undefined{
 const all=tidy(text).toLowerCase().replace(/\.$/,''),spared=all.replace(/\. attacks by incorporeal creatures \(such as a ghost's ghostly hand\) count as ghost touch$/,''),said=opening.exec(spared);
 if(!said)return;
 const words=said[1]==='non-cantrip'?undefined:said[1]?.split(' or '),timed=lengths.find(([p])=>p.test(said[2].replace(/, or double the resistance for a non-cantrip spell$/,'')));
 if(!timed)return;
 const doubled=/, or double the resistance for a non-cantrip spell$/.test(said[2]),body=said[2].replace(/, or double the resistance for a non-cantrip spell$/,'').replace(timed[0],'');
 const base={host,...(words?{traits:words}:{}),...(said[1]==='non-cantrip'?{noCantrip:true as const}:{}),until:timed[1]};
 if(host==='weapon'){
  const m=new RegExp('^your strikes with the weapon(?: it\'s attached to)? deal (?:an additional )?(?:@damage\\[)?([0-9d]+)(?:\\[(?:(persistent),)?([a-z]+)\\]\\])?(?: (persistent))?(?: ([a-z]+))? damage$').exec(body);
  if(m){
   const type=m[3]??m[5],persistent=!!(m[2]??m[4]);
   return die.test(m[1])&&type&&(!m[3]||!m[5])&&(new RegExp('^'+damage+'$').test(type)||type==='bleed'&&persistent)?{...base,damage:{formula:m[1],type,...(persistent?{persistent:true as const}:{})}}:undefined;
  }
  const rune=/^(?:the affixed weapon gains the effects of the ghost touch|your strikes with the weapon gain the «?([a-z]+)»?) property rune$/.exec(body);
  return rune?{...base,runes:[rune[1]??'ghost-touch']}:undefined;
 }
 if(/^(?:you are surrounded by a fine mist\. )?you become «?concealed»?$/.test(body))return {...base,concealed:true};
 const m=/^you gain resistance (\d+) to (.*)$/.exec(body);
 if(!m)return;
 const scope=/^attacks and effects from (undead) creatures$/.exec(m[2]),except=/^(?:all )?physical damage \(except (adamantine|«?ghost touch»?)\)$/.exec(m[2]),types=listed(m[2]);
 const ghost=!!except&&except[1]!=='adamantine';
 if(ghost!==(spared!==all))return;
 const resistance:Omit<NonNullable<SpellheartGrant['resistance']>,'value'>|undefined=scope?{types:['all'],origin:scope[1]}:except?{types:['physical'],except:ghost?'ghost-touch':'adamantine'}:types.every(t=>new RegExp('^'+damage+'$').test(t))?{types}:undefined;
 return resistance?{...base,resistance:{value:Number(m[1]),...resistance,...(doubled?{doubled:true as const}:{})}}:undefined;
}
/** Whether the linked effect gives the same numbers as the sentence. */
function agrees(grant:SpellheartGrant,rules:readonly Rule[]|undefined,all:readonly Rule[]):boolean{
 const {resistance:twice}=grant;
 // Its sheet asks whether the spell was a cantrip and offers both amounts.
 if(twice?.doubled)return all.some(r=>r.key==='Resistance'&&r.type===twice.types.join()&&JSON.stringify(r.exceptions??[])===JSON.stringify(twice.except?[twice.except]:[]))&&[1,2].every(n=>all.some(r=>Array.isArray(r.choices)&&r.choices.some(c=>(c as Rule).value===n*twice.value)));
 if(!rules)return false;
 if(grant.damage){
  const [r,...rest]=rules,{formula,type,persistent}=grant.damage,given=r?.key==='DamageDice'?String(r.diceNumber)+String(r.dieSize):r?.key==='FlatModifier'?String(r.value):undefined;
  // Bleed is persistent whether or not the rule says so.
  return !rest.length&&given===formula&&r.damageType===type&&(r.category==='persistent'||type==='bleed')===!!persistent;
 }
 if(grant.runes)return JSON.stringify(rules.map(r=>r.key==='AdjustStrike'&&r.property==='property-runes'?r.value:undefined))===JSON.stringify(grant.runes);
 if(grant.resistance){
  const {types,value,origin,except}=grant.resistance,given=rules.filter(r=>r.key==='Resistance'&&r.predicate===undefined);
  return given.length===rules.length&&rules.length>0&&given.every(r=>r.value===value)&&(origin?JSON.stringify(rules).includes('origin:trait:'+origin):[...given.flatMap(r=>r.type)].sort().join()===[...types].sort().join()&&JSON.stringify(given.flatMap(r=>(r.exceptions as unknown[]|undefined)?.filter(e=>typeof e==='string')??[]))===JSON.stringify(except?[except]:[]));
 }
 return !!grant.concealed;
}
/** The same rules, read from the text of a heart that links no effect. */
const statedRules=(text:string):readonly Rule[]=>[...(statedResistances(text) as {types:string[];value:number}[]).map(r=>({key:'Resistance',type:r.types,value:r.value})),
 ...(statedBonuses(text) as {type:string;value:number;groups:{selectors:Iterable<string>;options:Set<string>}[]}[]).flatMap(b=>b.groups.map(g=>({key:'FlatModifier',selector:[...g.selectors],type:b.type,value:b.value,...(g.options.size?{predicate:[{or:[...g.options]}]}:{})})))];
const label=/<strong>\s*(Armor|Weapon|Melee(?: Weapon)?|Ranged Weapon)\s*<\/strong>/g;
export function readSpellheart(d:Doc,effects:(name:string)=>Doc|undefined,plain:(html:string)=>string,spells:ReadonlyMap<string,SpellFacts>,source:RuleSource):Spellheart{
 const html=String(d.system.description?.value??''),[head,...blocks]=html.split(/(?=<p>\s*<strong>\s*Activate)/),unplayed:string[]=[];
 const linked=new Map([...html.matchAll(effectLink)].map(m=>[m[1],effects(m[1])] as const)),forHost=(host:string)=>[...linked].filter(([name])=>new RegExp('\\b'+host+'\\b').test(name)).flatMap(([,e])=>e??[]);
 const labels=[...head.matchAll(label)],section=(name:string)=>{const i=labels.findIndex(m=>m[1]===name);return i<0?undefined:tidy(plain(head.slice(labels[i].index+labels[i][0].length,labels[i+1]?.index).replace(checkLine,' ')));};
 for(const m of labels)if(!['Armor','Weapon'].includes(m[1]))unplayed.push(m[1]+': '+section(m[1]));
 const intro=tidy(plain(head.slice(0,labels[0]?.index))),number=(p:RegExp)=>{const m=p.exec(intro);return m?Number(m[1]):undefined;};
 const attack=number(/spell attack (?:modifier|roll|bonus) of any spell cast by activating this item is (?:\[\[[^\]]*\]\]\{)?\+(\d+)/i),dc=number(/spell DC (?:of any spell cast by activating this item )?is (\d+)/i),found:HeartSpell[]=[];
 for(const block of blocks){
  const said=tidy(plain(block.replace(checkLine,' ').replace(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]*)\](?:\{[^}]*\})?/g,'«$1»')));
  const m=/^Activate Cast a Spell(?: Frequency (once per day))?;? Effect You cast (?:an? )?(?:(\d+)(?:st|nd|rd|th)[- ]rank )?«([^»]+)»(?: \(@Check\[[^\]]*\]\))?\.*$/i.exec(said),facts=m&&spells.get(m[3]),cost=Number(facts?.a);
  // Each spell needs the item's own attack modifier or DC, and one casting
  // time. A ranked spell with no printed limit is a misprint, not a free one.
  if(!m||!facts||![1,2,3].includes(cost)||facts.t.includes('attack')&&attack===undefined||facts.sv&&dc===undefined||!m[1]&&!facts.t.includes('cantrip')||found.some(s=>s.name===facts.n)){unplayed.push(said);continue;}
  found.push({name:facts.n,cost,traits:facts.t.filter(t=>t==='concentrate'||t==='manipulate'),daily:!!m[1],
   effect:{id:'spell',type:'item.spell',data:{spell:facts.n,...(m[2]?{rank:Number(m[2])}:{}),on:'choice',spellheart:true,...(dc===undefined?{}:{dc}),...(facts.t.includes('attack')?{attack:attack as Json}:{})}}});
 }
 // A benefit that follows a kind of spell the heart never casts in a fight is never had.
 const casts=found.map(f=>spells.get(f.name)!).filter(f=>f.battle),castsOne=(g:SpellheartGrant)=>casts.some(f=>(!g.traits||g.traits.some(x=>f.t.includes(x)))&&!(g.noCantrip&&f.t.includes('cantrip')));
 const after:Spellheart['after'][number][]=[];
 let armor:Spellheart['armor']={rules:[],text:''};
 for(const [name,host] of [['Armor','armor'],['Weapon','weapon']] as const){
  const text=section(name);
  if(!text)continue;
  const effect=forHost(name),rules=effect.length===1?ownRules(d,effect[0]):undefined;
  if(!/^(?:\([a-z, ]+\) )?(?:After|When|If)\b/.test(text)){
   if(host==='armor'){const own=effect.length?rules:statedRules(text);armor={rules:own??[],text};if(!own?.length)unplayed.push(name+': '+text);}
   else unplayed.push(name+': '+text);
   continue;
  }
  const grant=afterCast(host,text.replace(/^\([a-z, ]+\) /,''));
  // Some hearts have no effect of their own, and concealment has no numbers to restate.
  if(grant&&castsOne(grant)&&(!effect.length||grant.concealed||agrees(grant,rules,effect[0].system.rules)))after.push({id:d.id+'/after-spell:'+host,type:afterItemSpell,source,data:grant as unknown as RuleElement['data']});
  else unplayed.push(name+': '+text);
 }
 return {armor,after,spells:found,unplayed};
}
