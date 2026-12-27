// Headless execution of compiled oils (slice 3.2). A real owner coats weapons
// and armor through the native action. What each oil must grant comes from the
// pinned Foundry effect item, never from engine output.
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {applyCoatingRequest} from '../src/lib/rules/integration/itemCoating';
import {projectAffixedWeaponRunes} from '../src/lib/rules/integration/affixedWeaponActivation';
import {projectCombatReadState} from '../src/lib/rules/integration/combatReadProjection';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {getEffectiveAC,getEffectiveSave,tickConditionDurations} from '../src/lib/combatEngine';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {wornRevision} from '../src/lib/rules/imports/wornCatalog';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {settleConditionRecurringHealing} from '../src/lib/rules/integration/conditionRecurringHealing';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {BANE_TYPES} from '../src/lib/rules/integration/propertyRuneCatalog';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {counteract} from '../src/lib/rules/effects/counteract';
import {evaluateCheckDegree} from '../src/lib/rules/resolution/checks';
import type {GridTile} from '../src/types/pf2e';
import {coatingSparesTarget} from '../src/lib/rules/effects/compiledCoatings';
import {linkedEffect} from './fuzz-dose-grants';
import type {ReactionResult} from './fuzz-reaction-entries';

/** What the pinned effect item changes on the chosen weapon or armor. */
export interface PinnedCoating {rounds:number;types:string[];potency?:number;striking?:number;resilient?:number;rune?:string;trait?:string;
 edged?:boolean;/** A bane oil's rune also names the jar's recorded type. */chosenType?:boolean;
 resistance?:[readonly string[],number];
 /** Actions to apply it, when the text prints more than one. */ actions?:number;
 /** Only the user's own melee weapon, which then harms only the incorporeal. */ spectral?:boolean;escape?:number;fastHealing?:number;
 skating?:number;ward?:[number,number];healing?:[string,number];paralysis?:[number,number,boolean]}
/** The pinned rules still use the runes' names from before the remaster. */
const renamed:Readonly<Record<string,string>>={disrupting:'vitalizing','greater-disrupting':'vitalizing (greater)','ghost-touch':'ghost touch'};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
/** What the raw markup says about using the oil, apart from its effect item. */
function printedUse(item:SourceDoc):Pick<PinnedCoating,'actions'|'spectral'>{
 const raw=String(item.system.description.value),cost=Number(/Activate<\/strong>\s*<span class="action-glyph">([23])</.exec(raw)?.[1]);
 return {...(cost?{actions:cost}:{}),...(/no effect when applied to another creature's weapon/.test(raw)&&/unable to harm corporeal/.test(raw)?{spectral:true}:{})};
}
export function pinnedCoating(item:SourceDoc,effect:SourceDoc):PinnedCoating{
 const slug=item.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),{unit,value}=effect.system.duration as Raw;
 const out:PinnedCoating={rounds:value*({rounds:1,minutes:10,hours:600} as Record<string,number>)[unit],types:[],...printedUse(item)};
 for(const r of (effect.system.rules??[]) as Raw[]){
  if(r.key==='ChoiceSet'){if(r.choices?.types){out.types=r.choices.types;out.edged=JSON.stringify(r.choices.predicate)==='["item:melee",{"or":["item:damage:type:slashing","item:damage:type:piercing"]}]';}continue;}
  if(r.key==='AdjustModifier'||r.key==='AdjustDegreeOfSuccess'||r.selector==='land-speed')r.variant=true;
  const variant=r.variant?[]:(r.predicate??[]).filter((p:unknown)=>typeof p==='string'&&!p.startsWith('item:type:')) as string[];
  if(!variant.every(p=>p.endsWith(':'+slug)))continue;
  if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-potency')out.potency=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-striking')out.striking=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-resilient')out.resilient=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='add'&&r.property==='traits')out.trait=r.value;
  else if(r.key==='AdjustStrike'&&r.mode==='add'&&r.property==='property-runes')out.rune=renamed[r.value]??r.value;
  else if(r.key==='Resistance')out.resistance=[[r.type].flat(),r.value];
  else if(r.key==='RollOption')continue;
  else if(r.key==='FlatModifier'&&r.selector==='ac'&&r.type==='circumstance')out.ward=[r.value,Number(/prevents (\d+) damage/.exec(String(item.system.description.value))?.[1])];
  else if(r.key==='FlatModifier'&&r.selector==='land-speed'&&r.type==='status'&&JSON.stringify(r.predicate)==='[{"not":"oil-of-skating:uneven"}]')out.skating=r.value;
  else if(r.key==='AdjustModifier'&&r.selector==='land-speed'&&r.mode==='multiply'&&r.value===2&&out.skating)continue;
  else if(r.key==='AdjustDegreeOfSuccess'&&r.selector==='acrobatics'&&r.adjustment?.all==='one-degree-worse'&&out.skating)continue;
  else if(r.key==='FastHealing')out.fastHealing=r.value;
  else if(r.key==='FlatModifier'&&r.selector==='acrobatics'&&r.type==='item'&&JSON.stringify(r.predicate)==='[{"or":["action:escape","action:squeeze"]}]')out.escape=r.value;
  else throw Error('No oracle for rule '+r.key);
 }
 return out;
}
/** Salves that work at once have no effect item: their numbers are read here
 * from the raw markup, apart from the compiler's own grammar. */
