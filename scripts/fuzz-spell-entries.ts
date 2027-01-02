// Headless execution of spells that give their target a timed benefit (slice
// 4.2). A real caster casts the published spell at every rank through the
// native transaction. What the target must then have is worked out here from the
// pinned Foundry effect and the spell's own duration, never from the entry.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {compiledAllySpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {settleCompiledRecurringHealing} from '../src/lib/rules/integration/compiledRecurringHealing';
import {effectChoices,type CompiledEffectClockContext} from '../src/lib/rules/effects/compiledEffects';
import {compiledSustainChoices,refreshLiveCompiledSustain} from '../src/lib/rules/integration/combatSustain';
import {resolveCastVariant} from '../src/lib/rules/integration/spellCastVariants';
import {reconcileMutagenWeapons} from '../src/lib/rules/integration/mutagenWeapons';
import {liveCompiledModifiers,tickCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {reconcileCompiledSustainTemporaryHp} from '../src/lib/rules/integration/compiledSustainTemporaryHp';
import {collectPortableCompiledEffects,endAtDailyPreparations,restorePortableCompiledEffects} from '../src/lib/rules/integration/portableCompiledEffects';
import {wornRevision} from '../src/lib/rules/imports/wornCatalog';
import {getEffectiveAC,resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {movementAllowanceFt,reviewedHorizontalFlightCells} from '../src/lib/rules/combat/reachability';
import {reviewedClimbSpeed} from '../src/lib/rules/combat/movementTraversal';
import {derivedSpeedFraction} from '../src/lib/rules/combat/derivedSpeeds';
import {effectiveRageVision} from '../src/lib/playerBarbarianRules';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {Combatant,CombatEncounterData,SpellcasterProfile,SpellEntry} from '../src/types/pf2e';
import overrides from '../src/data/compendium/ir-overrides.json';
import {applyCombatDamage,type CombatDamageInput} from '../src/lib/rules/integration/combatDamage';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {plain,type EntryOverrides,type SourceDoc} from './compile-entries';
import {battleFormChoices,OWN_SHAPE} from '../src/lib/rules/integration/battleFormState';
import {body as fighter,isPublished,optionsAt,ownShape,publishedChanges,publishedExpected,type Option} from './fuzz-published-rules';
import {person,type ReactionResult} from './fuzz-reaction-entries';

const saves=['fortitude','reflex','will'],skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const statistics=['ac','attack','perception','land-speed',...saves,...skills],contexts=['','mental','fear','emotion','poison'];
const damageTypes=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','void'],materials=['','silver','adamantine'];
const physical=new Set(['bludgeoning','piercing','slashing']),seconds:Readonly<Record<string,number>>={round:6,minute:60,hour:3600};
export type Table=Readonly<Record<string,number>>;
const cells=(rows:readonly (readonly [string,number])[]):Table=>Object.fromEntries(rows.filter(([,value])=>value));
/** Damage tried is 100, so a resistance or weakness shows as the difference. */
const dealt=100;

interface PinnedRule{readonly key:string;readonly value:unknown;readonly selector?:string|readonly string[];readonly type?:string|readonly string[];readonly predicate?:unknown;readonly exceptions?:string|readonly string[]}
/** What the pinned effect grants at a rank, or undefined for a rule this file cannot state. */
function pinned(option:Option,rank:number,land:number):{table:Table;healing:number}|undefined{
 const sums=new Map<string,number>();
 let healing=0;
 const best=(cell:string,value:number)=>sums.set(cell,Math.max(sums.get(cell)??0,value));
 for(const printed of option.rules as readonly PinnedRule[]){
  // A named bonus raised against a trait is the higher of the two there.
  const named=printed as PinnedRule&{slug?:string;mode?:string},raisedBy=named.key==='AdjustModifier'&&named.mode==='add'&&typeof named.value==='number'?(option.rules as readonly (PinnedRule&{slug?:string})[]).find(r=>r.key==='FlatModifier'&&r.slug===named.slug):undefined;
  const rule:PinnedRule=raisedBy&&typeof raisedBy.value==='number'?{...raisedBy,value:raisedBy.value+Number(named.value),predicate:named.predicate}:printed;
  // "Will saves against mental effects": a bonus only to saves against something with one of the traits.
  const against=rule.key==='FlatModifier'&&[rule.selector??[]].flat().every(s=>[...saves,'saving-throw'].includes(s))?[...JSON.stringify(rule.predicate??[]).matchAll(/"([^"]+)"/g)].map(m=>m[1]).filter(o=>o!=='or'):[];
  if(against.length&&against.every(o=>o.startsWith('item:trait:'))){
   const amount=typeof rule.value==='number'?rule.value:resolveFoundryFormula(String(rule.value),{'item:level':rank}),value=typeof amount==='number'?amount:amount.ok?amount.value:NaN;
   for(const name of [rule.selector].flat().flatMap(s=>s==='saving-throw'?saves:[s!]))for(const o of against)best(name+' '+o.slice(11),value);
   continue;
  }
  if(isPublished(rule))continue;
  // Sight and light have no value, and a bare name grants nothing; what light a spell gives off or trait it adds to Strikes is listed as not played.
  if(rule.key==='TokenLight'||rule.key==='AdjustStrike'||rule.key==='ActorTraits'||rule.key==='RollOption'&&!(rule as {toggleable?:unknown}).toggleable)continue;
  // Armor Class as a whole is worked out from the gear worn, in `defenses`.
  if(rule.key==='DexterityModifierCap'||rule.key==='Immunity'&&rule.type==='bleed'&&rule.predicate===undefined)continue;
  if(rule.key==='Sense'){if(rule.predicate!==undefined||!['darkvision','greater-darkvision'].includes(String(rule.selector)))return;best('darkvision',1);continue;}
  if(rule.key==='BaseSpeed'){
   const half=/^(?:floor|round)\((.+)\/2\)$/.exec(String(rule.value))?.[1],said=/^(?:max\((\d+),)?@actor\.system\.movement\.speeds\.land\.value\)?$/.exec(half??String(rule.value));
   if(typeof rule.value==='number'){best(rule.selector+' speed',rule.value);continue;}
   if(rule.predicate!==undefined||!said||!['fly','climb'].includes(String(rule.selector)))return;
   best(rule.selector+' speed',Math.max(Number(said[1]??0),half?Math.floor(land/2):land));continue;
  }
  const amount=typeof rule.value==='number'?rule.value:resolveFoundryFormula(String(rule.value),{'item:level':rank}),value=typeof amount==='number'?amount:amount.ok?amount.value:NaN;
  if(!Number.isFinite(value)||rule.predicate!==undefined)return;
  if(rule.key==='FastHealing')healing=value;
  else if(rule.key==='FlatModifier')for(const s of [rule.selector??[]].flat())for(const name of s==='saving-throw'?saves:s==='skill-check'?skills:s==='cha-based'?['deception','diplomacy','intimidation','performance']:['attack-roll','strike-attack-roll'].includes(s)?['attack']:[s])for(const c of contexts){
   if(name!==everySpeed&&!statistics.includes(name))return;
   if(value<0)sums.set(name+' '+c,value);else best(name+' '+c,value);
  }else if(rule.key==='Resistance'||rule.key==='Weakness')for(const type of [rule.type??[]].flat())for(const d of damageTypes)for(const m of materials)
   if((type===d||type==='physical'&&physical.has(d)||type==='all-damage')&&![rule.exceptions??[]].flat().includes(m)&&!(type==='all-damage'&&[rule.exceptions??[]].flat().includes(d)))best('damage '+d+' '+m,rule.key==='Weakness'?-value:value);
   else if(type===d&&rule.exceptions)return;
  if(rule.key==='Weakness')for(const type of [rule.type??[]].flat())for(const m of materials)sums.set('damage '+type+' '+m,-value);
  if(!['FastHealing','FlatModifier','Resistance','Weakness'].includes(rule.key))return;
 }
 return {table:cells([...sums]),healing};
}
const encounter={id:'fuzz',name:'Fuzz',gridWidth:20,gridHeight:5,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
/** How far one Fly action really gets on the board, and the Climb Speed if the target has one. */
function speeds(actor:Combatant,now?:number):readonly (readonly [string,number])[]{
 const flown=[...reviewedHorizontalFlightCells(actor,encounter,new Map(),[actor],undefined,now).keys()].map(k=>Math.abs(Number(k.split(',')[0])-actor.x)*5);
 return [['fly speed',Math.max(0,...flown)],['climb speed',reviewedClimbSpeed(actor)===undefined&&derivedSpeedFraction(actor,'climb')===undefined?0:movementAllowanceFt(actor,[actor],'climb')]];
}
/** Everything a timed benefit can change, read off the live creature. */
const everySpeed='all-speeds';
/** What the words alone say of the body itself. */
const bodyCells=(words:string):Table=>cells([['concealed',Number(/The target becomes Concealed/.test(words))],['cannot bleed',Number(/can['’]t bleed/.test(words))]]);
const bodyOf=(actor:Combatant):Table=>{const seer=person({id:'seer',side:'enemy',x:actor.x+1,y:actor.y});return cells([['concealed',Number(getTargetVisibilityState(seer,actor,encounter,new Map(),[],[]).flatCheckDC===5)],['cannot bleed',Number(!resolveDamagePackets(actor,[{type:'bleed',amount:dealt}]).total)]]);};
/** A spell that loses time as its target is struck: tried with every type, as an attack, as a spell attack and as neither, strong and weak. */
function checkWear(after:Combatant,owner:Combatant,words:string,table:Table):boolean{
 const said=/Each time the target (?:is hit by a (\w+), (\w+), or (\w+) attack|takes damage to which (?:the spell|[a-z ]+) grants resistance(?: or weakness)?), [^.]*? by (\d+) minutes?\./.exec(words),left=(c:Combatant)=>{const d=c.compiledEffects?.groups[0]?.duration;return !d?0:d.kind==='turns'?d.remaining:NaN;},full=left(after);
 const strike=(c:Combatant,type:string,amount:number,extra:CombatDamageInput['extra'])=>applyCombatDamage([...(owner.id===c.id?[]:[owner]),{...c,currentHp:5000,maxHp:5000}],{targetId:c.id,rawDamage:amount,damageType:type,extra:{packets:[{type,amount}],nowSeconds:600,...extra}},owner.id,()=>1).state.find(x=>x.id===c.id)!;
 const ways:readonly [string,boolean,CombatDamageInput['extra']][]=[['a Strike',true,{strike:true,physicalAttack:true}],['a spell attack',true,{spell:true,damageSource:{magical:true,ghostTouch:false,directEffectTraits:['attack']}}],['no attack',false,{spell:true}]];
 for(const type of damageTypes)for(const amount of [1,dealt])for(const [way,attack,extra] of ways){
  const change=table['damage '+type+' ']??0,wears=!said?false:said[1]?attack&&said.slice(1,4).includes(type):change!==0&&amount>change,want=wears?Number(said![4])*10:0,got=full-left(strike(after,type,amount,extra));
  if(got!==want)throw Error(amount+' '+type+' damage from '+way+' took '+got+' rounds off, not '+want);
 }
 if(!said)return false;
 // As many hits as it has minutes, and it is over.
 const type=said[1]??Object.keys(table).find(k=>/^damage \w+ $/.test(k)&&table[k]!==0)!.split(' ')[1];
 let c=after;for(let i=0;i<full/(Number(said[4])*10);i++){if(!c.compiledEffects)throw Error('it wore away early');c=strike(c,type,dealt,ways[0][2]);}
 if(c.compiledEffects)throw Error('it never wears away');
 return true;
}
/** `also` names statistics the caller's own table lists beyond the common ones. */
export const measured=(actor:Combatant,before:Combatant,clock?:CompiledEffectClockContext,also:readonly string[]=[]):Table=>cells([
 ...speeds(actor,clock?.nowSeconds),['darkvision',Number(effectiveRageVision(actor)==='darkvision')],
 ...[...statistics,...also].flatMap(s=>contexts.map(c=>[s+' '+c,stackModifiers(liveCompiledModifiers(actor,s,c?[c]:[],clock)).total] as const)),
 ...damageTypes.flatMap(type=>materials.map(m=>{
  const hit=(who:Combatant)=>resolveDamagePackets(who,[{type,amount:dealt}],undefined,{materials:m?[m]:[]},clock).total;
  return ['damage '+type+' '+m,hit(before)-hit(actor)] as const;
 })),
]);
/** What a body wears, in the parts its Armor Class and saves are made of. */
interface Gear {readonly dexterity:number;readonly rank:2|4;readonly unarmored:2|4;readonly item:number;readonly potency:number;readonly cap:number;readonly resilient:0|1|2|3;/** Whether worn items are known too, or only the armor. */readonly proven:boolean}
const geared=(id:string,level:number,g:Gear):Partial<Combatant>=>({ac:10+level+g.rank+Math.min(g.dexterity,g.cap)+g.item+g.potency,saves:{fortitude:10+g.resilient,reflex:10+g.resilient,will:10+g.resilient},
 armorClassBasis:{ownerId:id,level,rank:g.rank,dexterity:g.dexterity,armorSource:'armor:fuzz',armorItemBonus:g.item,potency:g.potency,dexterityCap:g.cap,unarmoredRank:g.unarmored,resilient:g.resilient},
 ...(g.proven?{wornSaveState:{resilient:g.resilient,sourceIds:[]},wornSaveAcquisition:{actorId:'comb-pc-'+id,characterId:id,revision:wornRevision,resilient:g.resilient,sourceIds:[]}}:{})});
/** Armor Class and saves with a spell's item bonuses: only the highest item bonus
 * counts, the lowest limit on Dexterity holds, and the text names the proficiency. */
function defenses(option:Option|undefined,rank:number,level:number,g:Gear,words:string):Table{
 const value=(v:unknown)=>{const r=typeof v==='number'?v:resolveFoundryFormula(String(v),{'item:level':rank});return typeof r==='number'?r:r.ok?r.value:NaN;};
 const rules=(option?.rules??[]) as readonly PinnedRule[],item=(selector:string)=>Math.max(0,...rules.filter(r=>r.key==='FlatModifier'&&r.type==='item'&&r.selector===selector).map(r=>value(r.value)));
 const cap=Math.min(g.cap,...rules.filter(r=>r.key==='DexterityModifierCap').map(r=>value(r.value))),trained=option&&/you use your unarmored proficiency to calculate your AC/.test(words)?g.unarmored:g.rank,save=10+Math.max(g.resilient,item('saving-throw'));
 return {ac:10+level+trained+Math.min(g.dexterity,cap)+Math.max(g.item+g.potency,item('ac')),fortitude:save,reflex:save,will:save};
}
const defended=(actor:Combatant,effectClock?:CompiledEffectClockContext):Table=>({ac:getEffectiveAC(actor,null,[actor],new Map(),{effectClock}).ac,...Object.fromEntries((['fortitude','reflex','will'] as const).map(s=>[s,resolveEffectSave(actor,s,[],undefined,undefined,undefined,effectClock).total]))});
/** The printed length at a rank: the Duration line, then "(Nth) The duration increases to …". */
function lastsAt(doc:SourceDoc,rank:number):string{
 let said=String(doc.system.duration.value);
 for(const line of plain(doc.system.description.value).split('Heightened (').slice(1)){const at=/^(\d+)\w\w\)/.exec(line)?.[1],to=/\b[Tt]he (?:spell's )?duration (?:increases to |is )(\d+ \w+|until [a-z ]+)/.exec(line)?.[1];if(at&&to&&rank>=Number(at))said=to;}
 return said;
}
function lengthAt(doc:SourceDoc,rank:number):number{
 const text=lastsAt(doc,rank);
 if(/^until (?:the next time you make your|your next) daily preparations/.test(text))return 86400;
 if(/^until the start of your next turn$/.test(text))return 6;
 // Over within the turn it is cast; the shortest length an effect can have.
 if(/^(?:until the end of the current turn)?$/.test(text))return 6;
 const m=/^(\d+) (round|minute|hour)s?/.exec(text);
 if(!m)throw Error('No oracle for '+text);
 return Number(m[1])*seconds[m[2]];
}
export const same=(a:Table,b:Table)=>{const keys=new Set([...Object.keys(a),...Object.keys(b)]);return [...keys].filter(k=>(a[k]??0)!==(b[k]??0)).map(k=>k.trim()+' is '+(a[k]??0)+', not '+(b[k]??0));};

/** `expect` differs from the entry only in the harness's own tests. */
export function checkSpellEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,effects:readonly SourceDoc[]=[],stopAtFirst=false):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},{system}=doc,base=Number(system.level.value);
 const linked=/spell-effects\.Item\.([^\]]+)\]/.exec(String(system.description.value))?.[1].replace(/’/g,"'"),found=effects.find(e=>e.pack==='spell-effects'&&(e.name.replace(/’/g,"'")===linked||e.sourceId===linked));
 // What the engine plays itself while the spell runs has its own tests; here only who carries it, for how long, and the reviewed plain modifiers.
 const review=(overrides.entries as EntryOverrides)[doc.id],native=!!review?.native,effect=native?review.printed&&found?ownShape(found):{...doc,system:{...doc.system,rules:[]}}:found;
 if(!effect)return {...none,failures:[entry.sourceId+': no pinned effect']};
 const traits:string[]=system.traits.value,cantrip=traits.includes('cantrip'),words=plain(String(system.description.value)),focus=traits.includes('focus'),tradition=(system.traits.traditions?.[0]??'divine') as SpellEntry['tradition'] as 'divine';
 /** A weapon in the caster's own hands aims at the caster. */const aimed=String(system.target?.value??''),wanted=native||/^1 (?:\w+ )?weapon you are wielding$/.test(aimed)?'':aimed,perAction=system.time.value==='1 to 3',cost=perAction?1:Number(system.time.value),others=Number(/Heightened \((\d)\w\w\) The spell's range is touch and it targets 1 willing creature/.exec(plain(system.description.value))?.[1]??11);
 // How many the text lets the caster pick at a rank, or the emanation that reaches every ally.
 const most=(rank:number)=>[...[/^(?:U|u)p to (\d+) /.exec(wanted)?.[1]].filter(n=>n!==undefined).map(Number),...[...words.matchAll(/Heightened \((\d)\w\w\) You can target up to (\d+)/g)].filter(m=>rank>=Number(m[1])).map(m=>Number(m[2]))].at(-1)??1;
 const around=system.area&&!native?Number(system.area.value):0,meToo=/\b[Yy]ou and (?:all|any|your) allies in the area/.test(words),held=system.duration.sustained===true;
 const only=/\b(living|undead)\b/.exec(wanted)?.[1],bond=wanted==='your eidolon'?{id:'comb-comp-bond',companionKind:'eidolon' as const,masterCombatantId:'comb-pc-caster'}:undefined,healed=only==='undead'?'undead':traits.includes('vitality')?'living':'any';
 const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-caster',defensiveWindows:true,outcomeWindows:true,nowSeconds:600} as unknown as StrikeGeometry;
 const failures:string[]=[],seen=new Set<string>();
 // Healing over time asks for a target it can heal, or the action would be spent for nothing.
 const healsOnly=(effect.system.rules as PinnedRule[]).every(r=>r.key==='FastHealing');
 // A 10th-rank slot holds only a 10th-rank spell; a focus spell has no slot.
 // A new size for a creature is listed as not played, so no caster is offered it.
 const offered=(rank:number)=>optionsAt(effect,rank).filter(o=>!o.rules.some(r=>r.key==='CreatureSize')),choices=offered(10);
 // A spell that competes with worn armor is cast in all kinds of it.
 const armored=(effect.system.rules as PinnedRule[]).some(r=>r.key==='DexterityModifierCap'||r.key==='FlatModifier'&&r.type==='item');
 const open10=focus||cantrip||base===10;
 let ran=0,accepted=0;
 for(let trial=0;trial<trials&&!(stopAtFirst&&failures.length);trial++){
  const rank=base+trial%(11-base),options=offered(rank);
  // The pinned rules leave nothing to pick at this rank, so an entry that offers something is wrong.
  if(!options.length){failures.push(entry.sourceId+' #'+trial+' rank '+rank+': the pinned rules offer no choice');continue;}
  const level=rank*2-1,toSelf=!wanted&&!around&&rank<others,reach=toSelf?0:around?around:!wanted||system.range.value==='touch'?5:parseInt(system.range.value,10),roll=(n:number)=>Math.floor(random.next()*n);
  const max=perAction?3:most(rank),count=max>1&&roll(4)?1+Math.floor(trial/7)%Math.min(max,6):1,crowd=max>1&&!perAction&&!roll(8),price=perAction?roll(4)?count:1+roll(3):cost,actions=roll(6)?3:roll(price),far=!toSelf&&!roll(6),undead=!roll(only==='undead'?1.2:4),spent=!cantrip&&!roll(8),land=[15,25,40,70][roll(4)],id='cast-'+trial,picked=options[Math.floor(trial/(11-base))%options.length],unpicked=!!picked.key&&!roll(8);
  const worn:Gear={dexterity:roll(8),rank:roll(2)?4:2,unarmored:roll(2)?4:2,item:0,potency:roll(4),resilient:roll(4) as Gear['resilient'],proven:roll(2)===0,cap:5,...[{},{cap:99},{item:2,cap:3},{item:6,cap:0}][roll(4)]},unknown=armored&&!roll(8),garb=(id:string)=>!armored?{}:unknown?{...geared(id,level,worn),armorClassBasis:undefined}:geared(id,level,worn);
  const label=entry.sourceId+' #'+trial+' rank '+rank+', '+actions+' actions'+(far?', far':'')+(max>1?', '+count+(crowd?' and too many':'')+' targets for '+price:'')+(undead?', undead':'')+(spent?', nothing left to cast with':'')+(picked.key?', '+picked.key:'')+(unpicked?' not chosen':'')+(armored?', '+(unknown?'unknown armor':JSON.stringify(worn)):'');
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,cantrip?0:focus?base:rank,focus?'focus':tradition,level,focus);
   if(spell.manualOnly)throw Error('the game has no live spell');
   const dressed=(id:string):Partial<Combatant>=>{const base=fighter(level);return {...base,...garb(id),...(armored?{playerAttributes:{...base.playerAttributes!,dex:worn.dexterity}}:{})};};
   const caster=(over:Partial<Combatant>)=>person({id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level,x:0,y:2,speedFt:land,actionsRemaining:actions,freeHands:2,attacksThisTurn:0,...dressed('caster'),
    spellcasters:[{name:'Fuzz',tradition:tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:focus||cantrip?{}:{[rank]:2},slotsUsed:spent&&!focus?{[rank]:2}:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile],
    focusPointsCurrent:focus&&!spent?2:0,focusPointsMax:focus?2:0,focusSpells:focus?[spell]:[],...over});
   const body=undead?{traits:['undead']}:{},holyCaster=trial%2===1?{traits:[...(toSelf&&undead?['undead']:[]),'holy']}:{},owner=caster({... (toSelf?body:{}),...holyCaster}),ally=person({...dressed('ally'),id:'comb-pc-ally',sourceCharacterId:'ally',side:'pc',level,x:far?reach/5+2:1,y:2,speedFt:land,...(toSelf?{}:body),...bond});
   const others2=Array.from({length:crowd?max:count-1},(_,i)=>person({...fighter(level),id:'comb-pc-more'+i,sourceCharacterId:'more'+i,side:'pc',level,x:1+i%8,y:i<8?1:3,speedFt:land,...body}));
   // Around the caster stand an ally's animal companion, a foe, and an ally just outside.
   const bystanders=around?[person({...fighter(level),id:'comb-comp-wolf',name:'Wolf',side:'pc',level,x:2,y:3,speedFt:land,companionKind:'animal_companion',masterCombatantId:'comb-pc-ally'}),person({...fighter(level),id:'foe',side:'enemy',level,x:2,y:1,speedFt:land}),person({...fighter(level),id:'comb-pc-outside',sourceCharacterId:'outside',side:'pc',level,x:around/5+1,y:4,speedFt:land})]:[];
   const before=toSelf?owner:ally,helped=healed==='any'||(healed==='undead')===undead,fits=(!only||(only==='undead')===undead)&&(helped||!healsOnly),top=rank===10&&!open10,legal=actions>=price&&(!far||around>0)&&!spent&&fits&&!top&&!unpicked&&!unknown&&!crowd&&(!perAction||price===count);
   const option=buildCastOptions(caster({focusPointsCurrent:focus?2:0})).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   if(String(effectChoices(option.spell.compiledEffect)?.map(c=>c.key)??'')!==String(options.map(o=>o.key)))throw Error('the caster is offered other choices');
   const mode=resolveCastVariant(option.spell,price as 1|2|3,level),chosenSpell=mode.ok?mode.spell:option.spell;
   const cast=(from:ReturnType<typeof initialCombatantSnapshot>,name:string)=>{const choice={actorId:owner.id,optionKey:option.key,rank:cantrip?option.defaultRank??0:rank,actionCost:price as 1|2|3,...(battleFormChoices(chosenSpell)?{programChoice:OWN_SHAPE}:{}),...(picked.key&&!unpicked?{programChoice:picked.key}:unpicked&&roll(2)?{programChoice:'nothing the spell lists'}:{})},request=around?compiledAllySpellRequest(name,choice,from.state,chosenSpell,geometry):compiledEffectSpellRequest(name,choice,max>1?[before.id,...others2.map(o=>o.id)]:before.id);if(!request)throw Error('nobody to cast it on');return executeCompiledEffectSpell(from,request,from.revision,geometry,random,chosenSpell);};
   const start=initialCombatantSnapshot([owner,ally,...others2,...bystanders]),result=cast(start,id),find=(state:readonly Combatant[],who:string)=>state.find(c=>c.id===who)!;
   if((result.status==='completed')!==legal)throw Error(legal?'a legal cast was refused: '+JSON.stringify('issues' in result?result.issues:result.status):'an illegal cast went through');
   for(const [is,name] of [[actions<price,'too few actions'],[far,'too far'],[crowd,'too many targets'],[perAction&&price!==count,'targets for other actions'],[count>1,'several targets'],[spent,'nothing left'],[top,'rank 10 slot'],[!fits,'wrong kind of creature'],[unpicked,'no choice made'],[unknown,'unknown armor']] as const)if(is)seen.add(name);
   if(result.status!=='completed'){if(JSON.stringify(result.snapshot.state)!==JSON.stringify(start.state))throw Error('a refused cast changed something');continue;}
   accepted++;
   const state=result.snapshot.state as Combatant[],after=find(state,before.id),paid=find(state,owner.id);
   if(paid.actionsRemaining!==actions-price)throw Error('action cost is wrong');
   if(focus?paid.focusPointsCurrent!==1:(paid.spellcasters![0].slotsUsed[rank]??0)!==(cantrip?0:1))throw Error('the spell was not paid for');
   const plainly=pinned(picked,rank,land),published=publishedExpected(picked.rules,rank,level,land,words,owner.traits??[]),want=plainly&&published&&{table:{...plainly.table,...published},healing:plainly.healing};
   if(!want)throw Error('no oracle for the pinned effect');
   const differs=(actor:Combatant,table:Table,clock?:CompiledEffectClockContext)=>same({...measured(actor,before,clock,[everySpeed]),...publishedChanges(actor,before,clock)},table);
   let wrong:string[]=[];
   const defends=(actor:Combatant,on:boolean,clock?:CompiledEffectClockContext)=>{const off=armored?same(defended(actor,clock),defenses(on?picked:undefined,rank,level,worn,words)):[];if(off.length)throw Error((on?'':'without it, ')+off.join('; '));};
   defends(before,false);defends(after,true);
   // Everyone it names gains it, and nobody else changes.
   const reached=around?[...(meToo?[owner]:[]),...(far?[]:[ally]),bystanders[0]]:[before,...others2];
   for(const was of start.state as Combatant[]){
    const now=find(state,was.id),named=reached.some(r=>r.id===was.id);
    if(!named){if(now.compiledEffects)throw Error(was.id+' gained it too');continue;}
    const off=same({...measured(now,was,undefined,[everySpeed]),...publishedChanges(now,was)},want.table);
    if(off.length)throw Error((reached.length>1?was.id+': ':'')+off.join('; '));
   }
   if(around){seen.add('allies around');if(far)continue;}
   const is=same(bodyOf(after),bodyCells(words));if(is.length)throw Error(is.join('; '));
   if(!held&&checkWear(after,owner,words,want.table))seen.add('worn away');
   // Healing comes at the start of each of the target's turns, and only to a body it can heal.
   const heals=want.healing&&helped?want.healing:0;
   const hurt=state.map(c=>c.id===after.id?{...c,currentHp:1}:c),healedTo=find(settleCompiledRecurringHealing(hurt,[after.id],{encounterId:encounter.id,nowSeconds:600}),after.id).currentHp;
   if(healedTo!==Math.min(before.maxHp,1+heals))throw Error('healed '+(healedTo-1)+', not '+heals);
   // Its last round ends at the start of the caster's turn.
   const length=lengthAt(doc,rank),rounds=length/6;
   let aged=after,ended:Combatant;
   if(held){
    // One Sustain a turn keeps it on every target; a turn without one ends it, and so does its full length.
    const turn=(all:readonly Combatant[],sustains:boolean)=>{
     let next=all.map(c=>tickCombatOwnedEffects(c,[owner.id],'start'));
     const open=compiledSustainChoices(next,owner.id);
     if(sustains&&open.length!==1)throw Error(open.length+' effects to Sustain');
     if(sustains)next=refreshLiveCompiledSustain(next,owner.id,open[0])!;
     return next.map(c=>tickCombatOwnedEffects(c,[owner.id],'end'));
    },still=(all:readonly Combatant[])=>reached.filter(r=>find(all,r.id).compiledEffects).length;
    let all:readonly Combatant[]=state.map(c=>tickCombatOwnedEffects(c,[owner.id],'end'));
    for(let i=0;i<rounds-1;i++)all=turn(all,true);
    if(still(all)!==reached.length)throw Error('ended early');
    all=all.map(c=>tickCombatOwnedEffects(c,[owner.id],'start'));
    if(still(all))throw Error('outlasted '+length+' seconds');
    if(still(turn(state.map(c=>tickCombatOwnedEffects(c,[owner.id],'end')),false)))throw Error('went on without a Sustain');
    ended=find(all,after.id);
   }else{
   for(let i=0;i<rounds-1;i++)aged=tickCombatOwnedEffects(aged,[owner.id],'start');
   if(!aged.compiledEffects)throw Error('ended early');
   ended=tickCombatOwnedEffects(aged,[owner.id],'start');
   }
   if(ended.compiledEffects)throw Error('outlasted '+length+' seconds');
   const stays=Object.keys(publishedChanges(reconcileCompiledSustainTemporaryHp(ended),before));
   if(stays.length)throw Error('left behind: '+stays.join('; '));
   defends({...ended,actionsRemaining:0},false);
   // A second cast replaces the first.
   const again=cast({...result.snapshot,state:state.map(c=>c.id===owner.id?{...c,actionsRemaining:3,compositionUsedThisTurn:false}:c)} as typeof result.snapshot,id+'-again');
   if(again.status!=='completed')throw Error('a second cast was refused');
   const twice=find(again.snapshot.state,after.id);
   wrong=differs(twice,want.table);defends(twice,true);
   if(twice.compiledEffects?.groups.length!==1||wrong.length)throw Error('a second cast stacked: '+wrong.join('; '));
   // A benefit with time left goes on after the fight; healing over time does not yet.
   if(!want.healing&&!held){
    const party=bond?[{id:'caster',companions:[{id:'bond',kind:'eidolon' as const}]}]:[{id:'caster'},{id:'ally'}],key=bond?'companion:bond':after.sourceCharacterId!,left=(now:number)=>restorePortableCompiledEffects(collectPortableCompiledEffects(party,state,encounter.id,606),party,key,now);
    const later=length>6?left(600+length-1):undefined;
    if(length>6&&(!later||differs(reconcileMutagenWeapons({...after,compiledEffects:later}),want.table,{nowSeconds:600+length-1}).length))throw Error('lost at the end of the fight');
    if(later)defends({...after,compiledEffects:later},true,{nowSeconds:600+length-1});
    if(/^until (?:the next time you make your|your next) daily/.test(lastsAt(doc,rank))){
     const kept=collectPortableCompiledEffects(party,state,encounter.id,606);
     if(!kept[key]||endAtDailyPreparations(kept)[key])throw Error('goes on after daily preparations');
     seen.add('ended by daily preparations');
    }
    if(length>6&&left(600+length))throw Error('outlasted its time after the fight');
   }
   seen.add('rank '+rank);if(picked.key)seen.add('option '+picked.key);
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=[...Array.from({length:11-base},(_,i)=>'rank '+(base+i)+(base+i===10&&!open10?' slot':'')),'too few actions',...(cantrip?[]:['nothing left']),...(armored?['unknown armor']:[]),...(/Each time the target [^.]*? minutes?\./.test(words)?['worn away']:[]),...(choices.length>1?['no choice made',...choices.map(o=>'option '+o.key)]:[]),...(!wanted&&others>10&&!around?[]:['too far']),...(around?['allies around']:[]),...(perAction?['targets for other actions','several targets']:Array.from({length:11-base},(_,i)=>base+i).some(r=>most(r)>1)?['too many targets','several targets']:[]),...(only||healsOnly&&healed!=='any'?['wrong kind of creature']:[])];
 return {trials:ran,accepted,disrupted:0,gaps:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures};
}
