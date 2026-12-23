// Headless execution of compiled property runes (slice 4.1). A real owner
// Strikes with the etched weapon, or wears the etched armor, with every die
// known. What a rune must do comes from its raw text (and its pinned Foundry
// rule where it has one), read separately from the compiler.
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {ARMOR_PROPERTY_RUNE_SPECS,WEAPON_PROPERTY_RUNE_SPECS,armorAcceptsPropertyRune,weaponAcceptsPropertyRune,weaponPropertyRuneEntry} from '../src/lib/rules/integration/propertyRuneCatalog';
import {settleCombatConditionList} from '../src/lib/rules/integration/combatConditionGrants';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {persistentRecoveryDC,quenchingAutomaticAssistedRecovery} from '../src/lib/rules/integration/persistentDamage';
import {quickstrikeWeapons} from '../src/lib/rules/effects/compiledCoatings';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {searchEquipment} from '../src/lib/equipmentCompendium';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,SkillKey,WeaponAttack} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

type Condition={name:string;value?:number;undead?:boolean;/** Rounds, the end of the attacker's next turn, the start of it, or for good. */rounds?:number;next?:boolean;start?:boolean;forever?:boolean;/** Only as long as the rune's own persistent damage. */linked?:boolean};
export interface PublishedRune {
 usage:string;level:number;price:number;
 extra?:[string,string|undefined];types?:readonly (readonly string[])[];
 persistent?:{formula:string;type:string;undead:boolean;criticalOnly:boolean};
 critical?:readonly Condition[];save?:{dc:number;fail:Condition;worse?:number};
 /** Extra damage to creatures with this trait, as well as or instead of the ordinary extra damage. */special?:readonly {trait:string;formula:string;type:string;instead?:boolean}[];/** Resistance to these types does not count. */ignores?:readonly string[];gains?:'holy'|'unholy';
 on19?:boolean;quickened?:boolean;touch?:boolean;merciful?:boolean;returning?:boolean;/** Its wielder picks between the rune's effect and the specialization. */either?:boolean;arc?:number;shield?:string;mental?:boolean;
 skill?:{name:string;value:number;only?:readonly string[]};recovery?:{ordinary:number;assisted:number|'automatic'};resistance?:number;
}
export function publishedRune(doc:SourceDoc):PublishedRune{
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*\.([A-Za-z -]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/\[\[\/act ([a-z-]+)\]\]/g,'$1').replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
 const out:PublishedRune={usage:String(doc.system.usage.value),level:doc.system.level.value,price:doc.system.price.value.gp},set=(part:Partial<PublishedRune>)=>{Object.assign(out,part);};
 const extra=/(?:additional|extra|add) (\d+d\d+) (?:additional )?(acid|cold|electricity|fire|sonic|spirit|void) damage/.exec(text),bane=/deals (\d+d\d+) additional damage of the weapon's damage type/.exec(text);
 if(extra)set({extra:[extra[1],extra[2]]});
 if(bane){const [,singles,a,b]=/chooses ([a-z, ]+), or both (\w+) and (\w+)\./.exec(text)!;set({extra:[bane[1],undefined],types:[...singles.split(', ').map(t=>[t]),[a,b]]});}
 const lasting=/(?:extra|plus) (\d+d\d+) persistent (\w+) damage( to undead)?( on a critical hit)?/.exec(text);
 if(lasting)set({persistent:{formula:lasting[1],type:lasting[2],undead:!!lasting[3],criticalOnly:!!lasting[4]}});
 const worn=/On a critical hit, the target takes (\d+d\d+) persistent (\w+) damage/i.exec(text);
 if(worn)set({persistent:{formula:worn[1],type:worn[2],undead:false,criticalOnly:true}});
 const only=/or an extra (\d+d\d+) against an? (\w+) target/.exec(text),also=/as well as (\d+d\d+) (\w+) damage to (\w+)s and (\d+d\d+) (\w+) damage to (\w+)\./.exec(text);
 if(only)set({special:[{trait:only[2],formula:only[1],type:extra![2],instead:true}]});
 if(also)set({special:[{trait:also[3],formula:also[1],type:also[2]},{trait:also[6],formula:also[4],type:also[5]}]});
 const gains=/Strikes made with it gain the (holy|unholy) trait/.exec(text),ignored=/ignores the target's (?:(\w+) resistance|resistances to ([a-z, ]+)\.)/.exec(text);
 if(gains)set({gains:gains[1] as 'holy'|'unholy'});
 if(ignored)set({ignores:ignored[1]?[ignored[1]]:ignored[2].replace('and ','').split(', ')});
 const undead=/On a critical hit, the undead/.test(text),linked=/as long as it has the persistent damage from this rune/.test(text),after=/critically hit|On a critical hit/.exec(text),rest=after?text.slice(after.index):'';
 const save=/@Check\[fortitude\|dc:(\d+)/.exec(rest),next=/until the end of your next turn/.test(rest);
 const conditions=[...rest.matchAll(/(Frightened|Enfeebled|Stupefied|Slowed|Fascinated|Deafened|Blinded)(?: (\d))?/g)].map(([,name,value]):Condition=>({name,...(value?{value:Number(value)}:{}),...(undead?{undead}:{}),...(linked?{linked}:next?{next}:/for 1 minute/.test(rest)?{rounds:10}:/for 1 round/.test(rest)?{rounds:1,start:true}:/permanently/.test(rest)?{forever:true}:{})}));
 if(save&&conditions.length)set({save:{dc:Number(save[1]),fail:conditions[0],...(/1 hour on a critical failure/.test(rest)?{worse:600}:{})}});else if(conditions.length)set({critical:conditions});
 if(/critical hit on a 19 on the die as long as that result is a success/.test(text))set({on19:true});
 if(/you gain the quickened condition.*only to make a Strike with the etched weapon/.test(text))set({quickened:true});
 if(/can harm creatures without physical form|same effects as a ghost touch rune/i.test(text))set({touch:true});
 if(/has the nonlethal trait and can't be used to make a lethal attack/.test(text))set({merciful:true});
 if(/flies back to your hand after the Strike/.test(text))set({returning:true});
 if(/you choose whether to use it or the merciful effect/.test(text))set({either:true});
 if(/arcs out to deal an equal amount of electricity damage to up to two other creatures/.test(text))set({arc:2});
 const shield=/takes (\d+d\d+) acid damage.*shield raised, the shield takes this damage instead/.exec(text);
 if(shield)set({shield:shield[1]});
 set({mental:doc.system.traits.value.includes('mental')});
 const skill=/\+(\d) item bonus to (\w+) checks(?: to ([A-Za-z-]+) and (\w+))?/.exec(text);
 if(skill)set({skill:{name:skill[2].toLowerCase(),value:Number(skill[1]),...(skill[3]?{only:[skill[3].toLowerCase(),skill[4].toLowerCase()]}:{})}});
 const pinned=doc.system.rules.find((r:Record<string,unknown>)=>r.key==='FlatModifier');
 if(pinned)set({skill:{name:pinned.selector[0],value:pinned.value,only:pinned.predicate[0].or.map((p:string)=>p.replace('action:',''))}});
 const recovery=/from 15 to (\d+) \((?:(\d+) with )?particularly effective assistance( automatically removes)?/.exec(text);
 if(recovery)set({recovery:{ordinary:Number(recovery[1]),assisted:recovery[3]?'automatic':Number(recovery[2])}});
 const resistance=/gain resistance (\d+) to acid, cold, electricity, or fire/.exec(text);
 if(resistance)set({resistance:Number(resistance[1])});
 return out;
}
const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'enemy',size:'Medium',x:0,y:4,zFt:0,level:8,actionsRemaining:3,currentHp:900,maxHp:900,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:20,speedFt:25,vision:'normal',initiative:1,perception:10,skills:{acrobatics:7,athletics:7,stealth:7,diplomacy:7},saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;
const degreeOf=(natural:number,total:number,dc:number)=>Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total>dc-10?1:0)+(natural===20?1:natural===1?-1:0)));
const sides=(formula:string)=>formula.split('d').map(Number),doubled=(formula:string)=>formula.replace(/^\d+/,n=>String(2*Number(n)));
const same=(what:string,live:unknown,published:unknown)=>{if(JSON.stringify(live)!==JSON.stringify(published))throw Error(what+' is '+JSON.stringify(live)+', published '+JSON.stringify(published));};
const dagger=searchEquipment({query:'Dagger',type:'weapon'}).find(e=>e.n==='Dagger')!;