function pinnedSalve(item:SourceDoc):PinnedCoating|undefined{
 const raw=String(item.system.description.value),heal=/restores @Damage\[(\d+d\d+)\[healing\]\]/.exec(raw)?.[1],most=/maximum \+(\d+)/.exec(raw)?.[1],hours=/severe heat for (\d+) hour/.exec(raw)?.[1],plain=/restores (\d+d\d+\+\d+) Hit Points/.exec(raw)?.[1];
 if(plain)return {rounds:0,types:[],healing:[plain,0]};
 if(heal&&most&&hours)return {rounds:Number(hours)*600,types:[],healing:[heal,Number(most)]};
 const modifier=/1d20\+(\d+) #Counteract/.exec(raw)?.[1],rank=/counteract rank (?:is )?(\d)/.exec(raw)?.[1];
 return modifier&&rank?{rounds:0,types:[],paralysis:[Number(rank),Number(modifier),/petrified, it returns to normal/.test(raw)]}:undefined;
}
/** An oil without a pinned effect item is held to the rune document it names. */
function pinnedRune(item:SourceDoc,runes:readonly SourceDoc[]):PinnedCoating|undefined{
 const text=String(item.system.description.value),named=/Item\.([A-Z][A-Za-z ()]*?)\](?:[^@]*rune|[^@]*elementals)/.exec(text)?.[1].replace(/ Oil$/,''),rounds=/(?:for|last) (\d+) minute/.exec(text)?.[1];
 if(!named||!rounds||!runes.some(d=>d.name===named))return;
 const elemental=/to elementals, but the damage type is the same as the target's greatest weakness/.test(text);
 return {rounds:Number(rounds)*10,types:['weapon'],rune:elemental?'bane (elemental weakness)':named.toLowerCase(),...(named==='Bane'&&!elemental?{chosenType:true}:{})};
}
const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'pc',size:'Medium',x:0,y:4,zFt:0,level:5,actionsRemaining:3,currentHp:50,maxHp:50,tempHp:0,
 conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,speedFt:25,vision:'normal',initiative:1,skills:{acrobatics:7,athletics:7},...over}) as Combatant;
/** Worn armor whose total is exactly its published parts. */
const armored=(id:string,potency:number,resilient:number):Partial<Combatant>=>({id,sourceCharacterId:id+'-sheet',playerAttributes:{str:0,dex:2,con:0,int:0,wis:0,cha:0},ac:21+potency,
 armorClassBasis:{ownerId:id+'-sheet',level:5,rank:2,dexterity:2,armorSource:'equipment:armor',armorItemBonus:2,potency,dexterityCap:3},saves:{fortitude:9+resilient,reflex:9+resilient,will:9+resilient},
 wornSaveState:{resilient,sourceIds:[]},wornSaveAcquisition:{actorId:id,characterId:id+'-sheet',revision:wornRevision,resilient,sourceIds:[]}} as unknown as Partial<Combatant>);

