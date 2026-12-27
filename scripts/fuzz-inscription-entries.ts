// Headless execution of wands and scrolls (slice 2.3). A real character owns
// the item, holds it and casts the spell in it; the same dice also play the
// same spell from an ordinary slot of that rank. Everything but what is spent,
// and what the wand itself prints, must match. The print is read here by
// patterns of its own.
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,computeInventorySummary} from '../src/lib/inventoryState';
import {recordWandSpell} from '../src/lib/inventoryPhysicalMutations';
import {changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {matchLootToConsumable} from '../src/data/outfitterCatalog';
import {listCompendiumSpells} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions,type CastOption} from '../src/lib/spellcasting';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellProfile';
import {itemActivationDC,itemActivationAttack} from '../src/lib/rules/spellcasting/itemSpellActivation';
import {primitiveCastChoices} from '../src/lib/compendium/primitiveSpellDisplay';
import {wandSpellChoices} from '../src/lib/rules/spellcasting/scrollCasting';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import type {CharacterSheet,CombatEncounterData,Combatant,SpellcasterProfile} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

/** What the item prints, by patterns that share nothing with the compiler. */
export function printedInscription(doc:SourceDoc){
 const html=String(doc.system.description.value),level=Number(doc.system.level.value),legerdemain=/^Wand of Legerdemain \((\d+)/.exec(doc.name),wand=/Magic Wand|^Wand/.test(doc.name),named=/spells-srd\.Item\.([^\]]+)\] at (\d+)\w\w-rank/.exec(html),burn=/fails its save takes @Damage\[(\d+)d(\d+)\[persistent,(\w+)\]\]/.exec(html);
 return {rank:legerdemain?Number(legerdemain[1]):named?Number(named[2]):Math.floor((level+(wand?0:1))/2),daily:/once per day/.test(html),...(named?{spell:named[1]}:{}),...(burn?{burn:burn[1]+'d'+burn[2]+' '+burn[3]}:{})};
}
const dc=30,health=5000,show=(v:unknown)=>JSON.stringify(v);
const encounter={id:'fuzz',name:'Fuzz',gridWidth:60,gridHeight:41,ambientLight:'bright',enemies:[],pcSpawns:[{x:5,y:20}],terrainTiles:[]} as unknown as CombatEncounterData;
const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-owner',defensiveWindows:true,outcomeWindows:true,nowSeconds:600} as unknown as StrikeGeometry;
const profile=(tradition:string,rest:Partial<SpellcasterProfile>={})=>({name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:20,spellDC:dc,slotsMax:{},slotsUsed:{},spells:[],...rest}) as unknown as SpellcasterProfile;
type Playable={name:string;tradition:'arcane';cost:1|2|3;reach:number;area?:string};
const pools=new Map<number,Playable[]>();
/** Spells with a save that the shared program runs at this rank. */
function playable(rank:number):Playable[]{
 let pool=pools.get(rank);
 if(!pool)pools.set(rank,pool=listCompendiumSpells(s=>s.r>=1&&s.r<=rank&&!s.fo&&!s.t.includes('cantrip')&&s.tr.length>0&&!/undead|construct|object/i.test(s.tg??'')).flatMap(s=>{
  const tradition=s.tr[0] as 'arcane',spell=resolveSpellEntry(s.n,rank,tradition,20),caster={id:'c',level:20,side:'pc',spellcasters:[profile(tradition)]} as unknown as Combatant;
  const cost=([1,2,3] as const).find(c=>primitiveSpellRow(spell,caster,c)),row=cost&&primitiveSpellRow(spell,caster,cost);
  if(!row||row.multiArea||row.vitality||!row.area&&row.maxTargets>1||!show(row.steps).includes('save-degree'))return [];
  return [{name:s.n,tradition,cost,reach:row.rangeFt,...(row.area?{area:row.area.type}:{})}];
 }));
 return pool;
}
export function checkInscriptionEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect:Partial<ReturnType<typeof printedInscription>>={}):ReactionResult{
 const failures:string[]=[],seen=new Set<string>(),source=lookupEquipment(entry.sourceId),print={...printedInscription(doc),...expect};
 if(!source)return {trials:0,accepted:0,disrupted:0,gaps:['item has no live stock'],failures};
 const base={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Owner'}),id:'owner'} as CharacterSheet;
 const bare={...base,weapons:[],shield:undefined,inventory:[],consumables:[]} as CharacterSheet;
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const pick=<T>(all:readonly T[])=>all[Math.floor(random.next()*all.length)],fixed=print.spell?playable(print.rank).filter(p=>p.name===print.spell):playable(print.rank),chosen=pick(fixed);
  const flaw=random.next()<.5?pick(['stowed','spent','not on the list'] as const):undefined,label=entry.sourceId+' #'+trial+' '+chosen?.name+(flaw?', '+flaw:'')+': ';
  ran++;
  try{
   const must=(ok:unknown,why:string)=>{if(!ok)throw Error(why);};
   must(chosen,'no spell to put in it plays at rank '+print.rank);
   let sheet=bare;
   if(print.daily){
    const bought=addInventoryItem(sheet,{name:source.n,equipmentSourceId:source.id,carryState:'stowed'});
    must(bought.ok,'it cannot be bought');sheet=(bought as {sheet:CharacterSheet}).sheet;
    const item=computeInventorySummary(sheet).items.find(i=>i.equipmentSourceId===source.id)!;
    if(!print.spell){
     const all=wandSpellChoices(item),told=recordWandSpell(sheet,item.id,chosen.name);
     must(all.includes(chosen.name)&&told.ok,'its spell cannot be recorded');
     must(!listCompendiumSpells(s=>s.r>print.rank).some(s=>all.includes(s.n)),'it can hold a spell above its rank');
     if(told.ok){sheet=told.sheet;must(!recordWandSpell(sheet,item.id,chosen.name).ok,'its spell can be changed');}
    }else must(!wandSpellChoices(item).length,'its own spell can be replaced');
   }else{
    const scroll=matchLootToConsumable('Scroll of '+chosen.name+' (Rank '+print.rank+')','reward');
    must(scroll?.equipmentSourceId===source.id,'no scroll of this rank can be owned');
    sheet={...sheet,consumables:[scroll!]};
   }
   const other=(['arcane','divine','occult','primal'] as const).find(t=>!listCompendiumSpells(s=>s.n===chosen.name)[0].tr.includes(t));
   if(flaw==='not on the list'&&!other)continue;
   const tradition=flaw==='not on the list'?other!:chosen.tradition;
   let owner={...initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!,x:5,y:20,level:20,actionsRemaining:3,conditions:[],currentHp:health,maxHp:health,heroPoints:0,feats:[],spellcasters:[profile(tradition)]} as Combatant;
   const link=owner.carriedItems?.find(i=>i.wand||i.consumableId);
   must(link,'nobody can carry it into a fight');
   if(flaw!=='stowed'){const held=changeOrdinaryHeldItem(owner,link!.id,true);must(held,'it cannot be drawn');owner={...owner,...held};}
   const share=random.next(),level=pick([1,20]),bonus=pick([-20,-5,0,5,20]),near=chosen.area&&chosen.area!=='burst'?1:Math.min(4,Math.max(1,chosen.reach/5));
   const foe={id:'foe',name:'Foe',side:'enemy',size:'Medium',x:5+near,y:20,zFt:0,level,actionsRemaining:0,currentHp:health,maxHp:health,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,feats:[],traits:['humanoid'],skills:{acrobatics:0,athletics:0},reactionAvailable:false,defeated:false,heroPoints:0,ac:20,speedFt:40,vision:'normal',initiative:1,saves:{fortitude:dc-10+bonus,reflex:dc-10+bonus,will:dc-10+bonus}} as unknown as Combatant;
   const cast=(actor:Combatant,find:(o:CastOption)=>boolean,id='cast')=>{
    const people=[actor,foe],start=initialCombatantSnapshot(people),option=buildCastOptions(actor).find(find);
    if(!option)return {option,after:undefined,start};
    const selection={actorId:actor.id,optionKey:option.key,rank:print.rank,actionCost:chosen.cost};
    const request=chosen.area?compiledAreaSpellRequest(id,selection,chosen.area==='emanation'?undefined:{x:foe.x,y:foe.y},people,option.spell,geometry):compiledEffectSpellRequest(id,selection,foe.id);
    const result=request&&executeCompiledEffectSpell(start,request,start.revision,geometry,{next:()=>share},option.spell);
    return {option,start,after:result?.status==='completed'?result.snapshot.state:undefined,why:result&&'issues' in result?show(result.issues):result?.status};
   };
   const fromItem=(o:CastOption)=>o.kind==='wand'||o.kind==='scroll',ledger=print.daily?{...owner.daily,innateUsed:{['wand:'+link!.id]:1}}:owner.daily;
   if(flaw==='spent')owner=print.daily?{...owner,daily:ledger}:{...owner,consumables:owner.consumables!.map(c=>({...c,usedThisSession:c.quantity}))};
   const used=cast(owner,fromItem);
   if(flaw){must(!used.after,'a cast that is not allowed went through');seen.add(flaw);continue;}
   const spell=resolveSpellEntry(chosen.name,print.rank,chosen.tradition,20),plain=cast({...owner,spellcasters:[profile(tradition,{castingType:'prepared',slotsMax:{[print.rank]:1},spells:[spell]})]},o=>!fromItem(o));
   must(plain.after,'the same spell cannot be cast from a slot: '+plain.why);
   must(used.after,'it was refused: '+(used.why??'no such choice'));
   must(used.option!.spell.name===chosen.name&&used.option!.spell.rank===print.rank,'it holds '+used.option!.spell.name+' at rank '+used.option!.spell.rank);
   const mine=used.after!.find(c=>c.id===owner.id)!,theirs=plain.after!.find(c=>c.id===owner.id)!,hit=used.after!.find(c=>c.id==='foe')!,same=plain.after!.find(c=>c.id==='foe')!;
   // Caught in their own area, a caster can be Stunned 1 and lose an action to it there and then.
   const dazed=Number(!!chosen.area&&/\bStunned 1\b/.test(spell!.description)&&mine.actionsRemaining===2-chosen.cost);
   must(mine.actionsRemaining===3-chosen.cost-dazed&&theirs.actionsRemaining===mine.actionsRemaining,'it cost '+(3-mine.actionsRemaining)+' actions, published '+chosen.cost);
   // Only the spell's own changes are compared; each condition is named after the cast.
   const lasting=(c:Combatant)=>c.conditions.filter(k=>k.name==='Persistent Damage').map(k=>k.damageFormula+' '+k.damageType?.toLowerCase()+(k.persistentMultiplier?' x'+k.persistentMultiplier:'')),rest=(c:Combatant)=>show([c.currentHp,c.tempHp,c.x,c.y,c.conditions.filter(k=>k.name!=='Persistent Damage').map(k=>[k.name,k.value,k.expiresWhileCondition]),c.compiledEffects?.groups.length??0]);
   must(rest(hit)===rest(same),'it did '+rest(hit)+', the same spell from a slot '+rest(same));
   const total=Math.floor(share*20)+1+dc-10+bonus,natural=Math.floor(share*20)+1,degree=Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total<=dc-10?0:1)+(natural===20?1:natural===1?-1:0)));
   must(show(lasting(hit))===show([...lasting(same),...(print.burn&&degree<2?[print.burn]:[])]),'on degree '+degree+' it left persistent '+show(lasting(hit)));
   seen.add('degree '+degree);
   const again=cast({...mine,actionsRemaining:3},fromItem);
   must(!again.after,'it can be cast twice');
   if(print.daily){
    must(mine.heldItemHands?.[link!.id]===1,'the wand left its hand');
    // By then nothing the spell did to its own caster still holds them.
    must(cast({...mine,actionsRemaining:3,conditions:[],daily:refreshDailyResources(sheet,mine.daily)},fromItem,'next day').after,'daily preparations did not renew it');
   }else{
    must(mine.consumables?.[0].usedThisSession===1&&!mine.heldItemHands?.[link!.id],'the scroll was not used up');
    must(!cast({...mine,actionsRemaining:3,daily:refreshDailyResources(sheet,mine.daily)},fromItem).after,'daily preparations renewed a scroll');
   }
   accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=['stowed','spent','not on the list','degree 0','degree 1','degree 2','degree 3'].filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k);
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:gaps,failures};
}

