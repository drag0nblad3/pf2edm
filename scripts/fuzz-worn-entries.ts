// Headless check of worn items' constant bonuses, AC, Speeds and resistances (slice 4.1). The oracle reads
// the raw pinned rules, with only the reviewed corrections applied, and decides
// each Foundry option itself. The live owner must give a wearer exactly those
// bonuses in every combination of circumstances, and nobody else any.
import type {CharacterSheet,Combatant,InventoryItemEntry,SkillKey} from '../src/types/pf2e';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {expectedWornSaveAcquisitions,projectWornSaveState,projectWornSkillState,setWornItemRule,wornPerceptionDefense,wornSkillModifiers,type WornCheckContext} from '../src/lib/rules/imports/wornItemModifiers';
import {wornSaveModifiers} from '../src/lib/rules/imports/wornSaveModifiers';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {wornContextualResistances,wornPassiveSource,wornPersistentResistance} from '../src/lib/rules/integration/wornResistanceEquipment';
import {wornSpeedModifiers} from '../src/lib/rules/imports/wornMovement';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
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
 const live=(r:Raw)=>r.key==='FlatModifier'&&[...skills,'perception','perception-dc',...saves,...saves.map(s=>s+'-dc')].some(s=>covers(r,s))||r.key==='FlatModifier'&&[r.selector].flat().some(s=>s==='ac'||/^(?:all|land|climb|swim)-speeds?$/.test(String(s)))||['BaseSpeed','DexterityModifierCap'].includes(String(r.key));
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
 // Best bonus of each type, as printed; a worn item never stacks with itself.
 const best=(rules:readonly Raw[])=>['item','status','circumstance'].map(t=>Math.max(0,...rules.filter(r=>r.type===t).map(r=>r.value??0)));
 const on=(selector:string,facts:readonly string[])=>played.filter(r=>[r.selector].flat().some(s=>s===selector)&&sourcePredicate(r.predicate,new Set(facts)));
 const check=(what:string,want:number,plain:number,got:(c:Combatant)=>number)=>{
  cases++;
  if(want!==plain)bonuses++;
  if(got(wearer)!==want)fail(what+': expected '+want+', got '+got(wearer));
  if(others.some(c=>got(c)!==plain))fail(what+': a creature not wearing it changes');
 };
 // AC: the armor's own item bonus and a better one compete, and a cap limits Dexterity.
 const cap=Math.min(...published.flatMap((r,i)=>r.key==='DexterityModifierCap'&&compiled.has(i)&&sourcePredicate(r.predicate,new Set())?[r.value??0]:[]),99);
 if(cap<99||played.some(r=>[r.selector].flat().includes('ac')))for(const armor of [0,1,4])for(const dexterity of [2,7])for(const verified of [true,false])
  for(const unholy of [false,true])for(const flanked of [false,true])for(const movementReaction of [false,true]){
   const own=17+dexterity+armor;
   const stand=(c:Combatant)=>({...c,x:1,y:0,zFt:0,level:5,ac:own,playerAttributes:{str:0,dex:dexterity,con:0,int:0,wis:0,cha:0},weapons:[],
    ...(verified?{armorClassBasis:{ownerId:'wearer',level:5,rank:2,dexterity,armorSource:'armor:test',armorItemBonus:armor,potency:0,dexterityCap:9}}:{})}) as unknown as Combatant;
   const foe=(id:string,x:number)=>({id,side:'enemy',x,y:0,zFt:0,level:5,conditions:[],traits:unholy?['unholy']:[],weapons:[{id:'claw',reachFt:5,isRanged:false,traits:[]}]}) as unknown as Combatant;
   const foes=[foe('foe',0),...(flanked?[foe('friend',2)]:[])];
   const facts=[...(unholy?['origin:trait:unholy']:[]),...(flanked?['self:flanked']:[]),...(movementReaction?['reaction:movement']:[])],[item,status,circumstance]=best(on('ac',facts));
   const plain=own-(flanked?2:0),change=verified?Math.min(0,cap-dexterity)+Math.max(0,item-armor):0;
   check('AC '+[armor,dexterity,verified,...facts].join(','),plain+change+status+circumstance,plain,c=>getEffectiveAC(stand(c),foes[0],[stand(c),...foes],new Map(),{ranged:false,movementReaction}).ac);
  }
 const shares:Record<string,number>={'@actor.system.movement.speeds.land.value':1,'@actor.system.movement.speeds.land.value*0.5':.5};
 // Speeds: land, an alternate Speed the wearer already has, one the item grants, and flight.
 const granted=(mode:string)=>Math.max(0,...published.flatMap((r,i)=>r.key==='BaseSpeed'&&compiled.has(i)&&r.selector===mode&&sourcePredicate(r.predicate,new Set())?[shares[String(r.value)]??0]:[]));
 const grants=(mode:string)=>entry.rules.some(r=>r.type==='BaseSpeed'&&r.data.selector===mode);
 if(grants('climb')||grants('swim')||played.some(r=>[r.selector].flat().some(s=>/-speeds?$/.test(String(s)))))for(const base of [25,30])for(const own of [undefined,20])for(const fleeing of [false,true]){
  const facts=fleeing?['self:condition:fleeing']:[],bonus=(speed:string)=>best([...on(speed,facts),...on('all-speeds',facts)]).reduce((a,b)=>a+b,0);
  const move=(c:Combatant)=>({...c,speedFt:base,level:5,actionsRemaining:3,conditions:fleeing?[{name:'Fleeing'}]:[],...(own?{alternateSpeeds:{climb:own,swim:own}}:{})}) as unknown as Combatant;
  const land=base+bonus('land-speed'),label=[base,own,...facts].join(',');
  for(const speed of ['land','climb','swim','fly'] as const)compare(speed+' Speed '+label,[...on(speed+'-speed',facts),...on('all-speeds',facts)],c=>wornSpeedModifiers(move(c),speed));
  check('land Speed '+label,land,base,c=>movementAllowanceFt(move(c),[move(c)],'stride'));
  check('fly Speed '+label,40+best(on('all-speeds',facts)).reduce((a,b)=>a+b,0),40,c=>movementAllowanceFt(move(c),[move(c)],'fly',40));
  for(const mode of ['climb','swim'] as const)if(own||grants(mode)){
   const without=movementAllowanceFt(move(others[0]),[move(others[0])],mode);
   check(mode+' Speed '+label,Math.max(own?own+bonus(mode+'-speed'):0,Math.floor(land*granted(mode))),without,c=>movementAllowanceFt(move(c),[move(c)],mode));
  }
 }
 // Resistances follow the physical item: 40 damage of each type, by a plain foe and by a swarm.
 const guards=published.flatMap((r,i)=>r.key==='Resistance'&&compiled.has(i)?[r]:[]);
 if(guards.length){
  // An item made against one of several types resists that one, and none until it is recorded.
  const flag=guards.map(r=>/rulesSelections\.(\w+)\}$/.exec(String(r.type))?.[1]).find(Boolean);
  const forms=flag?[undefined,'force',...(published as {flag?:string;choices?:{value:string}[]}[]).find(r=>r.flag===flag)!.choices!.map(c=>c.value)]:[undefined];
  for(const madeFor of forms){
   const typesOf=(r:Raw)=>[r.type].flat().flatMap(t=>String(t).startsWith('{item|')?madeFor&&madeFor!=='force'?[madeFor]:[]:[t]);
   const item={id:'worn-item',name:doc.name,equipmentSourceId:doc.id,quantity:1,carryState:'worn',invested:true,madeFor} as unknown as InventoryItemEntry;
   const carrier=(row:InventoryItemEntry)=>{const link=wornPassiveSource(row,[row]);return {id:'wearer',side:'pc',level:5,conditions:[],
    carriedItems:[{id:row.id,name:row.name,hands:1,drawAllowed:false,...(link?{wornPassiveSourceId:link.id,wornPassiveMadeFor:link.madeFor}:{})}],heldItemHands:{}} as unknown as Combatant;};
   const owner=carrier(item),without=[carrier({...item,invested:false}),carrier({...item,carryState:'stowed'}),carrier({...item,name:'Another item'}),{...owner,masterCombatantId:'x'} as Combatant];
   const physical=['bludgeoning','piercing','slashing','bleed'];
   for(const swarm of [false,true])for(const type of [...physical,'acid','cold','electricity','fire','force','mental','poison','sonic','spirit','vitality','void']){
    cases++;
    const want=Math.max(0,...guards.filter(r=>typesOf(r).some(t=>t===type||t==='physical'&&physical.includes(type))&&!r.exceptions?.includes(type)&&sourcePredicate(r.predicate,new Set(swarm?['origin:trait:swarm']:[]))).map(r=>r.value??0));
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
 }
 if(!bonuses)fail('no situation grants a bonus');
 return {cases,bonuses,failures};
}