/** `expect` differs from the pinned effect only in the harness's own tests. */
export function checkCoatingEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,effects:readonly SourceDoc[]=[],expect?:PinnedCoating):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const effect=linkedEffect(doc,effects),stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'oil',2);
 if(!stock)return {...none,gaps:['item has no live stock']};
 const runes=effects.filter(d=>String(d.system.usage?.value).startsWith('etched-onto-')),pinned=expect??(effect?pinnedCoating(doc,effect):pinnedSalve(doc)??pinnedRune(doc,runes));
 if(!pinned)return {...none,gaps:['no pinned effect item to compare with']};
 const armorToo=pinned.types.includes('armor');
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',nowSeconds:6,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 if(pinned.skating||pinned.ward||pinned.healing||pinned.paralysis)return checkSalve(entry,random,trials,pinned,stock,geometry);
 if(pinned.resistance||pinned.escape||pinned.fastHealing)return checkBodyOil(entry,doc,random,trials,pinned,stock,geometry);
 const failures:string[]=[],pick=(n:number)=>Math.floor(random.next()*n);
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const used=pick(3),held=random.next()<0.85,actions=pick(4),other=random.next()<0.5,near=random.next()<0.8,otherHand=random.next()<0.8,potency=pick(3),striking=potency?pick(2):0,resilient=pick(2),blunt=random.next()<0.2,shot=!!pinned.spectral&&random.next()<0.2;
  const baneType=pinned.chosenType&&random.next()<0.85?BANE_TYPES[pick(BANE_TYPES.length)]:undefined;
  const armor=random.next()<0.4,unarmed=!armor&&random.next()<0.15,to=other?'ally':'owner',id='fuzz-'+trial;
  const weapon={id:'blade',name:unarmed?'Fist':'Longsword',group:'sword',attackBonus:12+potency,potency,striking,damageDice:1+striking,damageDie:'d8',damageBonus:4,damageType:blunt?'bludgeoning':'slashing',traits:unarmed?['unarmed']:[],propertyRunes:[],isRanged:shot,...(shot?{rangeIncrementFt:60}:{}),reachFt:5,reload:0,weaponCategory:unarmed?'unarmed':'martial'};
  const spare={...weapon,id:'spare',name:'Mace',traits:[]};
  const gear={weapons:[weapon,spare] as unknown as Combatant['weapons']};
  const owner=person({...armored('owner',potency,resilient),...gear,x:4,actionsRemaining:actions,consumables:[{...stock,usedThisSession:used,...(baneType?{baneType}:{})}],heldItemHands:held?{carry:1}:{},heldWeaponHands:otherHand?{}:{spare:1},
   carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}]}),ally=person({...armored('ally',potency,resilient),...gear,x:near?5:7,heldWeaponHands:{blade:1}});
  const better=armor?(pinned.potency??0)>potency||(pinned.resilient??0)>resilient:(pinned.potency??0)>potency||(pinned.striking??0)>striking||!!pinned.rune||!!pinned.trait;
  const legal=used<2&&held&&otherHand&&actions>=1&&(!other||near)&&(armor?armorToo:!unarmed&&!(pinned.edged&&blunt)&&!(pinned.chosenType&&!baneType)&&!(pinned.spectral&&(other||shot)))&&better;
  const rune=baneType?'bane ('+baneType.replace(/-/g,' ')+')':pinned.rune;
  const label=entry.sourceId+' #'+trial+' used '+used+(held?'':' not held')+(otherHand?'':' no free hand')+' actions '+actions+(other?near?' to ally':' to distant ally':'')+(armor?' armor':unarmed?' fist':' weapon')+' +'+potency+'/'+striking+'/'+resilient;
  try{
   const run=dispatchCombatAction(initialCombatantSnapshot([owner,ally]),applyCoatingRequest(id,'owner',stock,{ownerId:to,...(armor?{}:{weaponId:'blade'})}),0,geometry,random);
   ran++;
   const done=run.route.route==='resolver'&&run.route.result.status==='completed';
   if(done!==legal)throw Error(legal?'legal use was refused':'illegal use was allowed');
   if(!done)continue;
   const state=run.snapshot.state,after=(who:string)=>state.find(c=>c.id===who)!;
   const marker=after(to).conditions[0];
   if(after(to).conditions.length!==1||(marker.durationRounds??(marker.expiresAtSeconds!-6)/6)!==pinned.rounds)throw Error('duration is wrong');
   if(after(other?'owner':'ally').conditions.length)throw Error('someone else gained the benefit');
   if(after('owner').actionsRemaining!==actions-1)throw Error('action cost is wrong');
   if(after('owner').consumables![0].usedThisSession!==used+1||after('owner').heldItemHands?.carry!==undefined)throw Error('exactly one copy was not spent');
   // Both views that a Strike can read must agree with the published rune.
   for(const view of [projectAffixedWeaponRunes(state),projectCombatReadState(state,tileMap)])for(const who of ['owner','ally'])for(const w of view.find(c=>c.id===who)!.weapons){
    const coated=who===to&&!armor&&w.id==='blade',plus=coated?Math.max(potency,pinned.potency??0):potency,dice=1+(coated?Math.max(striking,pinned.striking??0):striking);
    if(w.attackBonus!==12+plus||w.damageDice!==dice)throw Error(w.name+' strikes at +'+w.attackBonus+' for '+w.damageDice+' dice, published +'+(12+plus)+' for '+dice);
    if(JSON.stringify(w.propertyRunes.map(r=>r.name.toLowerCase()))!==JSON.stringify(coated&&rune?[rune]:[]))throw Error('property runes are wrong');
    if(w.traits.includes('nonlethal')!==(coated&&pinned.trait==='nonlethal'))throw Error('traits are wrong');
   }
   for(const [who,w] of [['owner','blade'],['owner','spare'],['ally','blade']])for(const traits of [[],['undead'],['incorporeal','undead']])
    if(coatingSparesTarget(after(who),w,traits)!==(!!pinned.spectral&&who===to&&w==='blade'&&!traits.includes('incorporeal')))throw Error('it harms the wrong creatures');
   for(const who of ['owner','ally']){
    const c=after(who),coated=who===to&&armor,ac=21+(coated?Math.max(potency,pinned.potency??0):potency),save=9+(coated?Math.max(resilient,pinned.resilient??0):resilient);
    if(getEffectiveAC(c,null,state,tileMap).ac!==ac)throw Error('AC is '+getEffectiveAC(c,null,state,tileMap).ac+', published '+ac);
    for(const s of ['fortitude','reflex','will'] as const)if(getEffectiveSave(c,s)!==save)throw Error(s+' is '+getEffectiveSave(c,s)+', published '+save);
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:accepted?[]:['never used'],failures};
}

