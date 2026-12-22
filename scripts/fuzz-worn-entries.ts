// Headless check of worn items' constant bonuses and resistances (slice 4.1). The oracle reads
// the raw pinned rules, with only the reviewed corrections applied, and decides
// each Foundry option itself. The live owner must give a wearer exactly those
// bonuses in every combination of circumstances, and nobody else any.
import type {CharacterSheet,Combatant,InventoryItemEntry,SkillKey} from '../src/types/pf2e';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {expectedWornSaveAcquisitions,projectWornSaveState,projectWornSkillState,setWornItemRule,wornPerceptionDefense,wornSkillModifiers,type WornCheckContext} from '../src/lib/rules/imports/wornItemModifiers';
import {wornSaveModifiers} from '../src/lib/rules/imports/wornSaveModifiers';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {wornContextualResistances,wornPassiveSource,wornPersistentResistance} from '../src/lib/rules/integration/wornResistanceEquipment';
import {ignoresSneakCover} from '../src/lib/rules/imports/wornRules';
import type {SourceDoc} from './compile-entries';
import type {WornCorrection} from './entry-worn-rules';
import {sourcePredicate} from './fuzz-passive-rules';

const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const saves=['fortitude','reflex','will'] as const;
type Raw={key?:string;selector?:string|string[];type?:string|string[];exceptions?:string[];value?:number;predicate?:unknown;option?:string;toggleable?:boolean};
const names=(raw:unknown,out=new Set<string>()):Set<string>=>{
 if(typeof raw==='string')out.add(raw);
 else if(raw&&typeof raw==='object'&&!('lte' in raw))for(const v of Object.values(raw))names(v,out);
 return out;
};
const covers=(rule:Raw,statistic:string)=>[rule.selector].flat().some(s=>s===statistic||s==='saving-throw'&&(saves as readonly string[]).includes(statistic)||s==='skill-check'&&skills.includes(statistic));
/** Range limits are the only numbers worn rules compare. */
const inRange=(raw:unknown,distance:number|undefined):boolean=>!Array.isArray(raw)||raw.every(p=>!p||typeof p!=='object'||!('lte' in p)||distance!==undefined&&distance<=(p.lte as [string,number])[1]);
const holds=(rule:Raw,on:ReadonlySet<string>,distance?:number)=>inRange(rule.predicate,distance)&&
 sourcePredicate(Array.isArray(rule.predicate)?rule.predicate.filter(p=>!p||typeof p!=='object'||!('lte' in p)):rule.predicate,on);
const traitOf=(o:string)=>o.replace(/^item:trait:/,'');
const performance:Record<string,string>={acting:'perform:acting',orating:'perform:orating','performing-comedy':'perform:comedy',singing:'perform:singing','action:perform:oratory':'perform:orating','action:disable-device':'disable-a-device'};
const actionOf=(o:string)=>performance[o]??(o.startsWith('action:')?o.slice(7):undefined);
const subsets=<T>(all:readonly T[]):T[][]=>all.length>7?[[],[...all],...all.map(x=>[x]),...all.map(x=>all.filter(y=>y!==x))]:Array.from({length:2**all.length},(_,i)=>all.filter((_,j)=>i&1<<j));
/** Each bonus once, however many alternatives state it. */
const list=(rows:readonly {type:string;value:number;index:number}[])=>[...new Map(rows.map(r=>[r.index,r.index+':'+r.type+':'+r.value])).values()].sort().join(' ');
const indexOf=(source:string)=>Number(/\/rule:(\d+)$/.exec(source)?.[1]);