/** `expect` differs from the source only in the harness's own tests. */
export function checkRuneEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect=publishedRune(doc)):ReactionResult{
 return expect.usage.endsWith('armor')?checkArmorRune(entry,expect):checkWeaponRune(entry,random,trials,expect);
}
function checkWeaponRune(entry:CompiledEntry,random:RandomSource,trials:number,expect:PublishedRune):ReactionResult{
 // The form an oil gives, which follows the target's weakness, is checked with that oil.
 const specs=Object.values(WEAPON_PROPERTY_RUNE_SPECS).filter(s=>s.sourceId===entry.sourceId&&!s.weaknessDamage),failures:string[]=[],pick=(count:number)=>Math.floor(random.next()*count),seen=new Set<number>();
 let ran=0,accepted=0;
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',nowSeconds:6,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 const facts=()=>{
  same('creature types',specs.map(s=>[...s.targetTraits??[]].sort().join()).sort(),(expect.types??[[]]).map(t=>[...t].sort().join()).sort());
  for(const s of specs){
   same('level and price',[s.itemLevel,s.priceGp],[expect.level,expect.price]);
   for(const [ranged,type,traits] of [[false,'slashing',[]],[false,'piercing',['Agile','Thrown 10 ft.']],[false,'bludgeoning',[]],[true,'piercing',['Deadly d10']],[false,'bludgeoning',['Versatile P']]] as const)
    same('whether it fits a '+(ranged?'ranged ':'')+type+' weapon',weaponAcceptsPropertyRune({isRanged:ranged,damageType:type,traits:[...traits]},s),
     expect.usage==='etched-onto-a-weapon'||!!expect.gains||(expect.usage==='etched-onto-thrown-weapon'?traits.some(t=>t.startsWith('Thrown')):!ranged&&(type!=='bludgeoning'||traits.some(t=>t==='Versatile P'))));
   if(expect.gains)for(const other of ['holy','unholy'] as const)same('whether it fits a weapon with the '+other+' rune',weaponAcceptsPropertyRune({isRanged:false,damageType:'slashing',traits:[],propertyRunes:[weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS[other])]},s),other===expect.gains);
  }
 };
 try{facts();}catch(error){return {trials:1,accepted:0,disrupted:0,gaps:[],failures:[entry.sourceId+': '+(error instanceof Error?error.message:String(error))]};}
 for(let trial=0;trial<trials;trial++){
  const natural=1+pick(20),face=pick(2),saved=1+pick(20),ac=[20,24,29,37][pick(4)],spec=specs[pick(specs.length)],raised=random.next()<0.5,brave=random.next()<0.2,ghost=random.next()<0.3,etched=!!expect.returning||random.next()<0.85;
  const specialized=!!expect.either&&random.next()<0.6;
  const proof=!ghost&&!!expect.extra?.[1]&&random.next()<0.4;
  const nature=pick(4),traits=nature===0?['undead']:nature===1&&expect.types?[...spec.targetTraits!].slice(0,1):nature===1&&expect.special?[expect.special[0].trait]:nature===2?['humanoid']:['animal'];
  // Only a thrown weapon can show that it comes back. Play has no way to throw one without the rune.
  const thrown=!!expect.returning,runes=etched?[weaponPropertyRuneEntry(spec),...(expect.merciful?[weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.wounding)]:[])]:[];
  const weapon={id:'blade',name:thrown?'Dagger':'Longsword',...(thrown?{equipmentSourceId:dagger.id,rangeIncrementFt:10}:{}),group:thrown?'knife':'sword',weaponCategory:thrown?'simple':'martial',attackBonus:18,potency:1,striking:0,attackAttribute:'str',damageDice:1,damageDie:thrown?4:8,damageBonus:4,
   damageType:thrown?'piercing':'slashing',propertyRunes:runes,isRanged:thrown,reachFt:5,reload:0,loaded:true,traits:thrown?['Agile','Finesse','Thrown 10 ft.','Versatile S']:['Versatile P']} as unknown as WeaponAttack;
  const owner=person({id:'owner',side:'pc',x:2,weapons:[weapon],heldWeaponHands:{blade:1},freeHands:1,className:'Fighter',playerAttributes:{str:4,dex:3,con:2,int:0,wis:1,cha:0},hasCritSpecialization:specialized} as Partial<Combatant>);
  const foe=person({id:'foe',x:3,ac,traits:[...traits,...(ghost?['incorporeal']:[])],...(ghost?{resistances:[{type:'all',value:5}]}:proof?{resistances:[{type:expect.extra![1]!,value:3}]}:{}),...(expect.gains?{weaknesses:[{type:expect.gains,value:2}]}:{}),...(brave?{immunities:['mental']}:{}),...(raised?{shieldHeld:true,shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:200,currentHp:200,brokenThreshold:100},conditions:[{name:'Shield Raised'}]}:{})} as Partial<Combatant>);
  const state=[owner,foe,person({id:'near',x:4,...(proof?{resistances:[{type:expect.extra![1]!,value:3}]}:{})}),person({id:'aside',x:3,y:2}),person({id:'friend',side:'pc',x:3,y:5}),person({id:'far',x:7})];
  const [count,die]=etched&&expect.extra?sides(expect.extra[0]):[0,0],special=etched?(expect.special??[]).filter(d=>traits.includes(d.trait)):[],matches=!!count&&!special.some(d=>d.instead)&&(!expect.types||spec.targetTraits!.some(t=>traits.includes(t))),faces=[[weapon.damageDie,1] as const,...(matches?[[die,count] as const]:[]),...special.map(d=>[sides(d.formula)[1],sides(d.formula)[0]] as const)];
  const base=face?weapon.damageDie as number:1,bonus=matches?count*(face?die:1):0,others=special.map(d=>({type:d.type,amount:sides(d.formula)[0]*(face?sides(d.formula)[1]:1)})),stopped=proof&&!(etched&&expect.ignores?.includes(expect.extra![1]!))?3:0,label=entry.sourceId+' #'+trial+(etched?'':' without the rune')+' rolls '+natural+' against AC '+ac+(raised?' and a shield':'')+' on '+traits[0]+(ghost?' ghost':'')+' save '+saved+(proof?' resisting '+expect.extra![1]:'');
  // The attack, then damage dice, then whatever a critical hit rolls.
  const weaponDice=faces.reduce((sum,[,n])=>sum+n,0);let rolled=0;
  const next=()=>{const at=rolled++;return at===0?(natural-0.5)/20:at<=weaponDice?(face?0.999:0):etched&&expect.save?(saved-0.5)/20:face?0.999:0;};
  try{
   let run=dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest('fuzz-'+trial,'owner','foe','blade',expect.merciful?false:undefined),0,geometry,{next}),mercy=!specialized,asked=0;
   const arced:string[]=[];
   for(;run.snapshot.pending&&asked<6;asked++){
    const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices[pick(prompt.choices.length)];
    if(!prompt.requiredChoice||prompt.reactorId!=='owner')throw Error('asked the wrong thing');
    if(expect.arc){
     same('creatures offered',prompt.choices.flatMap(c=>c.targetId??[]).sort(),['aside','friend','near'].filter(id=>!arced.includes(id)));
     if(choice.targetId)arced.push(choice.targetId);
    }else mercy=/merciful/.test(choice.label);
    run=resumeCombatAction(JSON.parse(JSON.stringify(run.snapshot)),combatPromptDecision(prompt,choice.id),run.snapshot.revision,geometry,{next});
   }
   ran++;
   if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('Strike did not settle');
   const defended=ac+(raised?2:0),plain=degreeOf(natural,natural+18,defended),degree=etched&&expect.on19&&natural===19&&plain===2?3:plain,hit=degree>1,critical=degree===3;
   const after=run.snapshot.state,of=(id:string)=>after.find(c=>c.id===id)!,target=of('foe');
   seen.add(degree);
   if(asked>0!==(etched&&critical&&(!!expect.arc||specialized)))throw Error(asked?'asked without a reason':'the choice was made for the player');
   const change=run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.damage')?.data as {nonlethal?:boolean;damageSource?:{ghostTouch?:boolean}}|undefined;
   if(hit){
    same('ghost touch',change?.damageSource?.ghostTouch===true,etched&&!!expect.touch);
    same('sanctification',(change?.damageSource as {sanctification?:string}|undefined)?.sanctification,etched?expect.gains:undefined);
    same('nonlethal',change?.nonlethal===true,etched&&!!expect.merciful);
   }
   // A Strike is one effect, so resistance to all damage applies once, to the type it lowers most.
   const times=critical?2:1,parts=!hit?[]:expect.types?[(base+4+bonus)*times]:[(base+4)*times,...[...(bonus?[{type:expect.extra![1]!,amount:bonus}]:[]),...others].map(d=>Math.max(0,d.amount*times-(d.type===expect.extra![1]?stopped:0)))],
    dealt=parts.reduce((sum,x)=>sum+x,0)-(ghost?Math.min(5,Math.max(0,...parts)):0)+(hit&&etched&&expect.gains?2:0);
   same('damage',900-target.currentHp,dealt);
   const undead=nature===0,want:string[]=[],show=(name:string,value?:number)=>name+(value?' '+value:'');
   const p=etched?expect.persistent:undefined;
   if(p&&hit&&(critical||!p.criticalOnly)&&(!p.undead||undead))want.push('Persistent Damage '+(critical&&!p.criticalOnly?doubled(p.formula):p.formula)+' '+p.type);
   const suffers=!etched||!critical||!mercy||expect.mental&&brave?[]:[...expect.critical??[],...(expect.save&&degreeOf(saved,saved+10,expect.save.dc)<2?[{...expect.save.fail,...(expect.save.worse&&degreeOf(saved,saved+10,expect.save.dc)===0?{rounds:expect.save.worse}:{})}]:[])].filter(c=>!c.undead||undead);
   want.push(...suffers.map(c=>show(c.name,c.value)));
   // The sword specialization.
   if(critical&&specialized&&!(etched&&mercy))want.push('Off-Guard');
   const shown=(c:Combatant)=>c.conditions.filter(k=>k.name!=='Shield Raised').map(k=>k.name==='Persistent Damage'?k.name+' '+k.damageFormula+' '+k.damageType:show(k.name,k.value)).sort().join('; ');
   same('target',shown(target),want.sort().join('; '));
   if(p&&hit&&critical){
    // The persistent damage itself, against the same resistance.
    const lasting=target.conditions.find(k=>k.name==='Persistent Damage'&&k.damageType===p.type);
    if(lasting)same('persistent damage taken',target.currentHp-applyCombatDamage(after,{targetId:'foe',rawDamage:9,damageType:p.type,extra:{packets:[{type:p.type,amount:9}],persistentRecovery:[lasting]}},'foe',()=>1).state.find(c=>c.id==='foe')!.currentHp,ghost?4:9-(proof&&p.type===expect.extra?.[1]&&!expect.ignores?.includes(p.type)?3:0));
   }
   for(const c of suffers){
    const live=target.conditions.find(k=>k.name===c.name)!,has=(list:readonly Combatant[])=>list.find(x=>x.id==='foe')!.conditions.some(k=>k.name===c.name);
    if(c.rounds)same(c.name+' rounds',live.durationRounds,c.rounds);
    if(c.forever)same(c.name+' lasts',[live.durationRounds,live.expiresAt,live.expiresAtSeconds],[undefined,undefined,undefined]);
    if(c.start){
     let later=[...after];
     for(const [id,phase] of [['owner','end'],['foe','start'],['foe','end']] as const){later=tickConditionDurations(later,[id],phase).combatants;if(!has(later))throw Error(c.name+' ended early');}
     if(has(tickConditionDurations(later,['owner'],'start').combatants))throw Error(c.name+' outlasted the round');
    }
    if(c.linked)same(c.name+' without the persistent damage',settleCombatConditionList(target,target.conditions.filter(k=>k.name!=='Persistent Damage')).conditions.some(k=>k.name===c.name),false);
    if(c.next){
     let later=[...after];
     for(const [id,phase] of [['owner','end'],['foe','start'],['foe','end'],['owner','start']] as const){later=tickConditionDurations(later,[id],phase).combatants;if(!has(later))throw Error(c.name+' ended early');}
     if(has(tickConditionDurations(later,['owner'],'end').combatants))throw Error(c.name+' outlasted the next turn');
    }
   }
   if(arced.length>(expect.arc??0))throw Error('arcs to '+arced.length+' creatures');
   for(const id of ['near','aside','friend','far'])same('damage to '+id,900-of(id).currentHp,arced.includes(id)?Math.max(0,bonus*times-(id==='near'?stopped:0)):0);
   const [dice,size]=sides(expect.shield??'0d1');
   if(raised)same('shield damage',200-target.shield!.currentHp,etched&&critical&&expect.shield?Math.max(0,dice*(face?size:1)-5):0);
   if(thrown)same('thrown weapon in hand',of('owner').heldWeaponHands?.blade===1&&of('owner').weapons[0].loaded!==false,true);
   same('quickened by it',[quickstrikeWeapons(owner),quickstrikeWeapons({...owner,heldWeaponHands:{}})],[etched&&expect.quickened?['blade']:[],[]]);
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:!accepted?['never used']:trials>=48&&!(seen.has(2)&&seen.has(3))?['a hit and a critical hit were not both played']:[],failures};
}
const armors=[['Leather Armor',true],['Hide Armor',true],['Chain Mail',false],['Full Plate',false]] as const;
function checkArmorRune(entry:CompiledEntry,expect:PublishedRune):ReactionResult{
 const specs=Object.values(ARMOR_PROPERTY_RUNE_SPECS).filter(s=>s.sourceId===entry.sourceId),failures:string[]=[];
 let cases=0;
 const check=(run:()=>void)=>{cases++;try{run();}catch(error){failures.push(entry.sourceId+': '+(error instanceof Error?error.message:String(error)));}};
 check(()=>same('runes',specs.length,1));
 const [spec]=specs;
 if(!spec)return {trials:cases,accepted:0,disrupted:0,gaps:[],failures};
 check(()=>same('level and price',[spec.itemLevel,spec.priceGp],[expect.level,expect.price]));
 for(const [name,nonmetal] of armors)check(()=>{const armor=searchEquipment({query:name,type:'armor'}).find(e=>e.n===name);if(!armor)throw Error(name+' is missing');same('whether it fits '+name,armorAcceptsPropertyRune(armor,spec),expect.usage==='etched-onto-armor'||nonmetal);});
 const elements=['acid','cold','electricity','fire'],bare=person({id:'owner',side:'pc'});
 for(const element of expect.resistance?elements:[undefined]){
  const wearer={...bare,wornArmorPropertyRunes:[spec.key+(element?':'+element:'')]};
  for(const type of [...elements,'sonic','slashing'])check(()=>{
   const hurt=900-applyCombatDamage([wearer],{targetId:'owner',rawDamage:20,damageType:type},'owner',()=>1).state[0].currentHp;
   same('damage from 20 '+type,hurt,20-(type===element?expect.resistance!:0));
  });
  for(const type of [...elements,'bleed','poison'])check(()=>{
   const covered=!!expect.recovery&&['acid','fire'].includes(type),automatic=covered&&expect.recovery!.assisted==='automatic';
   same('DC to end '+type,persistentRecoveryDC(wearer,type),covered?expect.recovery!.ordinary:persistentRecoveryDC(bare,type));
   same('assistance ends '+type,quenchingAutomaticAssistedRecovery(wearer,type),automatic);
   if(!automatic)same('assisted DC to end '+type,persistentRecoveryDC(wearer,type,true),covered?expect.recovery!.assisted:persistentRecoveryDC(bare,type,true));
  });
  for(const skill of ['stealth','acrobatics','diplomacy','athletics'] as SkillKey[])for(const use of [undefined,'escape','squeeze','request','make-an-impression','balance','hide'])check(()=>{
   const total=(c:Combatant)=>resolveCombatSkillCheck(c,skill,[],undefined,use).total;
   same(skill+(use?' to '+use:''),total(wearer)-total(bare),expect.skill?.name===skill&&(!expect.skill.only||!!use&&expect.skill.only.includes(use))?expect.skill.value:0);
  });
 }
 return {trials:cases,accepted:cases-failures.length,disrupted:0,gaps:expect.skill||expect.recovery||expect.resistance?[]:['the harness cannot read this armor rune'],failures};
}