/** An oil for a creature's body or armor. Its published wording says whose. */
function checkBodyOil(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials:number,pinned:PinnedCoating,stock:NonNullable<ReturnType<typeof reviewedOrdinaryDoseStock>>,geometry:Parameters<typeof dispatchCombatAction>[3]):ReactionResult{
 const text=String(doc.system.description.value),selfOnly=!/willing creature|applied to armor|to the skin of a creature/.test(text),onArmor=/applied to armor/.test(text),hours=Number(/lasts only (\d+) hours/.exec(text)?.[1]??0);
 const rounds=hours?hours*600:pinned.rounds,failures:string[]=[];
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const used=Math.floor(random.next()*3),held=random.next()<0.85,actions=Math.floor(random.next()*4),other=random.next()<0.4,near=random.next()<0.8,otherHand=random.next()<0.85,bare=random.next()<0.2,ownTurn=random.next()<0.5,id='body-'+trial,to=other?'ally':'owner';
  const clothes=(who:string)=>{const a=armored(who,0,0);return bare?{...a,armorClassBasis:undefined}:a;};
  const owner=person({...clothes('owner'),x:4,actionsRemaining:actions,consumables:[{...stock,usedThisSession:used}],heldItemHands:held?{carry:1}:{},heldWeaponHands:otherHand?{}:{club:1},
   carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}]}),ally=person({...clothes('ally'),x:near?5:7});
  const cost=pinned.actions??1,legal=used<2&&held&&otherHand&&actions>=cost&&(!other||near&&!selfOnly)&&!(onArmor&&bare);
  try{
   const run=dispatchCombatAction(initialCombatantSnapshot([owner,ally]),applyCoatingRequest(id,'owner',stock,{ownerId:to}),0,geometry,random);
   ran++;
   const done=run.route.route==='resolver'&&run.route.result.status==='completed';
   if(done!==legal)throw Error(legal?'legal use was refused':'illegal use was allowed');
   if(!done)continue;
   const state=run.snapshot.state,after=(who:string)=>state.find(c=>c.id===who)!,wearer=after(to),marker=wearer.conditions[0];
   if(wearer.conditions.length!==1||(marker.expiresAtSeconds!-6)/6!==rounds)throw Error('duration is wrong');
   if(advanceElapsedConditions([marker],marker.expiresAtSeconds!).length||!advanceElapsedConditions([marker],marker.expiresAtSeconds!-1).length)throw Error('it does not end on time');
   if(after(other?'owner':'ally').conditions.length)throw Error('someone else gained the benefit');
   if(after('owner').actionsRemaining!==actions-cost||after('owner').consumables![0].usedThisSession!==used+1||after('owner').heldItemHands?.carry!==undefined)throw Error('the wrong cost was paid');
   for(const type of ['mental','fire','slashing','piercing','bludgeoning']){
    const live=projectPacketDefenses(wearer).resistances.find(r=>r.type===type)?.value??0,published=pinned.resistance?.[0].includes(type)?pinned.resistance[1]:0;
    if(live!==published)throw Error(type+' resistance is '+live+', published '+published);
   }
   for(const [skill,action] of [['acrobatics','escape'],['acrobatics','squeeze'],['acrobatics','balance'],['athletics','escape']] as const){
    const total=(c:Combatant)=>resolveCombatSkillCheck(c,skill,[],undefined,action).total,gain=total(wearer)-total({...wearer,conditions:[]}),published=skill==='acrobatics'&&action!=='balance'?pinned.escape??0:0;
    if(gain!==published)throw Error(skill+' to '+action+' gains '+gain+', published '+published);
   }
   // Fast healing: nothing before damage, then one share on each of the rounds.
   const hurt=(c:Combatant)=>({...c,currentHp:10,maxHp:900}),heal=(s:Combatant[])=>settleConditionRecurringHealing(s,[to],'after-duration','fast-healing');
   if(heal([hurt(wearer)])[0].currentHp!==10)throw Error('it healed before any damage');
   if(pinned.fastHealing){
    let now=applyCombatDamage([hurt(wearer)],{targetId:to,rawDamage:1,damageType:'slashing'},ownTurn?to:'enemy',()=>{throw Error('no roll');}).state,turns=0;
    if(ownTurn)now=tickConditionDurations(now,[to],'end').combatants;
    for(let turn=0;turn<pinned.rounds+3;turn++){
     const before=now[0].currentHp;
     now=heal(tickConditionDurations(now,[to],'start').combatants);
     const gained=now[0].currentHp-before;
     if(gained&&gained!==pinned.fastHealing)throw Error('healed '+gained+', published '+pinned.fastHealing);
     turns+=Number(gained>0);
     now=tickConditionDurations(now,[to],'end').combatants;
    }
    if(turns!==pinned.rounds||now[0].conditions.length)throw Error('healed on '+turns+' turns, published '+pinned.rounds);
   }
   accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+(other?near?' to ally':' to distant ally':'')+(bare?' unarmored':'')+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:accepted?[]:['never used'],failures};
}