export interface WornResult {readonly cases:number;readonly bonuses:number;readonly failures:readonly string[]}
export function checkWornEntry(entry:CompiledEntry,doc:SourceDoc,corrections:readonly WornCorrection[]=[]):WornResult{
 const failures:string[]=[],fail=(text:string)=>{if(failures.length<5)failures.push(entry.sourceId+': '+text);};
 const published=[...(doc.system.rules??[]) as Raw[]],toggles=new Set(published.filter(r=>r.key==='RollOption'&&r.toggleable).map(r=>r.option));
 for(const c of corrections)if(c.rule)published[c.index]=c.rule as Raw;
 const compiled=new Set(entry.rules.map(r=>Number(/\/rule:(\d+):/.exec(r.id)![1])));
 const played=published.flatMap((r,index)=>r.key==='FlatModifier'&&compiled.has(index)?[{...r,type:r.type as string|undefined,index}]:[]);
 const live=(r:Raw)=>r.key==='FlatModifier'&&[...skills,'perception','perception-dc',...saves,...saves.map(s=>s+'-dc')].some(s=>covers(r,s));
 published.forEach((r,i)=>{if((live(r)||r.key==='Resistance')&&!compiled.has(i)&&!entry.unresolvedClauses.some(c=>c.startsWith('Rule '+i+' ')))fail('rule '+i+' is neither played nor listed');});
 if(entry.worn?.usage!==doc.system.usage?.value||entry.worn?.invested!==(doc.system.traits?.value??[]).includes('invested')||entry.worn?.publication!==doc.publication?.title)fail('worn use differs from the source');

 const bare={id:'wearer',name:'Wearer',className:'Fighter',level:5,equipment:[doc.name],inventory:[],companions:[],wornItemRules:[],perception:10,
  passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,
  skills:Object.fromEntries(skills.map(s=>[s,{modifier:10,profRank:1}]))} as unknown as CharacterSheet;
 const worn=setWornItemRule(bare,entry.sourceId,true);
 const place=(pc:CharacterSheet)=>({id:'comb-pc-wearer',sourceCharacterId:'wearer',side:'pc',conditions:[],perception:10,wornSkillState:projectWornSkillState(pc),
  wornSaveState:projectWornSaveState(pc),wornSaveAcquisition:expectedWornSaveAcquisitions([pc]).get('comb-pc-wearer')}) as unknown as Combatant;
 const wearer=place(worn),others=[place(bare),place({...worn,equipment:[]}),...(entry.worn?.invested?[place({...worn,wornItemRules:[{sourceId:entry.sourceId,invested:false}]})]:[])];
 let cases=0,bonuses=0;
 const compare=(what:string,expected:readonly {type?:string;value?:number;index:number}[],got:(c:Combatant)=>readonly {source:string;type:string;value:number}[])=>{
  cases++;
  const want=list(expected.map(r=>({index:r.index,type:r.type??'untyped',value:r.value??0})));
  const read=(c:Combatant)=>list(got(c).filter(m=>m.source.startsWith(entry.sourceId+'/')).map(m=>({...m,index:indexOf(m.source)})));
  if(want)bonuses++;
  if(read(wearer)!==want)fail(what+': expected ['+want+'], got ['+read(wearer)+']');
  if(others.some(c=>read(c)))fail(what+': a creature not wearing it gains it');
 };
 for(const statistic of [...skills,'perception']){
  const rules=played.filter(r=>covers(r,statistic)||statistic==='perception'&&covers(r,'perception-dc'));
  if(!rules.length)continue;
  const options=[...new Set(rules.flatMap(r=>[...names(r.predicate)]))].filter(o=>!toggles.has(o));
  const actions=[...new Set(options.flatMap(o=>actionOf(o)??[]))],facts=options.filter(o=>!actionOf(o));
  for(const action of [undefined,'unrelated',...actions])for(const present of subsets(facts))for(const distance of [undefined,30,35]){
   const on=new Set([...present,...options.filter(o=>actionOf(o)!==undefined&&(actionOf(o)===action||actionOf(o)==='perform'&&action?.startsWith('perform')))]);
   const traits=present.filter(o=>/^target:(?:trait|mode):/.test(o)).map(o=>o.split(':')[2]),states=present.filter(o=>o.startsWith('target:condition:')).map(o=>o.split(':')[2]);
   if(states.length>1)continue; // a target is hidden or undetected, not both
   const context:WornCheckContext={action,visual:present.some(o=>traitOf(o)==='visual'),auditory:present.some(o=>traitOf(o)==='auditory'),
    itemTraits:present.filter(o=>o.startsWith('item:trait:')).map(traitOf),target:{traits,state:states[0],distanceFt:distance}};
   const label=statistic+' '+[action,...present,distance].join(',');
   compare(label,rules.filter(r=>covers(r,statistic)&&holds(r,on,distance)),c=>wornSkillModifiers(c,statistic as SkillKey|'perception',context)?.candidates??[]);
  }
 }
 // Hide and Sneak roll against the wearer's Perception DC.
 const mark=corrections.some(c=>(c.rule as Raw|undefined)?.option===ignoresSneakCover);
 for(const action of ['hide','sneak'] as const){
  compare('Perception DC, '+action,played.filter(r=>covers(r,'perception-dc')&&holds(r,new Set(['action:'+action]))),c=>wornPerceptionDefense(c,action).candidates);
  if(wornPerceptionDefense(wearer,action).suppressSneakCover!==(mark&&action==='sneak'))fail('cover against '+action);
 }
 for(const save of saves)for(const dc of [false,true]){
  const rules=played.filter(r=>covers(r,save)||dc&&covers(r,save+'-dc'));
  if(!rules.length)continue;
  const options=[...new Set(rules.flatMap(r=>[...names(r.predicate)]))].filter(o=>!toggles.has(o));
  for(const present of subsets(options)){
   const has=(o:string)=>present.includes(o),named=(prefix:string)=>present.filter(o=>o.startsWith(prefix)).map(o=>o.slice(prefix.length));
   const outcome=/^(?:origin:|inflicts:|forced-movement$|item:magical$|initial-disease-exposure$)/;
   const effect=present.filter(o=>!outcome.test(o)).map(traitOf),both=options.filter(o=>!outcome.test(o)&&effect.includes(traitOf(o)));
   compare((dc?'DC ':'')+save+' '+present.join(','),rules.filter(r=>holds(r,new Set([...present,...both]))),
    c=>wornSaveModifiers(c,save,effect,{defenseDC:dc,forcedMovement:has('forced-movement'),inflictsProne:has('inflicts:prone'),magical:has('item:magical'),initialDiseaseExposure:has('initial-disease-exposure'),
     inflictedConditions:named('inflicts:').filter(c=>c!=='prone').map(c=>c[0].toUpperCase()+c.slice(1))},named('origin:trait:')).candidates);
  }
 }
 // Resistances follow the physical item: 40 damage of each type, by a plain foe and by a swarm.
 const guards=published.flatMap((r,i)=>r.key==='Resistance'&&compiled.has(i)?[r]:[]);
 if(guards.length){
  const item={id:'worn-item',name:doc.name,equipmentSourceId:doc.id,quantity:1,carryState:'worn',invested:true} as unknown as InventoryItemEntry;
  const carrier=(row:InventoryItemEntry)=>{const link=wornPassiveSource(row,[row]);return {id:'wearer',side:'pc',level:5,conditions:[],
   carriedItems:[{id:row.id,name:row.name,hands:1,drawAllowed:false,...(link?{wornPassiveSourceId:link.id}:{})}],heldItemHands:{}} as unknown as Combatant;};
  const owner=carrier(item),without=[carrier({...item,invested:false}),carrier({...item,carryState:'stowed'}),carrier({...item,name:'Another item'}),{...owner,masterCombatantId:'x'} as Combatant];
  const physical=['bludgeoning','piercing','slashing','bleed'];
  for(const swarm of [false,true])for(const type of [...physical,'acid','cold','electricity','fire','force','mental','poison','sonic','spirit','vitality','void']){
   cases++;
   const want=Math.max(0,...guards.filter(r=>[r.type].flat().some(t=>t===type||t==='physical'&&physical.includes(type))&&!r.exceptions?.includes(type)&&sourcePredicate(r.predicate,new Set(swarm?['origin:trait:swarm']:[]))).map(r=>r.value??0));
   const taken=(c:Combatant)=>resolveDamagePackets({...c,resistances:wornContextualResistances(c,{side:'enemy',traits:swarm?['swarm']:[]},{direct:true,damageType:type})},[{type,amount:40}]).total;
   if(want)bonuses++;
   if(taken(owner)!==40-want)fail(type+(swarm?' from a swarm':'')+': expected resistance '+want+', took '+taken(owner)+' of 40');
   if(without.some(c=>taken(c)!==40))fail(type+': a creature not wearing it resists');
  }
  const lasting=Math.max(0,...guards.filter(r=>r.type==='persistent-damage'&&sourcePredicate(r.predicate,new Set())).map(r=>r.value??0));
  cases++;
  if(lasting)bonuses++;
  if(wornPersistentResistance(owner)!==lasting||without.some(c=>wornPersistentResistance(c)))fail('persistent damage: expected resistance '+lasting);
 }
 if(!bonuses)fail('no situation grants a bonus');
 return {cases,bonuses,failures};
}
