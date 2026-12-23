// Mutagens, really drunk through the native transaction. One table of numbers
// per situation is read three ways: from the compiled entry's text, from the
// pinned Foundry effect item (with raw patterns for what it cannot state), and
// from the statistics the live engine then gives the drinker.
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {finalSurgeBinding} from '../src/lib/rules/integration/ownedDoseActivity';
import {maneuverDefenseDC,applySaveFeatures,getEffectiveAC,getEffectiveAttackBonus,resolveCombatPerceptionCheck,resolveCombatSkillCheck,resolveEffectSave,resolveRolledEffectSave,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {athleticsTargetSizeAllowed} from '../src/lib/rules/combat/athleticsManeuvers';
import {hasCondition} from '../src/lib/rules/combat/conditionState';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {resolveSpellAttackModifier,resolveSpellDC} from '../src/lib/rules/integration/spellChecks';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamageMitigation';
import {createdEnergyChoice} from '../src/lib/rules/integration/energyMutagenProfiles';
import {energyBurstPlan} from '../src/lib/rules/integration/energyMutagenRules';
import {createdMutagenChoice,projectCombatTemporarySkill} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {advanceFullHealthTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {skillOutcomeContributions} from '../src/lib/rules/exploration/skillOutcomeRules';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {timedConsumableSkillModifiers} from '../src/lib/rules/integration/timedConsumableEffects';
import {applyDegreeAdjustments} from '../src/lib/rules/resolution/checks';
import {rollSpellDamagePackets} from '../src/lib/spellEffects';
import {effectiveRageVision} from '../src/lib/playerBarbarianRules';
import {liveCombatBulk} from '../src/lib/inventoryEncumbrance';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../src/lib/pf2eClassProgression';
import {ALL_SKILLS,rollFormula} from '../src/lib/pf2eRules';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import type {CompiledEntry,Json,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,ConditionInstance,ConsumableItem,DegreeOfSuccess,SkillKey,WeaponAttack} from '../src/types/pf2e';
import {plain,type SourceDoc} from './compile-entries';
import {holds,linkedEffect,type GrantTable} from './fuzz-dose-grants';
import type {ReactionResult} from './fuzz-reaction-entries';

type Save='fortitude'|'reflex'|'will';
type Grant=Readonly<Record<string,Json>>;
// Raw upstream rules; each field is checked where it is read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
const saves:readonly Save[]=['fortitude','reflex','will'],traits=['','visual','mental'] as const,elements=['acid','cold','electricity','fire'] as const;
const degrees:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
const damages=[...elements,'sonic','bludgeoning','piercing','slashing','bleed'] as const;
const skills=ALL_SKILLS.map(s=>s.key),recalled=['arcana','crafting','medicine','nature','occultism','religion','society','athletics'];
/** A skill and what it is used for; '' is any other use. */
const uses:readonly (readonly [string,string])[]=[...skills.map(s=>[s,''] as const),...recalled.map(s=>[s,'recall-knowledge'] as const),...['escape','squeeze','tumble-through'].map(a=>['acrobatics',a] as const),['athletics','shove'],['athletics','trip'],['athletics','escape']];
const attacks=['melee','finesse','unarmed','ranged by Dexterity','spell'] as const,maneuvers=['shove','trip','disarm'] as const;
const levels=[13,14,15,16,18,19,20,22,23,24,26,27,28,30,31,32,34,35,36,38,39,40]; // Level-based DCs, levels -1 to 20.

interface Reader {
 seconds:number;skill(name:string,action:string):number;skillDegree(name:string,action:string,from:DegreeOfSuccess):number;
 save(save:Save,trait:string):number;saveAgainst(outcome:'forced movement'|'prone'):number;saveDegree(save:Save,trait:string,from:DegreeOfSuccess):number;
 perception(visual:boolean):number;initiative(by:'Perception'|'Stealth'):number;attack(kind:typeof attacks[number]):number;defense(save:Save,action:typeof maneuvers[number]):number;spellDC():number;
 speed(kind:'land'|'climb'):number;temporaryHp():number;hpLost():number;hpBackAfter():number;ac(armored:boolean):number;reach():number;
 /** Change per damage die of a weapon or a spell. */
 perDie(kind:'weapon'|'spell'):number;
 /** Highest extra damage of the attuned element, by weapon. */
 extra(kind:'melee'|'unarmed'|'ranged'):string;
 resistance(type:string):number;weakness(type:string):number;unarmed():readonly string[];bulk():readonly [number,number];rank():string;sizes():number;
 allAround():boolean;lowLight():boolean;encumbered():boolean;surge():boolean;burst():string;
}
/** Only non-zero cells, so a table shows exactly what the mutagen does. */
function table(r:Reader):GrantTable{
 const [soon,most]=r.bulk(),named=(label:string,value:string):[string,number]=>[label+value,value?1:0];
 const cells:[string,number][]=[['seconds',r.seconds],
  ...uses.map(([s,a])=>[s+(a?' to '+a:''),r.skill(s,a)] as [string,number]),['lore',r.skill('lore','')],
  ...uses.filter(([,a])=>a===''||a==='recall-knowledge').flatMap(([s,a])=>degrees.map(d=>[s+(a?' to '+a:'')+' '+d+' becomes',r.skillDegree(s,a,d)] as [string,number])),
  ...saves.flatMap(s=>traits.flatMap(t=>[[s+' against '+(t||'anything'),r.save(s,t)] as [string,number],...degrees.map(d=>[s+' '+d+' against '+(t||'anything')+' becomes',r.saveDegree(s,t,d)] as [string,number])])),
  ...(['forced movement','prone'] as const).map(o=>['saves against '+o,r.saveAgainst(o)] as [string,number]),
  ['Perception',r.perception(false)],['visual Perception',r.perception(true)],...(['Perception','Stealth'] as const).map(by=>['initiative by '+by,r.initiative(by)] as [string,number]),...attacks.map(a=>[a+' attacks',r.attack(a)] as [string,number]),
  ...maneuvers.flatMap(m=>(['fortitude','reflex'] as const).map(s=>[s+' DC against '+m,r.defense(s,m)] as [string,number])),['spell DC',r.spellDC()],
  ['land Speed',r.speed('land')],['climb Speed',r.speed('climb')],['temporary HP',r.temporaryHp()],['HP lost',r.hpLost()],['seconds until temporary HP return',r.hpBackAfter()],
  ['AC unarmored',r.ac(false)],['AC in armor',r.ac(true)],['reach',r.reach()],['weapon damage per die',r.perDie('weapon')],['spell damage per die',r.perDie('spell')],
  ...(['melee','unarmed','ranged'] as const).map(k=>named('extra '+k+' damage ',r.extra(k))),...damages.flatMap(t=>[['resistance '+t,r.resistance(t)],['weakness '+t,r.weakness(t)]] as [string,number][]),
  ...r.unarmed().map(u=>named('attack ',u)),['Bulk before encumbered',soon],['most Bulk',most],named('chosen skill ',r.rank()),['sizes to Shove or Trip',r.sizes()],
  ['all-around vision',Number(r.allAround())],['low-light vision',Number(r.lowLight())],['Encumbered',Number(r.encumbered())],['Final Surge',Number(r.surge())],named('burst ',r.burst())];
 return Object.fromEntries(cells.filter(([,v])=>v!==0).sort(([a],[b])=>a<b?-1:1));
}
/** Same-typed bonuses do not add up; untyped changes do. */
function stacked(rows:readonly {readonly type?:string;readonly value:number}[]):number{
 const typed=new Map<string,number[]>();let total=0;
 for(const {type='untyped',value} of rows)if(type==='untyped')total+=value;else typed.set(type,[...typed.get(type)??[],value]);
 for(const values of typed.values())total+=Math.max(0,...values)+Math.min(0,...values);
 return total;
}
const shifted=(from:DegreeOfSuccess,rows:readonly {from:string;to:string}[])=>{const to=rows.find(r=>r.from===from)?.to;return to?degrees.indexOf(to as DegreeOfSuccess)-degrees.indexOf(from):0;};
/** The drinker wears either no armor or armor worth +2 with room for 1 Dexterity. */
const dexterity=4,armors={bare:{bonus:0,cap:Infinity},worn:{bonus:4,cap:1}},armorClass=(armor:{bonus:number;cap:number},bonus:number,cap:number)=>Math.max(armor.bonus,bonus)+Math.min(dexterity,armor.cap,cap);
const acChange=(armored:boolean,bonus:number,cap:number)=>{const armor=armored?armors.worn:armors.bare;return armorClass(armor,bonus,cap)-armorClass(armor,0,Infinity);};
const burstText=(dice:readonly number[],sides:number,dc:number,save:string,feet:number,actions:number)=>dice.join('/')+' d'+sides+' '+feet+' feet DC '+dc+' '+save+' '+actions+' actions';
/** Whole tens of minutes left: at once, after the first, and at the end. */
const left=(seconds:number)=>[seconds,seconds-1,1200,1199,599];

export function entryMutagenTable(data:Readonly<Record<string,Json>>,element:string,level:number):GrantTable{
 const all=[...data.grants as readonly Grant[],...data.drawbacks as readonly Grant[]],of=(kind:string,match:(g:Grant)=>boolean=()=>true)=>all.filter(g=>g.kind===kind&&match(g));
 const sum=(list:readonly Grant[])=>stacked(list.map(g=>({type:String(g.type),value:Number(g.value)}))),has=(v:Json|undefined,x:string)=>v===undefined||(v as string[]).includes(x),scoped=(g:Grant,t:string)=>!(g.traits as string[]).length||has(g.traits,t);
 const first=(kind:string)=>of(kind)[0],seconds=Number(data.seconds),number=(kind:string,key='value')=>Number(first(kind)?.[key]??0);
 const degree=(kind:string,match:(g:Grant)=>boolean,from:DegreeOfSuccess)=>shifted(from,of(kind,match).map(g=>({from:String(g.from),to:String(g.to)})));
 const damageType=(g:Grant,t:string)=>g.damageType==='attuned'?t===element:g.damageType==='not-attuned'?elements.some(e=>e===t)&&t!==element:g.damageType===t||g.damageType==='physical'&&['bludgeoning','piercing','slashing','bleed'].includes(t)&&!has(g.except??[],t);
 const suits:Record<typeof attacks[number],string[]>={melee:['all','strike'],finesse:['all','strike','dexterity'],unarmed:['all','strike','unarmed'],'ranged by Dexterity':['all','strike','dexterity'],spell:['all']};
 return table({seconds,
  skill:(s,a)=>sum(of('skill-modifier',g=>(g.skill===s||g.skill==='any')&&(g.actions===undefined||!!a&&has(g.actions,a)))),
  skillDegree:(s,a,d)=>degree('skill-degree',g=>(g.skill===s||g.skill==='any')&&(g.actions===undefined||!!a&&has(g.actions,a)),d),
  save:(s,t)=>sum(of('save-modifier',g=>(g.save===s||g.save==='all')&&g.inflicts===undefined&&scoped(g,t))),saveAgainst:o=>sum(of('save-modifier',g=>(g.save==='will'||g.save==='all')&&(g.inflicts===undefined?scoped(g,''):has(g.inflicts,o==='prone'?'prone':'forced-movement')))),
  saveDegree:(s,t,d)=>degree('save-degree',g=>g.save===s&&scoped(g,t),d),
  perception:v=>sum(of('perception-modifier',g=>g.traits===undefined||v)),initiative:by=>by==='Perception'?sum(of('perception-modifier',g=>g.traits===undefined)):sum([...of('initiative-modifier'),...of('skill-modifier',g=>g.skill==='stealth'&&g.actions===undefined)]),
  attack:k=>sum(of('attack-modifier',g=>suits[k].includes(String(g.attacks)))),defense:(s,a)=>sum([...of('save-dc-modifier',g=>g.save===s&&has(g.against,a)),...of('save-modifier',g=>(g.save===s||g.save==='all')&&g.inflicts===undefined&&scoped(g,''))]),spellDC:()=>sum(of('spell-dc-modifier')),
  speed:k=>sum(of('speed-modifier',g=>k==='land'||g.speeds==='all')),temporaryHp:()=>number('temporary-hp'),hpLost:()=>number('damage-taken','perLevel')*level,hpBackAfter:()=>{const s=number('temporary-hp','renewsAfterFullHealthSeconds');return s<seconds?s:0;},
  ac:armored=>first('ac-modifier')?acChange(armored,number('ac-modifier'),number('dexterity-cap')):0,reach:()=>number('reach-increase','feet'),
  perDie:k=>sum(of('damage-per-die',g=>has(g.damage,k))),extra:k=>k==='melee'&&first('strike-damage')?String(first('strike-damage').formula):'',
  resistance:t=>Math.max(0,...of('resistance',g=>damageType(g,t)).map(g=>Number(g.value))),weakness:t=>Math.max(0,...of('weakness',g=>damageType(g,t)).map(g=>Number(g.value))),
  unarmed:()=>of('unarmed-attack').map(g=>[g.name,g.formula,g.damageType,...(g.traits as string[]),...(g.specialization&&level<greater?['specialized']:[])].join(' ')),
  bulk:()=>[number('bulk-limit-decrease','encumbered'),number('bulk-limit-decrease','maximum')],rank:()=>first('skill-rank')?String(first('skill-rank').rank)+' at '+first('skill-rank').chosen+(first('skill-rank').skills?' by Intelligence':''):'',
  sizes:()=>number('maneuver-size','sizes'),allAround:()=>of('sense',g=>g.sense==='all-around-vision').length>0,lowLight:()=>of('sense',g=>g.sense==='low-light-vision').length>0,
  encumbered:()=>of('condition',g=>g.condition==='encumbered'&&g.removable===false).length>0,surge:()=>of('action',g=>g.action==='final-surge'&&g.ends===true).length>0,
  burst:()=>{const b=first('burst');return b?burstText(left(seconds).map(s=>Math.min(Number(b.maxDice),Math.floor(s/Number(b.intervalSeconds))*Number(b.dicePerInterval))),Number(b.die),Number(b.dc),String(b.save),Number(b.feet),Number(b.actions)):'';},
 });
}
/** From this level a fighter already has greater weapon specialization. */
const greater=15;
const units:Record<string,number>={rounds:6,minutes:60,hours:3600};
const readable=['FlatModifier','AdjustDegreeOfSuccess','TempHP','LoseHitPoints','ChoiceSet','Weakness','Resistance','DamageDice','DexterityModifierCap','GrantItem','ActiveEffectLike','RollOption','Strike','ItemAlteration','AdjustModifier','Sense'];
/** The effect item's own rules. The few benefits it leaves out, and the Bulk
 * limits one tier misstates, are read from the raw text by blind patterns. */
export function pinnedMutagenTable(item:SourceDoc,effect:SourceDoc,element:string,level:number):GrantTable{
 const rules=((effect.system.rules??[]) as Raw[]),unknown=rules.find(r=>!readable.includes(r.key)),text=plain(String(item.system.description.value)),{duration}=effect.system;
 if(unknown)throw Error('No oracle for rule '+unknown.key);
 const number=(p:RegExp)=>Number(p.exec(text)?.[1]??0),seconds=Number(duration.value)*(units[duration.unit]??NaN);
 const active=(key:string,options:readonly string[]=[])=>rules.filter(r=>r.key===key&&!String(r.selector).startsWith('{item|id}')&&holds(r.predicate??[],new Set([...options,'energy-mutagen:'+element]))),on=(r:Raw,names:readonly string[])=>[r.selector].flat().some(s=>names.includes(s));
 const sum=(names:readonly string[],options:readonly string[]=[])=>stacked(active('FlatModifier',options).filter(r=>on(r,names)&&typeof r.value==='number'&&!r.damageType).map(r=>({type:r.type,value:active('AdjustModifier',options).filter(a=>on(a,names)&&a.slug===r.slug&&a.mode==='upgrade').reduce((n,a)=>Math.max(n,a.value),r.value as number)})));
 const perDie=(names:readonly string[])=>active('FlatModifier').some(r=>on(r,names)&&/^(-@weapon\.system\.damage\.dice|@weapon\.system\.damage\.dice \* -1)$/.test(String(r.value)))?-1:0;
 const degree=(names:readonly string[],options:readonly string[],from:DegreeOfSuccess)=>active('AdjustDegreeOfSuccess',options).filter(r=>on(r,names)).reduce((n,r)=>n+(r.adjustment[from]==='one-degree-better'?1:r.adjustment[from]==='one-degree-worse'?-1:0),0);
 const used=(a:string)=>a?['action:'+a]:[],trait=(t:string)=>t==='visual'?['visual']:t?['item:trait:'+t]:[];
 const resisted=(key:string,t:string)=>Math.max(0,...active(key).filter(r=>!(r.exceptions??[]).includes(t)&&(r.type===t||r.type.startsWith('{')&&t===element||r.type==='physical'&&['bludgeoning','piercing','slashing','bleed'].includes(t))).map(r=>Number(r.value)));
 const grants=(name:string)=>rules.some(r=>r.key==='GrantItem'&&String(r.uuid).endsWith('.'+name)),cap=rules.find(r=>r.key==='DexterityModifierCap'),extra=rules.find(r=>r.key==='DamageDice'||r.key==='FlatModifier'&&r.damageType),special=rules.some(r=>r.slug==='weapon-specialization');
 const attack:Record<typeof attacks[number],string[]>={melee:['attack-roll','strike-attack-roll'],finesse:['attack-roll','strike-attack-roll','dex-attack'],unarmed:['attack-roll','strike-attack-roll','unarmed-attack-roll'],'ranged by Dexterity':['attack-roll','strike-attack-roll','dex-attack'],spell:['attack-roll']};
 const burst=/(\d+)-action activity\. This deals \[\[\/r (\d+)d(\d+)\]\].*?every full (\d+) minutes.*?maximum (\d+)d/.exec(text),training=/You become trained in one (Intelligence-based )?skill/.exec(text);
 return table({seconds,
  skill:(s,a)=>sum([s==='lore'?'lore-skill-check':s,'skill-check'],used(a)),skillDegree:(s,a,d)=>degree([s,'skill-check'],used(a),d),
  // Serene's lower tiers state the higher mental bonus as its own modifier.
  save:(s,t)=>sum([s,'saving-throw'],trait(t)),saveAgainst:()=>sum(['will'])+number(/\+(\d) item bonus.*to saving throws against effects that attempt to force you to move or knock you Prone/),saveDegree:(s,t,d)=>degree([s,'saving-throw'],trait(t),d),
  perception:v=>sum(['perception'],v?['visual']:[]),initiative:by=>by==='Perception'?sum(['perception']):sum(['stealth','initiative']),attack:k=>sum(attack[k]),defense:(s,a)=>sum([s,s+'-dc'],used(a)),spellDC:()=>sum(['spell-dc'],['serene-mutagen-dc-penalty']),
  speed:k=>k==='land'?sum(['land-speed']):-number(/Your speeds are reduced by (\d+) feet/),temporaryHp:()=>Number(rules.find(r=>r.key==='TempHP')?.value??0),
  hpLost:()=>{const r=rules.find(r=>r.key==='LoseHitPoints');if(!r)return 0;if(r.recoverable!==false||r.value!=='2*@actor.level')throw Error('No oracle for lost Hit Points');return 2*level;},
  hpBackAfter:()=>seconds>60&&/maximum Hit Points for at least 1 full minute, you regain the temporary/.test(text)?60:0,ac:armored=>cap?acChange(armored,sum(['ac']),cap.value):0,
  reach:()=>Number(rules.find(r=>r.path==='system.attributes.reach.base')?.value??0),perDie:k=>k==='weapon'?perDie(['strike-damage']):/per damage die to all weapon, unarmed attack, and spell damage/.test(text)?-1:0,
  extra:k=>{
   if(k!=='melee'||!extra)return '';
   if(extra.selector!=='melee-strike-damage'||!extra.damageType.startsWith('{')||holds(extra.predicate,new Set(['item:trait:unarmed'])))throw Error('No oracle for extra damage');
   return extra.dieSize?(extra.diceNumber??1)+extra.dieSize:String(extra.value);
  },
  resistance:t=>resisted('Resistance',t),weakness:t=>resisted('Weakness',t),
  unarmed:()=>rules.filter(r=>r.key==='Strike').map(r=>[r.slug??r.baseType,r.damage.base.dice+r.damage.base.die,r.damage.base.damageType,...r.traits.filter((t:string)=>t!=='unarmed'),...(special&&level<greater?['specialized']:[])].join(' ')),
  bulk:()=>[number(/carry (\d) less Bulk/),number(/maximum Bulk you can carry is reduced by (\d)/)],
  rank:()=>training?'at-least-trained at '+(/chosen at creation/.test(text)?'creation':'?')+(training[1]?' by Intelligence':''):rules.some(r=>/^system\.skills\..*\.rank$/.test(r.path??'')&&r.value===0)?'untrained at activation':'',
  sizes:()=>({two:2,three:3} as Record<string,number>)[/up to (\w+) sizes larger/.exec(text)?.[1]??'']??0,allAround:()=>rules.some(r=>r.path==='system.attributes.flanking.flankable'&&r.value===false),lowLight:()=>rules.some(r=>r.key==='Sense'&&r.selector==='low-light-vision'),
  encumbered:()=>grants('Encumbered'),surge:()=>grants('Final Surge'),
  burst:()=>burst?burstText(left(seconds).map(s=>Math.min(Number(burst[5]),Math.floor(s/60/Number(burst[4]))*Number(burst[2]))),Number(burst[3]),number(/dc:(\d+)/),/@Check\[(\w+)/.exec(text)![1],number(/cone\|distance:(\d+)/),Number(burst[1])):'',
 });
}

const now=120,proficiency=(level:number,rank:number)=>rank?level+rank:0;
const attributes={str:3,dex:dexterity,con:2,int:1,wis:2,cha:1};
/** A complete sheet-bound fighter: every mutagen owner needs verified numbers. */
function person(id:string,over:Partial<Combatant>,level:number,armored=false):Combatant{
 const ranks=Object.fromEntries(skills.map((s,i)=>[s,([2,0,4,2,0] as const)[i%5]])) as Record<SkillKey,number>;
 const rank=getClassWeaponRank('Fighter',level,'unarmed','brawling',undefined),spec=getWeaponSpecializationBonus('Fighter',level,rank);
 const fist={id:'fist',name:'Fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:3+level+rank,potency:0,striking:0,damageDice:1,damageDie:4,damageBonus:3+spec,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:['unarmed','agile','finesse']};
 const armor=armored?{ownerId:id,level,rank:2,dexterity,armorSource:'armor:medium',armorItemBonus:4,potency:0,dexterityCap:1}:{ownerId:id,level,rank:2,dexterity,armorSource:'armor:unarmored',armorItemBonus:0,potency:0,dexterityCap:10};
 return {id,sourceCharacterId:id,name:'Fuzz drinker',side:'pc',className:'Fighter',size:'Medium',x:4,y:4,zFt:0,level,actionsRemaining:3,currentHp:200,maxHp:200,tempHp:0,conditions:[],feats:[],lores:[],weapons:[fist],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,
  playerAttributes:attributes,skillRanks:ranks,skills:Object.fromEntries(ALL_SKILLS.map(s=>[s.key,attributes[s.ability]+proficiency(level,ranks[s.key])])),armorClassBasis:armor,ac:10+(armored?5:dexterity)+level+2,speedFt:40,alternateSpeeds:{climb:30},vision:'normal',initiative:1,perception:8,
  saves:{fortitude:10,reflex:10,will:10},combatBulkBasis:{ownerId:id,size:'Medium',strength:3,capacityBonus:0,items:[],stock:[]},...over} as unknown as Combatant;
}
const weapon=(over:Partial<WeaponAttack>)=>({id:'sword',name:'Sword',group:'sword',weaponCategory:'martial',attackAttribute:'str',attackBonus:20,damageDice:3,damageDie:8,damageBonus:5,potency:0,damageType:'slashing',propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:[],...over}) as unknown as WeaponAttack;
const weapons:Record<Exclude<typeof attacks[number],'spell'>,WeaponAttack>={melee:weapon({}),finesse:weapon({attackAttribute:'dex',traits:['finesse']}),unarmed:weapon({weaponCategory:'unarmed',group:'brawling',traits:['unarmed']}),'ranged by Dexterity':weapon({group:'bow',attackAttribute:'dex',isRanged:true})};
export function liveMutagenTable(before:Combatant,drunk:Combatant,sourceId:string,element:string,chosen:string|undefined,armored:readonly [Combatant,Combatant]):GrantTable{
 const grant=drunk.conditions.find(c=>c.sourceId===sourceId);
 if(!grant)return {};
 // Being Encumbered has its own consequences, which are not the mutagen's.
 const heavy=hasCondition(drunk,'Encumbered'),burdened=(c:Combatant)=>heavy?{...c,conditions:[...c.conditions.filter(x=>x.name!=='Encumbered'),{name:'Encumbered'} as ConditionInstance]}:c;
 const was=burdened(before),is=burdened(drunk),foe=person('foe',{side:'enemy',x:5,conditions:[]},3),gain=(measure:(c:Combatant)=>number)=>measure(is)-measure(was),board=new Map();
 const seconds=Number(grant.expiresAtSeconds)-now,outcome=(s:string,a:string,from:DegreeOfSuccess)=>degrees.indexOf(applyDegreeAdjustments(from,skillOutcomeContributions(is,a||'rolled-skill',s,2).degreeAdjustments).degree)-degrees.indexOf(from);
 const old=chosen?was.skillRanks![chosen as SkillKey]!:0,fresh=chosen?projectCombatTemporarySkill(is,chosen as SkillKey)?.rank:undefined;
 const mitigated=(t:string)=>resolveCombatDamageMitigation([is],is,{targetId:is.id,rawDamage:60,damageType:t}).total-60;
 const strike=(c:Combatant,w:WeaponAttack,die:number,asked:number[]=[])=>({...planStrikeDamage(c,foe,w,[c,foe],1,false,false,false,undefined,sides=>{asked.push(sides);return die;}),asked});
 /** Every die at 1 shows how many there are; the die asked for shows their size. */
 const extra=(w:WeaponAttack)=>{
  const mine=strike(is,w,1),own=strike(was,w,1),amount=mine.extraPackets.filter(p=>p.type===element).reduce((n,p)=>n+p.amount,0);
  return !amount?'':mine.asked.length===own.asked.length?String(amount):amount+'d'+mine.asked.at(-1);
 };
 /** What the chosen skill gained or lost by its new rank, which has its own cell. */
 const trained=(s:string)=>s===chosen&&fresh!==undefined?proficiency(was.level,fresh)-proficiency(was.level,old):0;
 return table({seconds,
  skill:(s,a)=>{
   if(s==='lore')return stackModifiers(timedConsumableSkillModifiers(is.conditions,'lore')).total;
   const total=gain(c=>(a==='shove'||a==='trip'?resolveTargetedCombatSkillCheck(c,'athletics',foe,a):resolveCombatSkillCheck(c,s as SkillKey,[],undefined,a||undefined)).total);
   return total-trained(s);
  },
  skillDegree:outcome,save:(s,t)=>gain(c=>resolveEffectSave(c,s,t?[t]:[]).total),
  saveAgainst:o=>gain(c=>resolveRolledEffectSave(c,'will',10,20,[],[],[],{movement:o==='prone'?{inflictsProne:true}:{forcedMovement:true}}).total),
  // Class save features upgrade the same results, so the drink is read without a class.
  saveDegree:(s,t,d)=>degrees.indexOf(applySaveFeatures({...is,className:undefined},s,d,{traits:t?[t]:[]}))-degrees.indexOf(d),
  perception:v=>gain(c=>resolveCombatPerceptionCheck(c,v?{requiresVision:true}:{}).total),initiative:by=>gain(c=>by==='Perception'?resolveCombatPerceptionCheck(c,{initiative:true}).total:resolveCombatSkillCheck(c,'stealth',[],undefined,'initiative').total)-(by==='Stealth'?trained('stealth'):0),
  attack:k=>gain(c=>k==='spell'?resolveSpellAttackModifier(c,10,{onOwnTurn:true}).total:getEffectiveAttackBonus(c,weapons[k],null,0).bonus),defense:(s,a)=>gain(c=>maneuverDefenseDC(c,s as 'fortitude'|'reflex',a)),
  spellDC:()=>gain(c=>resolveSpellDC(c,20,undefined,[],true).total),speed:k=>gain(c=>movementAllowanceFt(c,[c],k==='land'?'stride':'climb')),
  temporaryHp:()=>drunk.tempHp??0,hpLost:()=>before.currentHp-drunk.currentHp,
  hpBackAfter:()=>{
   if(!drunk.tempHp)return 0;
   const spent=advanceFullHealthTemporaryHp({...drunk,tempHp:0,temporaryHpPool:undefined} as Combatant,now);
   return [59,60,61].find(s=>advanceFullHealthTemporaryHp(spent,now+s).tempHp===drunk.tempHp)??0;
  },
  ac:worn=>{const [a,b]=worn?[burdened(armored[0]),burdened(armored[1])]:[was,is];return getEffectiveAC(b,null,[b],board).ac-getEffectiveAC(a,null,[a],board).ac;},reach:()=>gain(c=>meleeReachFt(c,weapons.melee)),
  perDie:k=>k==='weapon'?(strike(is,weapons.melee,3).baseDmg-strike(was,weapons.melee,3).baseDmg)/3:gain(c=>rollSpellDamagePackets({damageFormula:'4d6',damageType:'sonic'},f=>rollFormula(f,()=>3).total,c)[0].amount)/4,
  extra:k=>extra(k==='ranged'?weapons['ranged by Dexterity']:weapons[k]),resistance:t=>Math.max(0,-mitigated(t)),weakness:t=>Math.max(0,mitigated(t)),
  unarmed:()=>is.weapons.filter(w=>!was.weapons.some(x=>x.id===w.id)).map(w=>{
   const rank=getClassWeaponRank('Fighter',was.level,'unarmed','brawling',undefined),unit=rank>=8?4:rank>=6?3:rank>=4?2:0,spec=w.damageBonus-attributes.str,ordinary=getWeaponSpecializationBonus('Fighter',was.level,rank);
   if(w.striking!==0||getEffectiveAttackBonus(is,w,null,0).bonus!==getEffectiveAttackBonus(is,is.weapons[0],null,0).bonus)throw Error('the granted attack differs from a fist');
   const better=spec===(ordinary?2*unit:unit)&&spec!==ordinary;
   if(!better&&spec!==ordinary)throw Error('weapon specialization is wrong');
   return [w.name.replace('Mutagen ','').toLowerCase(),w.damageDice+'d'+w.damageDie,w.damageType,...w.traits.filter(t=>t!=='unarmed'),...(better?['specialized']:[])].join(' ');
  }),
  bulk:()=>{const a=liveCombatBulk(before),b=liveCombatBulk(drunk);return a&&b?[a.encumberedLimit-b.encumberedLimit,a.maxBulk-b.maxBulk]:[-1,-1];},
  rank:()=>fresh===undefined?'':fresh===0?'untrained at '+grant.temporaryMutagenSkill!.selectedAt:fresh===Math.max(2,old)?'at-least-trained at '+grant.temporaryMutagenSkill!.selectedAt+(createdMutagenChoice(sourceId,'x','stealth')?'':' by Intelligence'):'rank '+fresh,
  sizes:()=>{const n=(['Huge','Gargantuan'] as const).filter(size=>(['shove','trip'] as const).every(a=>athleticsTargetSizeAllowed(is,{size},a))).length;return n?n+1:0;},
  allAround:()=>{const a={...foe,x:is.x-1},b={...foe,id:'other',x:is.x+1};return isFlankedBy(was,a,[was,a,b])&&!isFlankedBy(is,a,[is,a,b]);},lowLight:()=>effectiveRageVision(is)==='low-light',encumbered:()=>heavy,surge:()=>!!finalSurgeBinding.grant(is,now),
  burst:()=>{const at=(s:number)=>energyBurstPlan(is,now+seconds-s),b=at(seconds);return b?burstText(left(seconds).map(s=>at(s)?.dice??-1),6,b.dc,'reflex',b.area.feet,b.actions):'';},
 });
}

/** One other mutagen already at work, which the new one must counteract first. */
const earlier=[{id:'equipment:5ftFTiKY0BMvhzL9',level:5,value:5},{id:'equipment:FZ6SMwiei6NnEp3e',level:12,value:5},{id:'equipment:I1GapZnTPSlbvX2Z',level:7,value:2},{id:'equipment:9F3d43xMDCJNIkDo',level:1,value:1},{id:'equipment:bvIVxDq1wh6IavHP',level:17,value:4}];
/** `expect` differs from the source only in the harness's own tests. */
export function checkMutagenEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,effects:readonly SourceDoc[]=[],expect:(element:string,level:number)=>GrantTable=(element,level)=>pinnedMutagenTable(doc,linkedEffect(doc,effects)!,element,level)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'dose',2);
 if(!linkedEffect(doc,effects))return {...none,gaps:['no pinned effect item to compare with']};
 if(!stock&&!lookupEquipment(entry.sourceId))return {...none,gaps:['item has no live stock']};
 const data=entry.actions.find(a=>a.automation==='automated')!.effects[0].data,failures:string[]=[],encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',defensiveWindows:true,outcomeWindows:true,nowSeconds:now} as unknown as StrikeGeometry;
 const energetic=(data.grants as readonly Grant[]).some(g=>g.kind==='attunement'),training=[...data.grants as readonly Grant[],...data.drawbacks as readonly Grant[]].find(g=>g.kind==='skill-rank'),made=training?.chosen==='creation';
 let ran=0,accepted=0,replaced=0,resisted=0;
 for(let trial=0;trial<trials;trial++){
  const pick=<T>(list:readonly T[])=>list[Math.floor(random.next()*list.length)],element=pick(elements),level=1+Math.floor(random.next()*20),used=Math.floor(random.next()*2.3),held=random.next()<0.9,actions=Math.floor(random.next()*4),choose=random.next()<0.9;
  const other=random.next()<0.3,to=other?'ally':'owner',near=random.next()<0.85,prior=random.next()<0.3?pick(earlier.filter(e=>e.id!==entry.sourceId)):undefined;
  const wanted=training?pick(training.skills?[...training.skills as string[]].filter(s=>s!=='lore'):skills):undefined,record=lookupEquipment(entry.sourceId)!;
  const item={id:'dose',name:record.n,equipmentSourceId:record.id,category:'elixir',quantity:2,usedThisSession:used,...(energetic&&choose?{mutagenEnergyChoice:createdEnergyChoice(record.id,'dose',element)}:{}),...(made&&choose?{mutagenSkillChoice:createdMutagenChoice(record.id,'dose',wanted)}:{})} as ConsumableItem;
  const old=prior?[{name:'Consumable Effect',sourceId:prior.id,applicationId:'activation:preventive-dose',value:prior.value,expiresAtSeconds:now+30} as ConditionInstance]:[];
  const owner=(armored:boolean)=>person('owner',{actionsRemaining:actions,freeHands:held?1:2,consumables:[item],heldItemHands:held?{carry:1}:{},heldWeaponHands:{},carriedItems:[{id:'carry',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],conditions:other?[]:old,combatBulkBasis:{ownerId:'owner',size:'Medium',strength:3,capacityBonus:0,items:[],stock:[{id:'dose',name:item.name,quantity:2,used,unitBulk:0.1}]}} as unknown as Partial<Combatant>,level,armored);
  const ally=(armored:boolean)=>person('ally',{x:near?5:7,conditions:other?old:[]},level,armored),label=entry.sourceId+' #'+trial+' level '+level+(other?near?' to ally':' to distant ally':'')+(prior?' over '+prior.id:'')+(energetic?' '+element:'')+(training?' '+wanted:'');
  const trained=person(to,{},level).skillRanks![wanted as SkillKey]!>0,answered=!energetic&&!training||(energetic||made?choose:choose&&trained);
  const legal=used<2&&held&&actions>=1&&(!other||near)&&answered,natural=1+Math.floor(random.next()*20);
  const use=(armored:boolean)=>routeNativeHealingConsumable(initialCombatantSnapshot([owner(armored),ally(armored)]),'fuzz-'+trial,'owner','dose',geometry,{next:()=>(natural-0.5)/20},undefined,to,training&&!made&&choose?wanted:undefined);
  try{
   const run=use(false);
   ran++;
   if((run.kind==='native')!==legal)throw Error(legal?'legal use was refused: '+('reason' in run?run.reason:''):'illegal use was allowed');
   if(run.kind!=='native')continue;
   if(run.result.status!=='completed')throw Error('did not settle: '+run.result.status);
   const state=run.result.snapshot.state,drunk=state.find(c=>c.id===to)!,user=state.find(c=>c.id==='owner')!,by=state.find(c=>c.id===(other?'owner':'ally'))!;
   if(user.actionsRemaining!==actions-1||user.consumables![0].usedThisSession!==used+1||user.heldItemHands?.carry!==undefined)throw Error('cost is wrong');
   if(by.conditions.length||by.currentHp!==200||by.tempHp)throw Error('someone else was changed');
   if(prior){
    // A mutagen's counteract check uses the level-based DC of the item, minus 10.
    const mine=levels[record.l+1],theirs=levels[prior.level+1],total=natural+mine-10,step=(total>=theirs+10?3:total>=theirs?2:total>theirs-10?1:0)+(natural===20?1:natural===1?-1:0),degree=Math.max(0,Math.min(3,step));
    const ahead=Math.ceil(prior.level/2)-Math.ceil(record.l/2),wins=degree===3?ahead<=3:degree===2?ahead<=1:degree===1?ahead<0:false;
    if(drunk.conditions.some(c=>c.sourceId===prior.id)===wins||drunk.conditions.some(c=>c.sourceId===entry.sourceId)!==wins)throw Error('rolled '+natural+' to replace a level '+prior.level+' mutagen: '+(wins?'it should be replaced':'it should stay'));
    if(!wins){if(drunk.currentHp!==200||drunk.tempHp)throw Error('a mutagen that never took hold still acted');resisted++;accepted++;continue;}
    replaced++;
   }
   const clean=person(to,{...(other?{x:5}:{consumables:user.consumables}),conditions:[]},level),before=other?clean:{...clean,combatBulkBasis:owner(false).combatBulkBasis};
   const worn=use(true);
   if(worn.kind!=='native'||worn.result.status!=='completed')throw Error('legal use in armor was refused');
   const armored=[person(to,{...(other?{x:5}:{}),conditions:[]},level,true),worn.result.snapshot.state.find(c=>c.id===to)!] as const;
   const published=expect(element,level),texts=entryMutagenTable(data,element,level),live=liveMutagenTable(before,drunk,entry.sourceId,element,wanted,armored);
   const differs=(name:string,a:GrantTable,b:GrantTable)=>{const keys=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]);if(keys.length)throw Error(name+' differs from the effect item: '+keys.slice(0,6).map(k=>k+' '+(a[k]??0)+', published '+(b[k]??0)).join('; '));};
   differs('the text',texts,published);differs('live play',live,published);
   const end=now+published.seconds,at=(s:number)=>advanceCombatOwnedEffects(drunk,{kind:'time',nowSeconds:s});
   if(!at(end-1).conditions.some(c=>c.sourceId===entry.sourceId)||at(end).conditions.length)throw Error('it ends at the wrong time');
   if(published['HP lost']){
    const lost=published['HP lost'],healed=(c:Combatant)=>applyCombatHealing([c],c.id,500).state[0].currentHp;
    if(healed(drunk)!==200-lost||healed(at(end))!==200)throw Error('the lost Hit Points heal at the wrong time');
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:!accepted?['never used']:trials>=48&&!replaced&&!resisted?['no earlier mutagen was met']:[],failures};
}