/** Salves read by movement, damage, healing and counteracting. */
function checkSalve(entry:CompiledEntry,random:RandomSource,trials:number,pinned:PinnedCoating,stock:NonNullable<ReturnType<typeof reviewedOrdinaryDoseStock>>,geometry:Parameters<typeof dispatchCombatAction>[3]):ReactionResult{
 const failures:string[]=[],pick=(n:number)=>Math.floor(random.next()*n);
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const held=random.next()<0.85,actions=pick(4),other=random.next()<0.4,near=random.next()<0.8,otherHand=random.next()<0.85,to=other?'ally':'owner',id='salve-'+trial;
  const state=pick(4),dc=15+pick(25),rank=1+pick(9),burned=pick(25),conditions:Combatant['conditions']=[];
  if(pinned.paralysis&&state!==0)conditions.push(state===1&&pinned.paralysis[2]?{name:'Petrified',sourceId:'curse',applicationId:'stone'}:{name:'Paralyzed',sourceId:'caster',applicationId:'hold',counteractTarget:{kind:'spell',rank,dc}});
  if(pinned.healing&&burned)conditions.push({name:'Recent Fire Damage',value:burned,durationRounds:5,expiresOnId:to,expiresAt:'start'});
  const patient={currentHp:10,maxHp:900,conditions};
  const owner=person({...armored('owner',0,0),x:4,actionsRemaining:actions,consumables:[stock],heldItemHands:held?{carry:1}:{},heldWeaponHands:otherHand?{}:{club:1},carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}],...(other?{}:patient)});
  const ally=person({...armored('ally',0,0),x:near?5:7,...(other?patient:{})});
  const helpless=!other&&!!pinned.paralysis&&state!==0;
  const legal=held&&otherHand&&actions>=1&&(!other||near&&!pinned.skating)&&(!pinned.paralysis||state!==0)&&!helpless;
  try{
   const run=dispatchCombatAction(initialCombatantSnapshot([owner,ally]),applyCoatingRequest(id,'owner',stock,{ownerId:to}),0,geometry,random);
   ran++;
   const done=run.route.route==='resolver'&&run.route.result.status==='completed';
   if(done!==legal)throw Error(legal?'legal use was refused':'illegal use was allowed');
   if(!done)continue;
   const after=run.snapshot.state,wearer=after.find(c=>c.id===to)!,user=after.find(c=>c.id==='owner')!,marker=wearer.conditions.find(c=>c.name==='Item Coating');
   if(user.actionsRemaining!==actions-1||user.consumables![0].usedThisSession!==1||user.heldItemHands?.carry!==undefined)throw Error('the wrong cost was paid');
   if((marker?marker.durationRounds??(marker.expiresAtSeconds!-6)/6:0)!==pinned.rounds)throw Error('duration is wrong');
   if(pinned.paralysis){
    const [published,modifier,stone]=pinned.paralysis,die=run.snapshot.receipts.at(-1)!.changes.flatMap(c=>c.type==='equipment.apply-coating'?(c.data.dice as number[]|undefined)??[]:[]);
    const petrified=conditions[0].name==='Petrified',ended=petrified?stone:counteract(published,{kind:'spell',rank,dc},evaluateCheckDegree(die[0],die[0]+modifier,dc)).counteracted;
    if(die.length!==Number(!petrified)||wearer.conditions.length!==Number(!ended))throw Error((ended?'should have ended ':'should not have ended ')+conditions[0].name);
   }
   if(pinned.healing){
    const [formula,most]=pinned.healing,[,count,sides,flat]=/^(\d+)d(\d+)(?:\+(\d+))?$/.exec(formula)!.map(n=>Number(n??0)),bonus=Math.min(most,burned)+flat,gained=wearer.currentHp-10;
    if(gained<count+bonus||gained>count*sides+bonus)throw Error('healed '+gained+', published '+formula+' + '+bonus);
   }
   if(pinned.ward){
    const [ac,prevents]=pinned.ward,armor=(c:Combatant)=>getEffectiveAC(c,null,after,geometry.tileMap).ac;
    if(armor(wearer)-armor({...wearer,conditions:[]})!==ac)throw Error('AC bonus is wrong');
    const strike=(now:Combatant[],type:string,extra:object)=>applyCombatDamage(now,{targetId:to,rawDamage:9,damageType:type,extra},'enemy',()=>10).state;
    const lost=(before:Combatant[],now:Combatant[])=>before.find(c=>c.id===to)!.currentHp-now.find(c=>c.id===to)!.currentHp;
    const sturdy=after.map(c=>c.id===to?{...c,currentHp:500}:c),burnt=strike(sturdy,'fire',{strike:true}),first=pick(2)?strike(burnt,'slashing',{strike:true}):strike(burnt,'force',{spell:true,spellSourceId:'spells:gKKqvLohtrSJj3BM'}),second=strike(first,'slashing',{strike:true});
    if(lost(sturdy,burnt)!==9||lost(burnt,first)!==9-prevents||lost(first,second)!==9)throw Error('prevented the wrong damage: '+[lost(sturdy,burnt),lost(burnt,first),lost(first,second)].join());
   }
   if(pinned.skating){
    const lane=(edit:(x:number)=>Partial<GridTile>)=>new Map(Array.from({length:20},(_,x)=>[x+',0',{x,y:0,terrain:'open',elevationFt:0,...edit(x)} as GridTile])),field={gridWidth:20,gridHeight:1,terrainTiles:[]} as unknown as CombatEncounterData;
    const far=(tiles:Map<string,GridTile>)=>Math.max(0,...[...computeReachableCells({...wearer,x:0,y:0},field,tiles,[{...wearer,x:0,y:0}]).keys()].map(k=>Number(k.split(',')[0])))*5;
    const reach=[far(lane(()=>({}))),far(lane(x=>x===2?{terrain:'difficult'}:{})),far(lane(x=>({elevationFt:x===0?2.5:0})))],published=[25+pinned.skating,20,25+2*pinned.skating];
    if(reach.join()!==published.join())throw Error('strides '+reach.join()+' ft on flat, difficult and downhill ground, published '+published.join());
   }
   accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+(other?near?' to ally':' to distant ally':'')+' state '+state+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:accepted?[]:['never used'],failures};
}