/** What a deck of cantrip cards prints. */
export function printedDeck(doc:SourceDoc){
 const text=String(doc.system.description.value),n=(p:RegExp)=>Number(p.exec(text)?.[1]);
 return {cards:n(/contains (\d+) cards/),single:/cards of a single common cantrip/.test(text),dc:n(/a DC of (\d+)/),attack:n(/attack modifier of \+(\d+)/)};
}
/** The cantrips of Player Core that the board plays, and whom each is cast on. */
const cantripTargets:Readonly<Record<string,'foe'|'undead'|'friend'|'dying'>>={'Caustic Blast':'foe',Daze:'foe','Divine Lance':'foe','Electric Arc':'foe',Figment:'foe','Forbidding Ward':'friend',Frostbite:'foe','Gouging Claw':'foe',Guidance:'friend',Ignition:'foe',Light:'friend',Stabilize:'dying','Tangle Vine':'foe','Telekinetic Projectile':'foe','Vitality Lash':'undead','Void Warp':'foe'};
/** A Fighter, who casts no spells, draws cards. A caster of the deck's own DC
 * and attack modifier casts the same cantrip with the same dice. */
export function checkDeckEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect:Partial<ReturnType<typeof printedDeck>>={}):ReactionResult{
 const failures:string[]=[],seen=new Set<string>(),source=lookupEquipment(entry.sourceId),print={...printedDeck(doc),...expect},names=Object.keys(cantripTargets);
 if(!source)return {trials:0,accepted:0,disrupted:0,gaps:['item has no live stock'],failures};
 const base={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Owner'}),id:'owner'} as CharacterSheet;
 const bare={...base,weapons:[],shield:undefined,inventory:[],consumables:[]} as CharacterSheet;
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const pick=<T>(all:readonly T[])=>all[Math.floor(random.next()*all.length)],name=names[trial%names.length],flaw=random.next()<.3?pick(['stowed','spent','tired',...(print.single?['unrecorded'] as const:[])] as const):undefined,label=entry.sourceId+' #'+trial+' '+name+(flaw?', '+flaw:'')+': ';
  try{
   const must=(ok:unknown,why:string)=>{if(!ok)throw Error(why);};
   const bought=addInventoryItem(bare,{name:source.n,equipmentSourceId:source.id,carryState:'stowed'});
   must(bought.ok,'it cannot be bought');
   let sheet=(bought as {sheet:CharacterSheet}).sheet;
   const item=computeInventorySummary(sheet).items.find(i=>i.equipmentSourceId===source.id)!,choices=wandSpellChoices(item);
   must(print.single?show([...choices].sort())===show([...names].sort()):!choices.length,'it can hold '+show(choices));
   if(print.single&&flaw!=='unrecorded'){const told=recordWandSpell(sheet,item.id,name);must(told.ok,'its cantrip cannot be recorded');sheet=(told as {sheet:CharacterSheet}).sheet;must(!recordWandSpell(sheet,item.id,names[0]).ok,'its cantrip can be changed');}
   const spell=resolveSpellEntry(name,0,listCompendiumSpells(s=>s.n===name)[0].tr[0] as 'arcane',1),cost=Number(spell.actions) as 1|2|3,mark=cantripTargets[name],area=name==='Caustic Blast';
   let owner={...initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!,x:5,y:20,level:1,actionsRemaining:flaw==='tired'?cost-1:3,conditions:[],currentHp:health,maxHp:health,heroPoints:0,feats:[],spellcasters:[]} as Combatant;
   const link=owner.carriedItems?.find(i=>i.id===item.id);
   must(link,'nobody can carry it into a fight');
   if(flaw!=='stowed'){const held=changeOrdinaryHeldItem(owner,link!.id,true);must(held,'it cannot be drawn');owner={...owner,...held,actionsRemaining:owner.actionsRemaining};}
   if(flaw==='spent')owner={...owner,daily:{...owner.daily,drawnCards:{[link!.id]:print.single?Array<string>(print.cards).fill(name):[name]}}};
   const share=random.next(),bonus=pick([-20,-5,0,5,20]);
   const other={id:'foe',name:'Foe',side:mark==='friend'||mark==='dying'?'pc':'enemy',size:'Medium',x:area?8:6,y:20,zFt:0,level:1,actionsRemaining:0,currentHp:mark==='dying'?0:health,maxHp:health,tempHp:0,conditions:mark==='dying'?[{name:'Dying',value:1},{name:'Unconscious'}]:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,feats:[],traits:mark==='undead'?['undead']:['humanoid'],skills:{},
    reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,initiative:1,vision:'normal',saves:{fortitude:bonus,reflex:bonus,will:bonus},perception:0} as unknown as Combatant;
   const way=random.next(),cast=(actor:Combatant,find:(o:CastOption)=>boolean,id='cast')=>{
    const people=name==='Forbidding Ward'?[actor,other,{...other,id:'warded',side:'enemy' as const,x:7}]:[actor,other],start=initialCombatantSnapshot(people),option=buildCastOptions(actor).find(o=>o.spell.name===name&&find(o));
    if(!option)return {option,after:undefined,start};
    const forms=primitiveCastChoices(option.spell),selection={actorId:actor.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:cost,...(name==='Forbidding Ward'?{programChoice:'warded'}:{}),...(forms?.length?{programChoice:forms[Math.floor(way*forms.length)].key}:{})};
    const request=area?compiledAreaSpellRequest(id,selection,{x:other.x,y:other.y},people,option.spell,geometry):compiledEffectSpellRequest(id,selection,'foe');
    const result=request&&executeCompiledEffectSpell(start,request,start.revision,geometry,{next:()=>share},option.spell);
    return {option,start,after:result?.status==='completed'?result.snapshot.state:undefined,why:result&&'issues' in result?show(result.issues):result?.status};
   };
   const used=cast(owner,o=>o.kind==='item');
   if(flaw){must(!used.after,'a cast that is not allowed went through');seen.add(flaw);continue;}
   must(used.after,'it was refused: '+(used.why??'no such choice'));
   must(itemActivationDC(used.option!.spell.itemActivation!)===print.dc&&itemActivationAttack(used.option!.spell.itemActivation)===print.attack&&used.option!.spell.itemActivation!.rank===1,'it casts at rank '+used.option!.spell.itemActivation!.rank+' with DC '+itemActivationDC(used.option!.spell.itemActivation!)+' and attack '+itemActivationAttack(used.option!.spell.itemActivation));
   const plain=cast({...owner,spellcasters:[profile(spell.tradition!,{castingType:'prepared',attackBonus:print.attack,spellDC:print.dc,preparedCantrips:[name],spells:[spell]} as Partial<SpellcasterProfile>)]},o=>o.kind==='cantrip');
   must(plain.after,'the same cantrip cannot be cast by a caster: '+plain.why);
   const mine=used.after!.find(c=>c.id===owner.id)!,theirs=plain.after!.find(c=>c.id===owner.id)!,hit=used.after!.find(c=>c.id==='foe')!,same=plain.after!.find(c=>c.id==='foe')!;
   must(mine.actionsRemaining===3-cost&&theirs.actionsRemaining===3-cost,'it cost '+(3-mine.actionsRemaining)+' actions, published '+cost);
   const rest=(c:Combatant)=>show([c.currentHp,c.tempHp,c.x,c.y,c.conditions.map(k=>[k.name,k.value,k.durationRounds,k.damageFormula,k.damageType,k.spellDC])]);
   must(rest(hit)===rest(same),'it did '+rest(hit)+', a caster '+rest(same));
   must(mine.heldItemHands?.[link!.id]===1&&show(mine.daily?.drawnCards)===show({[link!.id]:[name]}),'the card was not used up');
   // Sleeping on it brings no card back; the rest of the deck still works.
   const next={...mine,actionsRemaining:3,daily:refreshDailyResources(sheet,mine.daily)},left=buildCastOptions(next).filter(o=>o.kind==='item');
   must(print.single?left.length===1&&left[0].remaining===print.cards-1:left.filter(o=>o.usable).length===names.length-1&&!left.find(o=>o.spell.name===name)!.usable,'the wrong cards are left');
   seen.add(name);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 const gaps=['stowed','spent','tired',...(print.single?['unrecorded']:[]),...names].filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k);
 return {trials,accepted,disrupted:0,gaps:failures.length?[]:gaps,failures};
}
