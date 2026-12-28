// Headless check of worn items' constant bonuses, AC, Speeds and resistances (slice 4.1). The oracle reads
// the raw pinned rules, with only the reviewed corrections applied, and decides
// each Foundry option itself. The live owner must give a wearer exactly those
// bonuses in every combination of circumstances, and nobody else any.
import type {CharacterSheet,Combatant,InventoryItemEntry,SkillKey} from '../src/types/pf2e';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {expectedWornSaveAcquisitions,projectWornSaveState,projectWornSkillState,resolveWornItemModifier,setWornItemRule,wornPerceptionDefense,wornSkillModifiers,type WornCheckContext} from '../src/lib/rules/imports/wornItemModifiers';
import {combatWornLoreModifiers,wornLoreItemSource,wornLoreModifiers} from '../src/lib/rules/imports/wornLoreModifiers';
import {planBombStrike} from '../src/lib/rules/integration/alchemistActions';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {wornSaveModifiers} from '../src/lib/rules/imports/wornSaveModifiers';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {wornContextualResistances,wornPassiveSource,wornPersistentResistance} from '../src/lib/rules/integration/wornResistanceEquipment';
import {wieldedHealSpellBonus,wieldedRecoveryDC,wieldedSaveModifiers,wieldedSkillModifiers} from '../src/lib/rules/imports/wieldedItems';
import {wornSpeedModifiers} from '../src/lib/rules/imports/wornMovement';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {ignoresSneakCover} from '../src/lib/rules/imports/wornRules';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import type {SourceDoc} from './compile-entries';
import type {WornCorrection} from './entry-worn-rules';
import {sourcePredicate} from './fuzz-passive-rules';

