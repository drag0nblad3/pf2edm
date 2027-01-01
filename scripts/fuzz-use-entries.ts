// Headless execution of what worn items and shields do when activated (slice
// 4.1). A real character buys, wears and invests the item, then uses it through
// the native transaction. Costs, limits and numbers are read here from the raw
// text, apart from the compiler, and never from engine output.
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,computeInventorySummary,setAeonStoneSocket,setInventoryItemCarryState,setInventoryItemInvested} from '../src/lib/inventoryState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {MISSILE_DEFLECTION_ACTION,missileDeflectionReady,raisedSkillActivation,wornUseOptions,wornUseRequest} from '../src/lib/rules/integration/wornUses';
import {timedConsumableSkillModifiers,timedConsumableSpeedModifiers} from '../src/lib/rules/integration/timedConsumableEffects';
import {authoredUtilitySpellOptions} from '../src/lib/rules/exploration/utilitySpellAccess';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {effectiveSpellRank} from '../src/lib/rules/integration/spellChecks';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {dmInterpretedEntry} from '../src/lib/compendium/contentDni';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import type {CharacterSheet,CombatEncounterData,Combatant} from '../src/types/pf2e';
import {acquiredPublishedBaseWeapon} from '../src/data/characterBuilder/publishedBaseWeapons';
import {printedMagicWeapon} from '../src/lib/specificMagicWeapon';
import type {SourceDoc} from './compile-entries';
import {liveTable} from './fuzz-dose-grants';
import {probeCasterSpells} from '../src/lib/rules/integration/spellGreenlight';
import {primitiveCastChoices} from '../src/lib/compendium/primitiveSpellDisplay';
import {itemSpellAttack,itemSpellDC} from '../src/lib/rules/integration/itemSpellStatistics';
import {routePlayerSaveAbility,wornActivities} from '../src/lib/rules/integration/playerSaveAbilities';
import {getLevelDC} from '../src/lib/pf2eRules';
import type {ReactionResult} from './fuzz-reaction-entries';
import {measured,same} from './fuzz-spell-entries';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {reconcileCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';

/** Spells whose whole result is read off one creature below. */
const plainTargets=['Fear','Moonlight Ray','Figment','Heroism','Stabilize','Guidance','Light','Shield'];
export interface PublishedUse {name:string;cost:string;traits:string[];every:'day'|number|undefined;text:string;
 /** One of several numbers of actions the text prices together. */
 count?:{dice:number;die:number;pushFt:number;rangeFt:number;coneFt?:number}}
const plain=(html:string)=>html.replace(/<table[\s\S]*?<\/table>/g,' ').replace(/@UUID\[Compendium\.[^\]]*\.Item\.([^\]]*)\](?:\{([^}]*)\})?/g,(_,name:string,label?:string)=>'«'+name+'»'+(/ \d$/.exec(label??'')?.[0]??'')).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
/** Every Activate block, and the one spell an item lets its wearer cast. */
export function publishedUses(doc:SourceDoc):PublishedUse[]{
 const [before,...blocks]=String(doc.system.description.value).split(/<strong>\s*Activate/),out:PublishedUse[]=[];
 for(const block of blocks){
  const text=plain('<strong>Activate'+block),glyph=/action-glyph">\s*(\w)\s*</.exec(block)?.[1]?.toUpperCase();
  if(!glyph)continue;
  const often=/Frequency (.*?)(?= Trigger| Requirements| Effect)/.exec(text)?.[1];
  // "[one-action] or more": every number of actions, from the sentence that prices one.
  const each=/^Activate A or more \(Interact\).*?you can see within (\d+) feet.*?deals (\d+)d(\d+) \w+ damage per action spent and pushes the target (\d+) feet per action spent/.exec(text),cone=/using 3 actions, .*?@Template\[cone\|distance:(\d+)\]/.exec(text)?.[1];
  if(each){
   const [,range,dice,die,push]=each.map(Number),use=(n:number,coneFt?:number):PublishedUse=>({name:n+' action'+(n>1?'s':'')+(coneFt?', cone':''),cost:String(n),traits:['manipulate'],every:often==='once per minute'?60:undefined,text:text.slice(text.indexOf('Effect')+7),count:{dice:n*dice,die,pushFt:n*push,rangeFt:range,...(coneFt?{coneFt}:{})}});
   out.push(use(1),use(2),use(3),...(cone?[use(3,Number(cone))]:[]));
   continue;
  }
  out.push({name:/^[—–-]([^<]*)</.exec(block)?.[1].trim()??'Activate',cost:glyph==='A'?'1':glyph,traits:[...new Set(/\(([^)]*)\)/.exec(text.slice(0,text.search(/Frequency|Effect/)))?.[1].replace('concentration','concentrate').split(', ')??[['envision','concentrate'],['Interact','manipulate'],['command','auditory concentrate'],['concentrate','concentrate'],['manipulate','manipulate']].flatMap(([word,trait])=>new RegExp('^Activate \\w [a-zA-Z, ]*\\b'+word+'\\b(?=.* (?:Frequency|Effect) )','i').test(text.slice(0,text.search(/(?<=Frequency|Effect) /)+1))?trait.split(' '):[]))],
   every:often==='once per day'?'day':often==='once every 10 minutes'?600:often==='once per hour'?3600:often==='once per minute'?60:undefined,text:text.slice(text.indexOf('Effect')+7)});
 }
 const innate=/cast (?:the )?«([^»]+)»(?: cantrip)? as an? (?:innate \w+|\w+ innate) (?:cantrip|spell)/.exec(plain(before));
 return innate?[...out,{name:innate[1],cost:'cast',traits:[],every:undefined,text:plain(before)}]:out;
}
const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[{x:2,y:4},{x:3,y:4}],terrainTiles:[]} as unknown as CombatEncounterData;
const start=5000,number=(text:string,p:RegExp)=>Number(p.exec(text)?.[1]??0),dice={next:():number=>{throw Error('an unexpected roll');}};
const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'pc',size:'Medium',x:3,y:4,zFt:0,level:4,actionsRemaining:3,currentHp:200,maxHp:200,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,feats:[],traits:[],
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:0,reflex:0,will:0},...over}) as Combatant;
/** `expect` differs from the source only in the harness's own tests. */
export function checkUseEntry(entry:CompiledEntry|undefined,doc:SourceDoc,random:RandomSource,expect=publishedUses(doc)):ReactionResult{
 const failures:string[]=[],gaps:string[]=[],source=lookupEquipment(doc.id);
 let ran=0,accepted=0;
 // Everything it does may need a statistic that its text never gives.
 if(entry&&source&&!entry.actions.length)return {trials:0,accepted:0,disrupted:0,gaps:['no live action plays these mechanics'],failures};
 if(!entry||!source)return {trials:0,accepted:0,disrupted:0,gaps:['item has no live stock'],failures};
 if(doc.type==='weapon'&&!printedMagicWeapon(source)&&!acquiredPublishedBaseWeapon(source))return {trials:0,accepted:0,disrupted:0,gaps:['weapon has no Strike profile a character can own'],failures};
 const pick=<T>(all:readonly T[])=>all[Math.floor(random.next()*all.length)],must=(ok:unknown,why:string)=>{if(!ok)throw Error(why);};
 // A stone that casts only while it resonates sits in an invested wayfinder.
 const resonant=/resonant power allows you to cast/.test(plain(doc.system.description.value));
 const needsInvesting=resonant||(doc.system.traits?.value??[]).includes('invested');
 const wearer=(level:number,invested=true)=>{
  const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',level),name:'Wearer'}),held=/^held-in-(one|two)-hand/.exec(source.usage??''),slot=doc.type==='armor'?'worn armor':source.usage!=='worn'&&source.usage;
  // Whatever fills the same place on the body comes off first.
  const bare=computeInventorySummary(base).items.filter(i=>held?i.carryState==='held':i.carryState==='worn'&&slot&&i.wornSlot===slot).reduce((s,i)=>{const r=setInventoryItemCarryState(s,i.id,'dropped');return r.ok?r.sheet:s;},base);
  const bought=addInventoryItem(bare,{name:source.n,equipmentSourceId:source.id,carryState:held?'held':'worn'});
  must(bought.ok,'it cannot be bought'+('reason' in bought?': '+bought.reason:''));
  let sheet:CharacterSheet=(bought as {sheet:CharacterSheet}).sheet;
  const item=computeInventorySummary(sheet).items.find(i=>i.equipmentSourceId===source.id)!;
  let host=item.id;
  const apply=(r:{ok:boolean;sheet?:CharacterSheet;reason?:string})=>{must(r.ok,'it cannot be worn: '+r.reason);sheet=r.sheet!;};
  if(resonant){
   apply(addInventoryItem(sheet,{name:'Wayfinder',equipmentSourceId:'equipment:gbwr57aT9ou8yKWT',carryState:'worn'}));
   host=computeInventorySummary(sheet).items.find(i=>i.equipmentSourceId==='equipment:gbwr57aT9ou8yKWT')!.id;
   apply(setAeonStoneSocket(sheet,item.id,host));
  }
  if(invested&&needsInvesting)apply(setInventoryItemInvested(sheet,host,true));
  return {sheet,item,actor:{...initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!,x:2,y:4,actionsRemaining:3,conditions:[],currentHp:200,maxHp:200,heroPoints:0} as Combatant};
 };
 const at=(nowSeconds:number,turnOwnerId:string)=>({encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId,defensiveWindows:true,outcomeWindows:true,nowSeconds}) as unknown as StrikeGeometry;
 const rested=(c:Combatant,sheet:CharacterSheet)=>({...c,actionsRemaining:3,weapons:c.weapons.map(w=>({...w,loaded:undefined})),daily:refreshDailyResources(sheet,c.daily)});

 /** A bonus that ends after so many rounds, or so long on the shared clock. */
 const lasts=(c:Combatant,seconds:number,label:string)=>{const kept=c.compiledEffects?.groups.map(g=>g.duration)??[];must(kept.length&&kept.every(d=>d.kind==='turns'&&d.remaining===seconds/6&&d.elapsedExpiresAtSeconds===start+seconds),label+'it lasts '+JSON.stringify(kept)+', published '+seconds+' s');};
 /** Healing, bonuses for the wearer and bonuses for a touched creature. */
 function native(use:PublishedUse,id:string){
  const formula=/@Damage\[\((\d+)d(\d+)\+(\d+)\)\[vitality,healing\]/.exec(use.text),selfOnly=!formula&&!/a creature you touch/.test(use.text),cost=Number(use.cost);
  for(const who of ['self','ally','enemy','distant','unaffected'] as const){
   const {actor,sheet}=wearer(Number(source!.l)),share=pick([0,.5,.999]);
   const other=person({id:'other',side:who==='enemy'?'enemy':'pc',x:who==='distant'?6:3,...(formula?{currentHp:1}:{}),...(who==='unaffected'?{immunities:['healing','mental']}:{})}),me={...actor,...(formula?{currentHp:1}:{})},to=who==='self'?me.id:'other';
   const legal=who==='self'||!selfOnly&&who==='ally',run=(state:Combatant[],now:number,key:string)=>{const s=initialCombatantSnapshot(state);return dispatchCombatAction(s,wornUseRequest(key,me.id,to,id),s.revision,{strike:at(now,me.id),encounter,tileMap:new Map()} as never,{next:()=>share});};
   const used=run([me,other],start,'use-'+who),done=used.route.route==='resolver'&&used.route.result.status==='completed',label=use.name+' on '+who+': ';
   ran++;
   must(done===legal,label+(legal?'a legal use was refused: '+JSON.stringify('result' in used.route&&'issues' in used.route.result?used.route.result.issues:used.route.route):'an illegal use was allowed'));
   if(!done){must(used.snapshot.state[0].actionsRemaining===3,label+'a refused use was paid');continue;}
   const state=used.snapshot.state,mine=state.find(c=>c.id===me.id)!,after=state.find(c=>c.id===to)!;
   must(mine.actionsRemaining===3-cost,label+'it cost '+(3-mine.actionsRemaining)+' actions, published '+cost);
   const ready=(c:Combatant,now:number)=>wornUseOptions(c,now).find(o=>o.id===id)?.ready===true;
   must(ready(mine,start+86400)===(use.every===undefined),label+'its frequency is wrong');
   must(ready(rested(mine,sheet),start+86400),label+'daily preparations did not renew it');
   if(formula){const rolled=Number(formula[1])*(1+Math.floor(share*Number(formula[2])))+Number(formula[3]);must(after.currentHp===1+rolled,label+'it healed '+(after.currentHp-1)+', published '+rolled);}
   else if(selfOnly)timed(use,mine,actor);
   else{
    const bonus=number(use.text,/\+(\d) status bonus to attack rolls, Perception checks, saving throws, and skill checks for 1 minute/),fear=/doubled for saving throws made against fear/.test(use.text)?2*bonus:bonus;
    must(bonus,label+'the text states no bonus');
    for(const [selector,traits,want] of [...['attack','perception','fortitude','reflex','will','athletics','stealth'].map(s=>[s,[],bonus] as const),...['fortitude','reflex','will'].map(s=>[s,['fear'],fear] as const),['athletics',['fear'],bonus],['ac',[],0]] as const){
     const got=liveCompiledModifiers(after,selector,traits,{nowSeconds:start} as never).filter(m=>m.applicable!==false);
     must(got.every(m=>m.type==='status')&&Math.max(0,...got.map(m=>m.value))===want,label+selector+(traits.length?' against fear':'')+': expected '+want+', got '+JSON.stringify(got));
    }
    lasts(after,60,label);
   }
   accepted++;
  }
  ran++;
  must(!needsInvesting||!wornUseOptions(wearer(Number(source!.l),false).actor,start).length,use.name+': it works without being invested');
 }
 function timed(use:PublishedUse,after:Combatant,before:Combatant){
  const lasts=/for (?:the next )?(\d+) (minute|hour)s?\b/i.exec(use.text)!,seconds=Number(lasts[1])*(lasts[2]==='hour'?3600:60),land=/\+(\d+)-foot (status|item) bonus to (?:your )?Speed/.exec(use.text),stealth=number(use.text,/\+(\d) item bonus to Stealth/),fly=number(use.text,/fly Speed of (\d+) feet/);
  const water=/breathe underwater/.test(use.text),swim=/swim Speed equal to your land Speed/.test(use.text),both=(name:string,feet:(land:number)=>number)=>Object.fromEntries([25,40].map(l=>[name+' Speed at land Speed '+l,feet(l)]));
  const want={seconds,...(land?{'land Speed':Number(land[1])}:{}),...(/darkvision/.test(use.text)?{darkvision:1}:{}),...(fly?both('fly',()=>fly):{}),...(swim?both('swim',l=>l):{}),...(water?{'breathes water':1}:{}),...(/become «Concealed».*can't use this concealment to Hide or «?Sneak/.test(use.text)?{'concealed, but not to hide':1}:{}),...(/aren't «Off-Guard» to melee attacks from creatures flanking you/.test(use.text)?{'not Off-Guard when flanked':1}:{})};
  const show=(t:object)=>JSON.stringify(Object.entries(t).sort(([a],[b])=>a<b?-1:1)),got=liveTable(after.conditions,doc.id,start);
  must(show(got)===show(want),use.name+' gives '+show(got)+', published '+show(want));
  const conditions=(at:number)=>advanceElapsedConditions(after.conditions,start+at),live=(at:number)=>({...before,conditions:conditions(at)});
  must(timedConsumableSpeedModifiers(conditions(0)).every(m=>m.type===land?.[2]),use.name+' gives another type of Speed bonus');
  for(const [at,on] of [[0,true],[seconds-1,true],[seconds,false]] as const){
   const bonus=Math.max(0,...timedConsumableSkillModifiers(conditions(at),'stealth').filter(m=>m.type==='item').map(m=>m.value));
   must(bonus===(on?stealth:0),use.name+' gives Stealth +'+bonus+' after '+at+' s');
   const feet=(c:Combatant)=>movementAllowanceFt(c,[c],'stride');
   must(feet(live(at))-feet(before)===(on&&land?Number(land[1]):0),use.name+' moves the wearer '+(feet(live(at))-feet(before))+' feet farther after '+at+' s');
  }
 }
 /** Healing for the user alone, with conditions it eases. */
 function restore(use:PublishedUse,id:string){
  const [,count,die,plus]=/regain @Damage\[\((\d+)d(\d+)\+(\d+)\)\[healing\]/.exec(use.text)!.map(Number),share=pick([0,.5,.999]),{actor,sheet}=wearer(Number(source!.l));
  const eased=/If you have the (.*?) condition, the value of each of these conditions is reduced by 1/.exec(use.text)?.[1].split(/, or |, /).map(n=>n[0].toUpperCase()+n.slice(1))??[],value=pick([1,2]);
  const me={...actor,currentHp:1,conditions:[...eased.map(name=>({name,value})),{name:'Frightened',value:2}]} as Combatant,ally=person({id:'other',currentHp:1});
  const run=(to:string,key:string)=>{const s=initialCombatantSnapshot([me,ally]);return dispatchCombatAction(s,wornUseRequest(key,me.id,to,id),s.revision,{strike:at(start,me.id),encounter,tileMap:new Map()} as never,{next:()=>share});};
  const other=run('other','other'),used=run(me.id,'self');
  ran+=2;
  must(!(other.route.route==='resolver'&&other.route.result.status==='completed'),use.name+': it can heal someone else');
  must(used.route.route==='resolver'&&used.route.result.status==='completed',use.name+': a legal use was refused');
  const after=used.snapshot.state.find(c=>c.id===me.id)!,healed=count*(1+Math.floor(share*die))+plus;
  must(after.currentHp===1+healed&&after.actionsRemaining===3-Number(use.cost),use.name+': it healed '+(after.currentHp-1)+', published '+healed);
  for(const name of eased)must((after.conditions.find(c=>c.name===name)?.value??0)===value-1,use.name+': '+name+' was not reduced by 1');
  must(after.conditions.find(c=>c.name==='Frightened')?.value===2,use.name+': it eased another condition');
  const ready=(c:Combatant)=>wornUseOptions(c,start+86400).find(o=>o.id===id)?.ready===true;
  must(ready(after)===(use.every===undefined)&&ready(rested(after,sheet)),use.name+': its frequency is wrong');
  accepted++;
 }
 /** A bonus to the AC of one ally, which moves when it is used again. */
 function guard(use:PublishedUse,id:string){
  const feet=number(use.text,/ally within (\d+) feet/),bonus=number(use.text,/\+(\d) circumstance bonus to AC until the start of your next turn/),{actor}=wearer(Number(source!.l));
  must(feet&&bonus&&/any creature you previously granted this bonus to loses it/.test(use.text),use.name+': the text states no bonus');
  const all=[actor,person({id:'one',x:2+feet/5}),person({id:'two',x:3}),person({id:'far',x:3+feet/5}),person({id:'foe',side:'enemy',x:3,y:5})],ac=(c:Combatant)=>liveCompiledModifiers(c,'ac',[],{nowSeconds:start} as never).filter(m=>m.applicable!==false).reduce((n,m)=>{must(m.type==='circumstance',use.name+': wrong type');return n+m.value;},0);
  const run=(state:readonly Combatant[],to:string,key:string)=>{const s=initialCombatantSnapshot([...state]);ran++;const r=dispatchCombatAction(s,wornUseRequest(key,actor.id,to,id),s.revision,{strike:at(start,actor.id),encounter,tileMap:new Map()} as never,dice);return r.route.route==='resolver'&&r.route.result.status==='completed'?r.snapshot.state:undefined;};
  for(const to of ['far','foe',actor.id])must(!run(all,to,'no-'+to),use.name+': it reaches '+to);
  const first=run(all,'one','first');
  must(first,use.name+': a legal use was refused: '+JSON.stringify(dispatchCombatAction(initialCombatantSnapshot([...all]),wornUseRequest('why',actor.id,'one',id),initialCombatantSnapshot([...all]).revision,{strike:at(start,actor.id),encounter,tileMap:new Map()} as never,dice).route,(k,v)=>k==='snapshot'?undefined:v));
  must(ac(first!.find(c=>c.id==='one')!)===bonus&&first!.every(c=>c.id==='one'||!ac(c)),use.name+': the allies have '+JSON.stringify(first!.map(c=>[c.id,ac(c)]))+', published +'+bonus);
  const next=run(first!,'two','second');
  must(next&&ac(next.find(c=>c.id==='two')!)===bonus&&!ac(next.find(c=>c.id==='one')!),use.name+': the first ally kept it');
  must(!ac(tickLiveCompiledEffects(next!.find(c=>c.id==='two')!,[actor.id],'start')),use.name+': it outlasts the next turn');
  accepted++;
 }
 /** A timed benefit for the user or the allies around them, by the text alone. */
 function benefit(use:PublishedUse,id:string){
  const text=use.text.replace(/’/g,"'"),say=use.name+': ',{actor,sheet}=wearer(Number(source!.l));
  const want:Record<string,number>={},give=(cell:string,value:number)=>{want[cell]=Math.max(want[cell]??0,value);},contexts=['','mental','fear','emotion','poison'];
  for(const [,value,list] of text.matchAll(/\+(\d+) (?:status|circumstance) bonus to (.*?)(?= and resistance| until | for \d|\.)/g))for(const part of list.split(/, and |, | and /)){
   const [what,against]=part.split(' against '),name=what.toLowerCase().replace(/ (?:checks|rolls|saves)$/,'');
   for(const s of /^(?:saving throws|saves)$/.test(what)?['fortitude','reflex','will']:[name])for(const c of contexts)if(!against||against.startsWith(c)&&c)give(s+' '+c,Number(value));
  }
  const resisted=/resistance (\d+) to ([a-z, ]+?) damage/.exec(text),slower=number(text,/Speeds are reduced by (\d+) feet/),flies=number(text,/fly Speed of (\d+) feet/)||Number(/fly Speed equal to either your land Speed or (\d+) feet, whichever is greater/.exec(text)?.[1]??0),orLand=/land Speed or \d+ feet, whichever/.test(text),pool=number(text,/(\d+) temporary Hit Points/);
  // Persistent damage has no resistance owner; the entry lists it as not played.
  const unplayed=resisted?.[2]==='persistent';
  must(!unplayed||entry!.unresolvedClauses.some(c=>/^Not played: resistance \d+ to persistent damage$/.test(c)),say+'a benefit left out is not listed');
  if(resisted&&!unplayed)for(const type of resisted[2].split(/, and |, | and /))for(const m of ['','silver','adamantine'])give('damage '+type+' '+m,Number(resisted[1]));
  const area=/(?:allies|allied creatures) (?:with)?in (?:a @Template\[type:emanation\|distance:(\d+)\]|(\d+) feet)/.exec(text),radius=Number(area?.[1]??area?.[2]??0),userToo=!area||/\byou and /i.test(text);
  const sense=/who can see/.test(text)||use.traits.includes('visual')?'Blinded':use.traits.includes('auditory')?'Deafened':undefined;
  must(Object.keys(want).length+flies+pool,say+'the text states nothing this can measure');
  const wide={...encounter,gridWidth:40},ally=(key:string,feet:number,over:Partial<Combatant>={})=>person({id:key,x:2+feet/5,y:4,...over}),near=radius||5;
  const others=[ally('near',5),ally('edge',near),ally('beyond',near+5),ally('foe',5,{side:'enemy',y:5}),ally('down',5,{y:3,defeated:true}),...(sense?[ally('senseless',5,{y:6,conditions:[{name:sense}]})]:[])];
  const me={...actor,tempHp:0},cost=Number(use.cost),g={...at(start,me.id),encounter:wide},run=(state:Combatant[],to:string,key:string)=>{const s=initialCombatantSnapshot(state);return dispatchCombatAction(s,wornUseRequest(key,me.id,to,id),s.revision,{strike:g,encounter:wide,tileMap:new Map()} as never,dice);};
  const refused=(state:Combatant[],to:string,why:string)=>{const r=run(state,to,why);ran++;must(!(r.route.route==='resolver'&&r.route.result.status==='completed'),say+why);};
  refused([me,...others],'near','it can be aimed at someone else');
  refused([{...me,actionsRemaining:cost-1},...others],me.id,'it works with too few actions');
  if(/^held-in-/.test(source!.usage??''))refused([{...me,heldItemHands:{}},...others],me.id,'it works while it is not in hand');
  if(needsInvesting){ran++;must(!wornUseOptions(wearer(Number(source!.l),false).actor,start).length,say+'it works without being invested');}
  const used=run([me,...others],me.id,'benefit');
  ran++;
  must(used.route.route==='resolver'&&used.route.result.status==='completed',say+'a legal use was refused: '+JSON.stringify('result' in used.route&&'issues' in used.route.result?used.route.result.issues:used.route.route));
  const state=used.snapshot.state,find=(key:string)=>state.find(c=>c.id===key)!,mine=find(me.id),clock={nowSeconds:start} as never;
  must(mine.actionsRemaining===3-cost,say+'it cost '+(3-mine.actionsRemaining)+' actions, published '+cost);
  const ready=(c:Combatant,now:number)=>wornUseOptions(c,now).find(o=>o.id===id)?.ready===true;
  must(use.every===undefined?ready(mine,start):use.every==='day'?!ready(mine,start+86400):!ready(mine,start+use.every-1)&&ready(mine,start+use.every),say+'its frequency is wrong');
  must(ready(rested(mine,sheet),start),say+'daily preparations did not renew it');
  const table=(c:Combatant)=>flies?{...want,'fly speed':orLand?Math.max(flies,c.speedFt):flies}:want;
  for(const before of [me,...others]){
   const gets=before.id===me.id?userToo:!!area&&['near','edge'].includes(before.id),wrong=same(measured(find(before.id),before,clock),gets?table(before):{});
   must(!wrong.length,say+(before.id===me.id?'the user':before.id)+': '+wrong.join('; '));
   must(find(before.id).tempHp===(gets?pool:0),say+before.id+' has '+find(before.id).tempHp+' temporary Hit Points, published '+(gets?pool:0));
   if(slower&&gets)must(movementAllowanceFt(find(before.id),[find(before.id)],'stride')===Math.max(5,movementAllowanceFt(before,[before],'stride')-slower),say+'the Speed penalty is missing');
  }
  const one=find(userToo?me.id:'near'),before=[me,...others].find(c=>c.id===one.id)!,gone=(c:Combatant,now:number)=>!same(measured(c,before,{nowSeconds:now} as never),{}).length&&c.tempHp===0;
  const time=/(?:for|after) (?:the next )?(\d+) (round|minute|hour)/i.exec(text),seconds=time?Number(time[1])*{round:6,minute:60,hour:3600}[time[2] as 'round']:/until the start of your next turn/i.test(text)?6:0;
  if(!seconds){
   must(/until the end of your next turn/i.test(text),say+'the text states no length');
   const later=tickLiveCompiledEffects(one,[me.id],'end');
   must(!gone(later,start+6)&&gone(tickLiveCompiledEffects(later,[me.id],'end'),start+12),say+'it does not last until the end of the next turn');
  }else if(one.compiledEffects){
   let aged=one;
   for(let i=1;i<seconds/6;i++)aged=tickLiveCompiledEffects(aged,[me.id],'start');
   must(!gone(aged,start),say+'it ended before '+seconds+' seconds');
   must(gone(tickLiveCompiledEffects(aged,[me.id],'start'),start),say+'it outlasted '+seconds+' seconds');
  }else for(const [now,on] of [[seconds-1,true],[seconds,false]] as const){
   const aged=reconcileCombatTemporaryHp({...one,conditions:advanceElapsedConditions(one.conditions,start+now)} as Combatant);
   must(gone(aged,start+now)!==on,say+'after '+now+' s it is '+(on?'over':'still there')+', published '+seconds+' s');
  }
  accepted++;
 }
 /** A power that calls for a save: who it reaches, what each degree does, and its limit, by the text alone. */
 function saving(use:PublishedUse,id:string){
  const text=use.text.replace(/’/g,"'"),full=plain(String(doc.system.description.value)),say=use.name+': ',[,save,dc]=/@Check\[(fortitude|reflex|will)\|dc:(\d+)/.exec(text)??[],basic=!!use.count||/@Check\[[^\]]*\|basic/.test(text),counted=use.count;
  const area=counted?counted.coneFt?['','cone',String(counted.coneFt)]:null:/@Template\[(?:type:)?(cone|burst|emanation|line)\|distance:(\d+)\]/.exec(text),feet=area?Number(area[2]):counted?.rangeFt??5,cost=Number(use.cost),{actor:dressed,sheet}=wearer(Number(source!.l)),actor=/Requirements You have a free hand/.test(plain(String(doc.system.description.value)))?{...dressed,heldWeaponHands:{},heldItemHands:{},shieldHeld:false}:dressed;
  const spoken=(part:string)=>[...part.matchAll(/@Damage\[(.*?\])(?:\||\])/g)].slice(0,/\] damage and @Damage/.test(part)?2:1).flatMap(d=>[...d[1].matchAll(/(\d+)d(\d+)\[(\w+)\]/g)]).map(m=>[Number(m[1]),Number(m[2])]);
  const dealt=counted?[[counted.dice,counted.die]]:spoken(text),kind=/ damage, or (@Damage\[.*?\]\]) damage if they're an? (\w+)/.exec(text);
  must(save&&dc&&(dealt.length>0)===basic,say+'the text states no save this can measure');
  /** Conditions of each degree, from its own paragraph or from "On a failure". */
  const names=(part:string)=>[...part.matchAll(/«?(Blinded|Dazzled|Deafened|Sickened|Prone|Frightened|Fleeing)»?( [1-4]\b)?»?(?: (for 1 round|for 1 minute|until the end of their next turn))?/gi)].map(m=>m[1][0].toUpperCase()+m[1].slice(1).toLowerCase()+(m[2]??'')+' '+(!m[3]?'lasting':m[3]==='for 1 minute'?10:1));
  const parts=/ Critical Success (.*) Success (.*) Failure (.*) Critical Failure (.*?)(?: Craft Requirements|$)/.exec(text),also=/On a (critical )?failure, the (?:creature|target) is also (.*?)\./.exec(text)??/(?:Creatures|those) (?:that|who) (critical)ly fail(?: this save)? are (?:also|knocked) (.*?)\./.exec(text);
  const inflicts=(degree:number)=>parts?names(parts[4-degree]??''):also&&(degree===0||degree===1&&!also[1])?names(also[2]):[];
  // Straight ahead at the edge, one square past it, a friend beside the user, and one who is not living.
  const wide={...encounter,gridWidth:40},stated=/within (?:a range of )?(\d+) feet/.exec(text)?.[1]??(/within the gun's first range increment/.test(text)?doc.system.range:0),range=area?.[1]==='burst'?Number(stated)-feet:0,aim={x:2+(range||feet)/5,y:4},edge=range?aim.x+feet/5-1:aim.x; // a burst starts at a corner of the square
  const foe=(key:string,x:number,over:Partial<Combatant>={})=>person({id:key,side:'enemy',x,...over});
  // Saves that reach every degree, and nobody in the way of a push.
  const bonus=counted?Number(dc)-14:0,saves={fortitude:bonus,reflex:bonus,will:bonus};
  const others=[foe('edge',edge,{saves}),foe('past',edge+1,counted?{y:6}:{}),...(area&&!range?[person({id:'friend',x:3,y:4,saves})]:[]),...(area?.[1]==='emanation'?[foe('undead',3,{y:5,traits:['undead']})]:[]),...(kind?[foe('kin',4,{traits:[kind[2]],saves})]:[])];
  const reached=(key:string)=>key==='edge'||key==='friend'||key==='kin'||key==='undead'&&!/each living creature/.test(text);
  const tiles=new Map(Array.from({length:480},(_,i)=>[i%40+','+Math.floor(i/40),{x:i%40,y:Math.floor(i/40),type:'floor'}])),g={...at(start,actor.id),encounter:wide,tileMap:tiles,defensiveWindows:false,outcomeWindows:false} as unknown as StrikeGeometry;
  const run=(me:Combatant,natural:number,targetId='edge')=>{const routed=routePlayerSaveAbility(initialCombatantSnapshot([me,...others]),'power-'+natural,actor.id,{kind:'worn-activity',useId:id,...(!area?{targetId}:area[1]==='emanation'?{}:{aim})},g,{next:()=>(natural-.5)/20});ran++;
   return routed.kind==='native'&&routed.result.status==='completed'?routed.result.snapshot.state:undefined;};
  const ready=(c:Combatant,now:number)=>wornActivities(c,now).some(w=>w.activity.spendUse!.useId===id&&w.ready);
  must(!run({...actor,actionsRemaining:cost-1},10),say+'it works with too few actions');
  if(!area)must(!run(actor,10,'past'),say+'it reaches too far');
  if(/^held-in-/.test(source!.usage??''))must(!ready({...actor,heldItemHands:{},heldWeaponHands:{}},start),say+'it works while it is not in hand');
  if(/Requirements You have a free hand/.test(full))must(!ready({...actor,heldItemHands:{},heldWeaponHands:Object.fromEntries(actor.weapons.slice(0,1).map(w=>[w.id,2]))},start),say+'it works with both hands full');
  const armed=actor.weapons.find(w=>w.equipmentSourceId===doc.id);
  if(/Requirements The [\w ]+ is loaded/.test(full))must(!ready({...actor,weapons:actor.weapons.map(w=>w===armed?{...w,loaded:false}:w)},start)&&run(actor,10)?.find(c=>c.id===actor.id)?.weapons.find(w=>w.id===armed?.id)?.loaded===false,say+'it ignores the load');
  if(needsInvesting)must(!ready(wearer(Number(source!.l),false).actor,start),say+'it works without being invested');
  for(const natural of [1,5,10,15,19,20]){
   const state=run(actor,natural),total=natural+bonus,against=Number(dc),shift=natural===20?1:natural===1?-1:0,degree=Math.max(0,Math.min(3,(total>=against+10?3:total>=against?2:total>against-10?1:0)+shift));
  must(state,say+'a legal use was refused');
   const me=state!.find(c=>c.id===actor.id)!,sum=(of:number[][])=>of.reduce((n,[count,die])=>n+count*(1+Math.floor((natural-.5)/20*die)),0),rolled=sum(dealt),kin=kind?Math.floor(sum(spoken(kind[1]))*[2,1,.5,0][degree]):0,want=basic?Math.floor(rolled*[2,1,.5,0][degree]):0;
   must(me.actionsRemaining===3-cost&&me.currentHp===200,say+'it cost '+(3-me.actionsRemaining)+' actions, published '+cost);
   must(use.every===undefined?ready(me,start):use.every==='day'?!ready(me,start+86400):!ready(me,start+use.every-1)&&ready(me,start+use.every),say+'its frequency is wrong');
   if(counted)must(!wornActivities(me,start).some(w=>w.ready),say+'its other forms can be used in the same minute');
   must(ready(rested(me,sheet),start),say+'daily preparations did not renew it');
   for(const other of others){
    const after=state!.find(c=>c.id===other.id)!,hit=reached(other.id),lost=200-after.currentHp,got=after.conditions.map(c=>c.name+(['Frightened','Sickened'].includes(c.name)?' '+c.value:'')+' '+(c.durationRounds??'lasting')).sort().join(),expected=hit?inflicts(degree).sort().join():'';
    must(lost===(hit?other.id==='kin'?kin:want:0),say+other.id+' took '+lost+' on a '+natural+', published '+(hit?want:0));
    if(counted&&other.id==='edge')must(after.x-other.x===Math.floor(counted.pushFt*[2,1,.5,0][degree]/5)&&after.y===other.y,say+'pushed '+5*(after.x-other.x)+' feet on a '+natural);
    must(got===expected,say+other.id+' has ['+got+'] on a '+natural+', published ['+expected+']');
   }
   accepted++;
  }
 }
 /** A spell the item casts, or a cantrip it lets its wearer cast. */
 function spell(use:PublishedUse){
  const name=/«([^»]+)»/.exec(use.cost==='cast'?'«'+use.name+'»':use.text)![1],facts=lookupCompendiumSpell(name)!,innate=use.cost==='cast',level=innate?pick([3,7,12]):Number(source!.l),{sheet,actor,item}=wearer(level);
  const rank=innate?Math.ceil(level/2):number(use.text,/(\d+)(?:st|nd|rd|th)[- ]rank/)||Math.max(1,facts.r),cost=innate?Number(facts.a):Number(use.cost),say=use.name+' ('+name+'): ';
  const offered=(pc:CharacterSheet|Combatant)=>buildCastOptions(pc).filter(o=>o.activationItemId===item.id&&o.spell.name===name),scene={names:[name],minRank:rank,minutes:1};
  const there=authoredUtilitySpellOptions(sheet,scene).filter(o=>o.option.activationItemId===item.id),fight=offered(actor);
  ran++;
  // A spell left to the DM is offered in live campaigns only.
  if(dmInterpretedEntry(facts.sourceId,name)){
   const live=(pc:CharacterSheet)=>buildCastOptions(pc,true).filter(o=>o.activationItemId===item.id&&o.spell.name===name);
   must(!there.length&&!fight.length,say+'an ordinary campaign offers it');
   must(live(sheet).length===1&&live(sheet)[0].usable&&String(live(sheet)[0].spell.actions)===String(cost),say+'a live campaign does not offer it as published');
   must(!needsInvesting||!live(wearer(level,false).sheet).length,say+'it works without being invested');
   accepted++;return;
  }
  must(there.length===1&&!authoredUtilitySpellOptions(sheet,{...scene,minRank:rank+1}).some(o=>o.option.activationItemId===item.id),say+'a scene is not offered it at rank '+rank);
  const without=wearer(level,false);
  must(!needsInvesting||!buildCastOptions(without.sheet).some(o=>o.kind==='item')&&!buildCastOptions(without.actor).some(o=>o.kind==='item'),say+'it works without being invested');
  const [{option}]=there;
  must(option.spell.actions===cost&&effectiveSpellRank({...option.spell,rank},level)===rank,say+'its cost or rank differs from the text');
  const paid=planCastResources(sheet,{actorId:sheet.id,optionKey:option.key,rank});
  must(paid.ok,say+'it cannot be paid');
  const spent={...sheet,...(paid as {resources:object}).resources} as CharacterSheet;
  must(offered(spent).some(o=>o.usable)===(use.every===undefined),say+'its frequency is wrong');
  must(offered({...spent,daily:refreshDailyResources(sheet,spent.daily)}).some(o=>o.usable),say+'daily preparations did not renew it');
  // Without a program of its own, only a scene that asks for the spell can use it.
  if(!fight.length){accepted++;return;}
  const onWearer=/gain the effects|on you(?:rself)?\b|is targeted by/.test(use.text)&&!innate,hostile=['Fear','Moonlight Ray','Figment'].includes(name),dc=number(use.text,/\b(?:DC (?:of )?|dc:|DC is )(\d+)/),attack=number(use.text,/spell attack modifier of \+(\d+)/);
  const cast=(target:Combatant,natural:number,key:string)=>{const s=initialCombatantSnapshot(target.id===actor.id?[target]:[actor,target]),selection={actorId:actor.id,optionKey:fight[0].key,rank,actionCost:cost as 1|2|3},request=compiledEffectSpellRequest(key,selection,target.id),g={...at(start,actor.id),defensiveWindows:false,outcomeWindows:false} as StrikeGeometry;
   return previewCompiledEffectSpell(s,request,g).allowed?executeCompiledEffectSpell(s,request,s.revision,g,{next:()=>(natural-.5)/20}):undefined;};
  if(/^held-in-/.test(source!.usage??''))must(!buildCastOptions({...actor,heldItemHands:{},heldWeaponHands:{}}).some(o=>o.activationItemId===item.id&&o.usable),say+'it works while it is not in hand');
  if(!plainTargets.includes(name)){
   // The shared probe casts it on every target and roll it allows.
   if(facts.sv)must(itemSpellDC(fight[0].spell,actor,true)===(dc||getLevelDC(Number(source!.l))),say+'its DC is '+itemSpellDC(fight[0].spell,actor,true)+', published '+(dc||'by item level'));
   if(attack)must(itemSpellAttack(fight[0].spell,actor)?.attackBonus===attack,say+'its attack modifier differs from the text');
   must(fight[0].spell.itemActivation?.recipient!=='ally'||!onWearer,say+'it can be cast on someone else');
   for(const choice of primitiveCastChoices(fight[0].spell)??[undefined])for(const probe of probeCasterSpells(actor,choice?.key,o=>o.key===fight[0].key)){
    const issues=probe.issues.filter(i=>!i.endsWith('manual-followup')&&!i.startsWith('bind:Not played: '));
    must(!issues.length,say+issues.join('; '));
   }
   accepted++;return;
  }
  const ally=person({id:'ally',...(name==='Stabilize'?{currentHp:0,conditions:[{name:'Dying',value:2},{name:'Unconscious'}]}:{})}),foe=(over:object={})=>person({id:'foe',side:'enemy',perception:0,...over} as Partial<Combatant>);
  must(!cast(hostile?ally:foe(),10,'wrong-side'),say+'it can be cast on the wrong side');
  if(onWearer)must(!cast(ally,10,'not-wearer'),say+'it can be cast on someone else');
  const done=(target:Combatant,natural:number)=>{const r=cast(target,natural,'cast-'+natural+target.ac);must(r?.status==='completed',say+'a legal cast was refused '+JSON.stringify([r?.status,r?.snapshot.pending]).slice(0,900));return r!.snapshot.state;};
  const target=onWearer?actor:hostile?foe():ally;
  for(const natural of dc||attack?[1,5,10,15,20]:[10]){
   const ac=attack+10+pick([0,1]),to=attack?foe({ac}):target,state=done(to,natural),after=state.find(c=>c.id===to.id)!,me=state.find(c=>c.id===actor.id)!;
   must(me.actionsRemaining===3-cost,say+'it cost '+(3-me.actionsRemaining)+' actions, published '+cost);
   must(offered(me).some(o=>o.usable)===(use.every===undefined),say+'its frequency is wrong in combat');
   const edge=natural===20?1:natural===1?-1:0,degree=(total:number,against:number)=>Math.max(0,Math.min(3,(total>=against+10?3:total>=against?2:total>against-10?1:0)+edge));
   if(dc){const value=3-degree(natural,dc),seen=after.conditions.find(c=>c.name==='Frightened')?.value??0;must(seen===value,say+'a '+natural+' against DC '+dc+' left Frightened '+seen+', published '+value);}
   else if(attack){const hit=degree(natural+attack,ac)>=2;must(after.currentHp<200===hit,say+'a '+natural+' with +'+attack+' against AC '+ac+(hit?' missed':' hit'));}
   else if(name==='Heroism'){
    const minutes=number(use.text,/for (\d+) minutes?/)||number(facts.du??'',/^(\d+) minutes?$/),value=rank>=9?3:rank>=6?2:1;
    for(const selector of ['attack','perception','will','athletics']){
     const got=Math.max(0,...liveCompiledModifiers(after,selector,[],{nowSeconds:start} as never).filter(m=>m.applicable!==false).map(m=>m.value));
     must(got===value,say+selector+' +'+got+', published +'+value);
    }
    lasts(after,minutes*60,say);
   }else must(JSON.stringify({...after,actionsRemaining:0,daily:0})!==JSON.stringify({...to,actionsRemaining:0,daily:0})||JSON.stringify(state)!==JSON.stringify([actor,to]),say+'it did nothing');
  }
  accepted++;
 }
 /** Every natural roll of a bow Strike, answered and not. */
 function deflect(use:PublishedUse){
  const bonus=number(use.text,/\+(\d) circumstance bonus to AC against the triggering attack/),{actor,sheet}=wearer(Number(source!.l));
  must(bonus&&use.cost==='R'&&use.traits.join()==='manipulate',use.name+': the text is not a deflection');
  const ac=20,target={...actor,ac,reactionAvailable:true,feats:[],shield:undefined,shieldHeld:false,armorClassBasis:undefined,passiveItems:undefined} as unknown as Combatant;
  const bow={id:'bow',name:'Fuzz bow',isRanged:true,rangeIncrementFt:60,attackBonus:9,traits:[],reload:0,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',damageFormula:'1d6',weaponCategory:'martial',proficiency:'trained',group:'bow',quantity:1,propertyRunes:[],potency:0,striking:0};
  const shooter=person({id:'shooter',side:'enemy',x:6,weapons:[bow as never]}),g={strike:{...at(start,shooter.id)},encounter,tileMap:new Map()} as never;
  for(let natural=2;natural<=19;natural++)for(const flat of [false,true]){
   const them={...target,conditions:flat?[{name:'Off-Guard'}]:[]} as Combatant,real=ac-(flat?2:0),total=natural+9,hits=total>=real&&total<real+10,s=initialCombatantSnapshot([shooter,them]),rng={next:()=>(natural-.5)/20};
   let run=dispatchCombatAction(s,strikeRequest('shot-'+natural+flat,shooter.id,them.id,bow.id),s.revision,g,rng),asked=false;
   for(let i=0;run.snapshot.pending&&i<8;i++){
    const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices.find(c=>c.actionId===MISSILE_DEFLECTION_ACTION);
    asked||=!!choice;
    run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,choice?.id??null),run.snapshot.revision,g,rng);
   }
   ran++;
   must(run.route.route==='resolver'&&run.route.result.status==='completed',use.name+': the Strike did not settle '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:0));
   must(asked===(hits&&!flat),use.name+': '+(asked?'offered':'not offered')+' against a '+total+(flat?' while off-guard':''));
   const after=run.snapshot.state.find(c=>c.id===them.id)!,struck=after.currentHp<200;
   must(struck===(total>=real+(asked?bonus:0)),use.name+': a '+total+' against AC '+real+(struck?' hit':' missed'));
   if(!asked)continue;
   accepted++;
   const later=(now:number,c=after)=>missileDeflectionReady({...c,reactionAvailable:true},now),wait=use.every;
   must(!after.reactionAvailable&&!later(start)&&(wait==='day'?!later(start+86400):!later(start+Number(wait)-1)&&later(start+Number(wait)))&&later(start,rested(after,sheet) as Combatant),use.name+': its frequency is wrong');
  }
 }
 function feint(use:PublishedUse){
  const bought=addInventoryItem({...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4)),shield:undefined} as CharacterSheet,{name:source!.n,equipmentSourceId:source!.id,category:'shield',carryState:'stowed'});
  must(bought.ok&&bought.sheet.shield&&use.cost==='F',use.name+': the shield cannot be carried');
  const shield=(bought as {sheet:CharacterSheet}).sheet.shield!,holder=person({id:'holder',shield,shieldHeld:true,conditions:[{name:'Shield Raised'}],daily:{}} as never),found=raisedSkillActivation(holder,'feint');
  ran++;
  must(found?.condition===/the target is «(\w+)» for 1 round/.exec(use.text)?.[1],use.name+': it is not offered on a Feint');
  for(const [why,c,action] of [['lowered',{...holder,conditions:[]},'feint'],['not held',{...holder,shieldHeld:false},'feint'],['broken',{...holder,shield:{...shield,currentHp:shield.brokenThreshold??3}},'feint'],['Demoralizing',holder,'demoralize'],
   ['spent',{...holder,daily:{actionReadyAt:{[found!.key]:Number.MAX_SAFE_INTEGER}}},'feint']] as [string,Combatant,string][])must(!raisedSkillActivation(c,action),use.name+': it is offered while '+why);
  accepted++;
 }
 if(entry.worn?.usage!==(entry.worn?.usage==='held shield'?'held shield':doc.type==='armor'?'worn armor':doc.type==='weapon'?'wielded weapon':doc.system.usage?.value)||entry.worn?.invested!==(doc.system.traits?.value??[]).includes('invested'))failures.push(entry.sourceId+' worn use differs from the source');
 for(const action of entry.actions){
  try{
   const type=action.effects[0].type,use=expect.find(u=>type==='item.spell'&&action.effects[0].data.innate?u.cost==='cast':u.cost!=='cast'&&u.name.replace(/[’]/g,"'")===action.source.name&&(type!=='item.spell'||u.text.includes('«'+String(action.effects[0].data.spell)+'»'))&&(type!=='save.activity'||u.text.includes('dc:'+String(action.effects[0].data.dc))));
   must(use,'no published activation is called '+action.source.name);
   if(use!.cost!=='cast')must([...(action.traits.action??[]).map(t=>t.id)].sort().join()===[...use!.traits].sort().join(),use!.name+': its traits differ from the text');
   if(type==='save.activity')saving(use!,action.id);else if(type==='item.spell')spell(use!);else if(type==='reaction.check-modifier')deflect(use!);else if(type==='item.feint')feint(use!);else if(type==='item.restore')restore(use!,action.id);else if((action.effects[0].data.recipients as {to?:string}|undefined)?.to==='ally')guard(use!,action.id);else if(type==='item.timed-benefit'||(action.effects[0].data.grants as {kind:string}[]|undefined)?.some(g=>['temporary-hp','resistance'].includes(g.kind))||doc.type==='armor')benefit(use!,action.id);else native(use!,action.id);
  }catch(error){failures.push(entry.sourceId+' '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:!accepted&&!failures.length?['never used']:gaps,failures};
}