const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const saves=['fortitude','reflex','will'] as const;
type Raw={key?:string;selector?:string|string[];type?:string|string[];exceptions?:string[];value?:number;predicate?:unknown;option?:string;toggleable?:boolean;damageCategory?:string;selectors?:string};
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
 // "The resonant power grants you a +1 item bonus to Deception checks."
 const text=doc.system.description?.value?.replace(/<[^>]*>/g,' ')??'',resonance=/resonant power grants you an? \+(\d+) item bonus to (\w+) checks/i.exec(text);
 const resonates=(r:Raw)=>!!resonance&&r.key==='FlatModifier'&&r.predicate===undefined&&[r.selector].flat().join()===resonance[2].toLowerCase();
 const played=published.flatMap((r,index)=>r.key==='FlatModifier'&&compiled.has(index)&&!resonates(r)?[{...r,type:r.type as string|undefined,index}]:[]);
 // "When you pull up the hood ... (an Interact action)": the published toggle is the hood itself.
 const hooded=/When you pull up the hood of this [\w ]+ \(an Interact action\)/.test(text.replace(/\s+/g,' '));
 const live=(r:Raw)=>r.key==='FlatModifier'&&[...skills,'perception','perception-dc',...saves,...saves.map(s=>s+'-dc')].some(s=>covers(r,s))||r.key==='FlatModifier'&&[r.selector].flat().some(s=>s==='ac'||/^(?:all|land|climb|swim)-speeds?$/.test(String(s)))||['BaseSpeed','DexterityModifierCap'].includes(String(r.key))||[r.selector].flat().some(s=>String(s).endsWith('-lore')||s==='alchemical-bomb-base-damage')||r.selectors==='alchemical-bomb-base-attack-roll';
 published.forEach((r,i)=>{if((live(r)||r.key==='Resistance')&&!compiled.has(i)&&!entry.unresolvedClauses.some(c=>c.startsWith('Rule '+i+' ')))fail('rule '+i+' is neither played nor listed');});
 const wielded=doc.type==='weapon';
 if(entry.worn?.usage!==(wielded?'wielded weapon':doc.system.usage?.value)||entry.worn?.invested!==(doc.system.traits?.value??[]).includes('invested')||entry.worn?.publication!==doc.publication?.title)fail('worn use differs from the source');

 const bare={id:'wearer',name:'Wearer',className:'Fighter',level:5,equipment:[doc.name],inventory:[],companions:[],wornItemRules:[],perception:10,
  passiveItemBase:'pathbuilder-skill-perception-v1',...(hooded?{keptUp:{'worn-hood':'on'}}:{}),passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,
  skills:Object.fromEntries(skills.map(s=>[s,{modifier:10,profRank:1}]))} as unknown as CharacterSheet;
 const worn=setWornItemRule(bare,entry.sourceId,true);
 const place=(pc:CharacterSheet)=>({id:'comb-pc-wearer',sourceCharacterId:'wearer',side:'pc',conditions:[],perception:10,wornSkillState:projectWornSkillState(pc),
  wornSaveState:projectWornSaveState(pc),wornSaveAcquisition:expectedWornSaveAcquisitions([pc]).get('comb-pc-wearer')}) as unknown as Combatant;
 /** A staff in someone's hand; it counts for nobody who merely owns it. */
 const wield=(changes:object={})=>({id:'comb-pc-wearer',sourceCharacterId:'wearer',side:'pc',conditions:[],perception:10,weapons:[{id:'staff',name:doc.name,equipmentSourceId:doc.id,traits:[]}],heldWeaponHands:{staff:1},heldItemHands:{},carriedItems:[],daily:{staff:{name:doc.name}},...changes}) as unknown as Combatant;
 const idle=[{heldWeaponHands:{}},{weapons:[]},{masterCombatantId:'x'},{side:'enemy'}].map(wield);
 const wearer=wielded?wield():place(worn),others=wielded?idle:[place(bare),place({...worn,equipment:[]}),...(entry.worn?.invested?[place({...worn,wornItemRules:[{sourceId:entry.sourceId,invested:false}]})]:[])];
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
  const options=[...new Set(rules.flatMap(r=>[...names(r.predicate)]))].filter(o=>!toggles.has(o)),up=hooded?[...toggles] as string[]:[];
  if(hooded){cases++;if(wornSkillModifiers(place({...worn,keptUp:{}}),statistic as SkillKey|'perception',{action:'impersonate'})?.candidates.some(m=>m.source.startsWith(entry.sourceId+'/')))fail(statistic+': the hood works while it is down');}
  const actions=[...new Set(options.flatMap(o=>actionOf(o)??[]))],facts=options.filter(o=>!actionOf(o));
  for(const action of [undefined,'unrelated',...actions])for(const present of subsets(facts))for(const distance of [undefined,30,35]){
   const on=new Set([...up,...present,...options.filter(o=>actionOf(o)!==undefined&&(actionOf(o)===action||actionOf(o)==='perform'&&action?.startsWith('perform')))]);
   const traits=present.filter(o=>/^target:(?:trait|mode):/.test(o)).map(o=>o.split(':')[2]),states=present.filter(o=>o.startsWith('target:condition:')).map(o=>o.split(':')[2]);
   if(states.length>1)continue; // a target is hidden or undetected, not both
   const context:WornCheckContext={action,visual:present.some(o=>traitOf(o)==='visual'),auditory:present.some(o=>traitOf(o)==='auditory'),
    itemTraits:present.filter(o=>o.startsWith('item:trait:')).map(traitOf),target:{traits,state:states[0],distanceFt:distance}};
   const label=statistic+' '+[action,...present,distance].join(',');
   compare(label,rules.filter(r=>covers(r,statistic)&&holds(r,on,distance)),c=>wielded?wieldedSkillModifiers(c,statistic as SkillKey|'perception',context):wornSkillModifiers(c,statistic as SkillKey|'perception',context)?.candidates??[]);
  }
 }
 function owned(changes:Partial<InventoryItemEntry>={}):InventoryItemEntry{
  return {id:'owned-item',name:doc.name,equipmentSourceId:doc.id,quantity:1,carryState:'worn',invested:true,...changes} as InventoryItemEntry;
 }
 /** A named Lore, on the sheet and in combat, trained or not. */
 function checkLore(){
  const lores=[...new Set(played.flatMap(r=>[r.selector].flat().map(String).filter(s=>s.endsWith('-lore'))))];
  if(!lores.length)return;
  for(const lore of [...lores,'unrelated-lore'])for(const rank of [0,2,8] as const)for(const opaque of [false,true]){
   const subject=lore.slice(0,-5).replace(/-/g,' ').replace(/\b./g,c=>c.toUpperCase()),statistic={profRank:rank,modifier:3+(rank?5+rank:0)+Number(opaque)};
   // A total that does not show its parts may already hold the bonus.
   const want=opaque?0:Math.max(0,...played.filter(r=>[r.selector].flat().includes(lore)&&holds(r,new Set())).map(r=>r.type==='item'?r.value??0:0));
   const sum=(rows:readonly {type:string;value:number}[])=>rows.some(r=>r.type!=='item')||rows.length>1?NaN:rows[0]?.value??0;
   const sheet=(item?:InventoryItemEntry)=>sum(wornLoreModifiers({level:5,attributes:{int:3},inventory:item?[item]:[]} as unknown as CharacterSheet,subject,statistic));
   const fight=(item?:InventoryItemEntry,changes:object={})=>{const link=item&&wornLoreItemSource(item,[item]);
    return sum(combatWornLoreModifiers({side:'pc',sourceCharacterId:'wearer',level:5,playerAttributes:{int:3},heldItemHands:{},carriedItems:item?[{id:item.id,name:item.name,hands:1,drawAllowed:false,...(link?{wornLoreSourceId:link}:{})}]:[],...changes} as unknown as Combatant,subject,statistic));};
   cases++;
   if(want)bonuses++;
   const label=subject+' Lore, rank '+rank+(opaque?', opaque total':'');
   if(sheet(owned())!==want||fight(owned())!==want)fail(label+': expected '+want+', got '+sheet(owned())+' on the sheet and '+fight(owned())+' in combat');
   for(const other of [undefined,owned({carryState:'stowed'}),owned({name:'Another item'}),...(entry.worn?.invested?[owned({invested:false})]:[])])if(sheet(other)||fight(other))fail(label+': a creature not wearing it gains it');
   if(fight(owned(),{masterCombatantId:'x'}))fail(label+': a companion gains it');
  }
 }
 /** What a stone adds only while it sits, invested, in an invested wayfinder. */
 function checkResonance(){
  if(!resonance)return;
  const index=published.findIndex(resonates),rule=published[index];
  if(!rule||!compiled.has(index)||rule.value!==Number(resonance[1])||rule.type!=='item')return fail('the resonance differs from the text');
  const wayfinder=(id:string,changes:object={})=>({id,name:'Wayfinder',equipmentSourceId:'equipment:gbwr57aT9ou8yKWT',quantity:1,carryState:'worn',invested:true,...changes}) as unknown as InventoryItemEntry;
  const socketed=owned({aeonSocketId:'host'}),host=wayfinder('host');
  const second=[wayfinder('host-2'),owned({id:'second',aeonSocketId:'host-2'})];
  for(const [label,inventory,on] of [['in a wayfinder',[socketed,host],true],['orbiting',[owned(),host],false],['without a wayfinder',[socketed],false],
   ['not invested',[{...socketed,invested:false},host],false],['in a wayfinder not invested',[socketed,wayfinder('host',{invested:false})],false],
   ['in a stowed wayfinder',[socketed,wayfinder('host',{carryState:'stowed'})],false],['beside a second resonating wayfinder',[socketed,host,...second],false]] as [string,InventoryItemEntry[],boolean][])
   for(const statistic of [...skills,'perception']){
    cases++;
    const want=on&&statistic===resonance[2].toLowerCase()?rule.value!:0,pc={...bare,equipment:inventory.map(i=>i.name),inventory};
    if(want)bonuses++;
    const sheet=resolveWornItemModifier(pc,statistic as SkillKey,10).total-10,fight=(wornSkillModifiers(place(pc),statistic as SkillKey)?.candidates??[]).reduce((n,m)=>n+m.value,0);
    if(sheet!==want||fight!==want)fail(statistic+' '+label+': expected '+want+', got '+sheet+' on the sheet and '+fight+' in combat');
   }
 }
 /** Strikes with alchemical bombs, at each degree of success and past each degree of cover. */
 function checkBombs(){
  const aims=published.some((r,i)=>r.selectors==='alchemical-bomb-base-attack-roll'&&compiled.has(i)&&JSON.stringify(r.predicate)==='["target:cover-level:lesser"]')&&/you ignore lesser cover/i.test(text);
  const failed=published.filter((r,i)=>r.selector==='alchemical-bomb-base-damage'&&compiled.has(i)&&r.damageCategory==='splash'&&r.type==='item'&&sourcePredicate(r.predicate,toggles as Set<string>));
  const splash=Math.max(0,...failed.map(r=>r.value??0));
  if(!aims&&!splash)return;
  if(splash&&!text.includes("fails (but doesn't critically fail), you gain a +"+splash+' item bonus to the splash damage'))fail('the splash bonus differs from the text');
  const sourceId='equipment:yd3kEK21YknZLlcT',bomb={id:'bomb',name:lookupEquipment(sourceId)!.n,category:'bomb',equipmentSourceId:sourceId,quantity:1,usedThisSession:0,damageFormula:'1d8',damageType:'fire',splashDamage:1};
  const thrower=(c:Combatant)=>({...c,name:'Thrower',level:5,ac:20,currentHp:50,maxHp:50,size:'Medium',x:0,y:0,zFt:0,speedFt:25,actionsRemaining:3,attacksThisTurn:0,conditions:[],feats:[],weapons:[],playerAttributes:{str:0,dex:3,con:0,int:0,wis:0,cha:0},
   consumables:[bomb],heldItemHands:{'held-bomb':1},heldWeaponHands:{},freeHands:1,carriedItems:[{id:'held-bomb',name:bomb.name,hands:1,drawAllowed:true,consumableId:'bomb'}]}) as unknown as Combatant;
  const foe=(id:string,x:number,changes:object={})=>({id,name:id,side:'enemy',level:5,ac:20,currentHp:50,maxHp:50,size:'Medium',x,y:0,zFt:0,conditions:[],feats:[],weapons:[],traits:[],...changes}) as unknown as Combatant;
  const throwAt=(c:Combatant,ac:number,natural:number)=>{const a=thrower(c),plan=planBombStrike([a,foe('target',2,{ac}),foe('near',3)],a.id,a.id,'target','bomb',{next:()=>(natural-.5)/20},new Map());
   if(!plan.ok)throw Error(entry.sourceId+': '+plan.reason);
   const taken=(id:string)=>plan.plan.damage.filter(d=>d.targetId===id).reduce((n,d)=>n+d.amount,0);
   return {degree:plan.plan.degree,target:taken('target'),near:taken('near')};};
  for(const cover of ['none','lesser','standard','greater'])for(const thrown of [true,false]){
   const between=cover==='lesser'?[foe('between',1)]:[],conditions=cover==='standard'?[{name:'Taking Cover'}]:cover==='greater'?[{name:'Taking Cover'},{name:'Prone'}]:[];
   const guarded=(c:Combatant)=>{const a=thrower(c),t=foe('target',2,{conditions});return getEffectiveAC(t,a,[a,t,...between],new Map(),{ranged:true,...(thrown?{bombSourceId:sourceId}:{})}).coverBonus;};
   const plain={none:0,lesser:1,standard:2,greater:4}[cover]!;
   check(cover+' cover'+(thrown?' against a bomb':' against another attack'),aims&&thrown&&cover==='lesser'?0:plain,plain,guarded);
  }
  const degrees=new Set<string>();
  for(const ac of [2,11,20,45]){
   const plain=throwAt(others[0],ac,10);degrees.add(plain.degree);
   check('bomb '+plain.degree+', target',plain.target+(plain.degree==='failure'?splash:0),plain.target,c=>throwAt(c,ac,10).target);
   check('bomb '+plain.degree+', beside the target',plain.near,plain.near,c=>throwAt(c,ac,10).near);
  }
  if(degrees.size<4)fail('not every degree of success was thrown: '+[...degrees].join());
 }
 /** An unarmed attack of its own: in the list of a character who wears and
  * invested it, with their own attack bonus, damage bonus and handwraps. */
 function checkStrikes(){
  const given=published.flatMap((r,i)=>r.key==='Strike'&&compiled.has(i)?[r as unknown as {slug:string;traits:string[];damage:{base:{dice:number;die:string;damageType:string}}}]:[]);
  if(!given.length)return;
  const mods={str:4,dex:2,con:1,int:0,wis:0,cha:0},handwraps={id:'wraps',name:'+1 Striking Handwraps of Mighty Blows',equipmentSourceId:'equipment:FNDq4NFSN0g2HKWO',quantity:1,carryState:'worn',invested:true} as unknown as InventoryItemEntry;
  for(const dex of [2,5])for(const wraps of [false,true])for(const [label,item,on] of [['worn and invested',owned(),true],['not invested',owned({invested:false}),false],['stowed',owned({carryState:'stowed'}),false],['another item',owned({name:'Another item'}),false]] as [string,InventoryItemEntry,boolean][]){
   const attributes={...mods,dex},base={...buildCharacterSheetFromDraft(createRecommendedDraft('Rogue',4)),attributes};
   const actor=initializeCombatants([{...base,inventory:[item,...(wraps?[handwraps]:[])],weapons:[]}],{id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,enemies:[],pcSpawns:[{x:1,y:1}],terrainTiles:[]} as never,[]).find(c=>c.side==='pc')!;
   const mine=actor.weapons.filter(w=>w.id.startsWith('worn-strike:'));
   cases++;
   if(!on){if(mine.length)fail(label+': it still gives an attack');continue;}
   bonuses++;
   if(mine.length!==given.length)fail(label+': expected '+given.length+' attacks, got '+mine.length);
   for(const g of given){
    const w=mine.find(m=>m.name.toLowerCase()===g.slug),b=g.damage.base,finesse=g.traits.includes('finesse'),fist=actor.playerAttributes!,attribute=finesse&&dex>fist.str?dex:fist.str;
    // Trained or better in unarmed attacks at 4th level, plus the handwraps' +1.
    const got=w&&[w.damageDice,'d'+w.damageDie,w.damageType,[...w.traits].sort().join(),w.group,w.attackBonus,w.isRanged,w.reachFt,w.handsRequired].join(' ');
    const want=[b.dice+(wraps?1:0),b.die,b.damageType,[...new Set([...g.traits,'unarmed'])].sort().join(),'brawling',attribute+4+2+(wraps?1:0),false,5,0].join(' ');
    if(got!==want)fail(label+(wraps?' with handwraps':'')+': expected '+want+', got '+got);
   }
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
   if(named('action:').length>1)continue; // a creature defends against one action at a time
   const outcome=/^(?:origin:|action:|inflicts:|forced-movement$|item:magical$|initial-disease-exposure$)/;
   const effect=present.filter(o=>!outcome.test(o)).map(traitOf),both=options.filter(o=>!outcome.test(o)&&effect.includes(traitOf(o)));
   compare((dc?'DC ':'')+save+' '+present.join(','),rules.filter(r=>holds(r,new Set([...present,...both]))),
    c=>(wielded?wieldedSaveModifiers:(...given:Parameters<typeof wornSaveModifiers>)=>wornSaveModifiers(...given).candidates)(c,save,effect,{defenseDC:dc,action:named('action:')[0],forcedMovement:has('forced-movement'),inflictsProne:has('inflicts:prone'),magical:has('item:magical'),initialDiseaseExposure:has('initial-disease-exposure'),
     inflictedConditions:named('inflicts:').filter(c=>c!=='prone').map(c=>c[0].toUpperCase()+c.slice(1))},named('origin:trait:')));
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
   const owner=wielded?wearer:carrier(item),without=wielded?others.filter(c=>c.side==='pc'):[carrier({...item,invested:false}),carrier({...item,carryState:'stowed'}),carrier({...item,name:'Another item'}),{...owner,masterCombatantId:'x'} as Combatant];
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
 /** Hit Points a staff adds to its wielder's own Heal, and the flat check it makes easier, by the text alone. */
 function checkWielded(){
  const adds=Number(/grants a \+(\d) item bonus to the Hit Points you restore anytime you cast the heal spell using your own spell slots or charges from the staff/i.exec(text.replace(/\s+/g,' '))?.[1]??0);
  const [,type,dc]=/reduce the DC of your flat checks to overcome persistent (\w+) damage from 15 to (\d+)/.exec(text)??[];
  for(const kind of ['prepared','spontaneous','staff','scroll','innate','item'] as const)check('Heal, '+kind,adds&&['prepared','spontaneous','staff'].includes(kind)?adds:0,0,c=>wieldedHealSpellBonus(c,kind));
  if(adds)check('Heal from another staff',0,0,c=>wieldedHealSpellBonus({...c,daily:{staff:{name:'Another staff'}}} as unknown as Combatant,'staff'));
  for(const lasting of ['poison','acid','fire','bleed'])check('persistent '+lasting,type===lasting?Number(dc):0,0,c=>wieldedRecoveryDC(c,lasting)??0);
 }
 if(wielded)checkWielded();
 checkLore();checkResonance();checkBombs();checkStrikes();
 if(!bonuses)fail('no situation grants a bonus');
 return {cases,bonuses,failures};
}
