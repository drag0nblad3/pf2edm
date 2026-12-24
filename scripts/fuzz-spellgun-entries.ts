// Headless execution of spellguns. A character owns one, draws it and shoots;
// every number is read again from the pinned text by patterns of its own.
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {routeNativeSpellgun} from '../src/lib/rules/integration/nativeSpellgun';
import {spellgunStock} from '../src/lib/rules/effects/compiledSpellguns';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';

type Result={double:boolean;push:number;blinded:boolean;dazzled:boolean;enfeebled:number;drained:number;bloodied:number;doomed:number};
export function printedSpellgun(doc:SourceDoc){
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,link,label)=>label??link),n=(p:RegExp,s=text)=>Number(p.exec(s)?.[1]??0);
 const part=(name:string)=>new RegExp('<strong>'+name+'</strong>(.*?)</p>').exec(text)?.[1]??'',dice=[...text.matchAll(/@Damage\[(\d+)d(\d+)\[(persistent,)?(\w+)\]/g)].map(m=>({count:Number(m[1]),sides:Number(m[2]),lasting:!!m[3],type:m[4]})),lasting=dice.find(d=>d.lasting),direct=dice.filter(d=>!d.lasting);
 const read=(own:string,critical:string):Result=>{const all=/^ As critical success/.test(own)?critical:own;return {double:/double damage/.test(own),push:n(/knocked back (\d+)/,own),blinded:/Blinded for 1 round/.test(own),dazzled:/dazzled/i.test(own),enfeebled:n(/Enfeebled (\d)/,own),drained:n(/Drained (\d)/,own),bloodied:n(/Drained \d.*?Drained (\d) instead|, or drained (\d)/,own)||n(/or drained (\d)/,own),doomed:n(/Doomed (\d)/,all)};};
 const critical=part('Critical Success');
 return {range:n(/range increment of (\d+) feet/),dice:direct.at(-1)!,night:/at night/.test(text)?direct[0]:undefined,lasting,burning:/while the persistent damage lasts/.test(text),silver:/treated as silver/.test(text),results:[read(critical,critical),read(part('Success'),critical)] as const};
}
const encounter={id:'fuzz',name:'Fuzz',gridWidth:60,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
export function checkSpellgunEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect:Partial<ReturnType<typeof printedSpellgun>>={}):ReactionResult{
 const print={...printedSpellgun(doc),...expect},stock=spellgunStock(lookupEquipment(entry.sourceId),'gun',1),out={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},seen=new Set<string>();
 if(!stock)return {...out,gaps:['item has no live stock']};
 for(let trial=0;trial<trials;trial++){
  const at=(k:number)=>Math.floor(random.next()*k),pick=<T,>(...list:T[])=>list[at(list.length)],flaw=at(5)===0?pick('stowed','spent','tired','far','friend','threatened'):'';
  const spell=pick(undefined,4,40),dex=pick(0,4),fighter=at(2)===0,ac=pick(10,20,30),steps=pick(2,4,8,14),undead=at(4)===0,weak=at(2)===0,wounded=at(2)===0,night=!!print.night&&at(2)===0,misty=at(6)===0,again=at(3);
  const owner=person({id:'owner',side:'pc',x:2,y:5,level:5,className:fighter?'Fighter':'Wizard',playerAttributes:{dex},actionsRemaining:flaw==='tired'?1:3,attacksThisTurn:again,spellcasters:spell===undefined?[]:[{name:'s',tradition:'arcane',castingType:'prepared',ability:'int',attackBonus:spell,spellDC:15,slotsMax:{},slotsUsed:{},spells:[]}],
   consumables:[{...stock,usedThisSession:flaw==='spent'?1:0}],carriedItems:[{id:'link',name:stock.name,hands:1,drawAllowed:true,consumableId:'gun'}],heldItemHands:flaw==='stowed'?{}:{link:1},heldWeaponHands:{},freeHands:1} as unknown as Partial<Combatant>);
  const max=2000,foe=person({id:'foe',side:flaw==='friend'?'pc':'enemy',x:flaw==='far'?2+6*print.range/5+1:2+steps,y:5,ac,maxHp:max,currentHp:wounded?900:max,level:5,traits:undead?['undead']:['humanoid'],conditions:misty?[{name:'Concealed'}]:[],...(weak?{weaknesses:[{type:'silver',value:5}]}:{})} as unknown as Partial<Combatant>);
  const guard=person({id:'guard',side:'enemy',x:3,y:6,reactionAvailable:true,hasReactiveStrike:true,feats:[{name:'Reactive Strike',level:1}],weapons:[{id:'w',name:'Club',group:'club',attackBonus:10,damageDice:1,damageDie:6,damageBonus:0,damageType:'bludgeoning',traits:[],isRanged:false,reachFt:5,propertyRunes:[]}]} as unknown as Partial<Combatant>);
  const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',nowSeconds:6,defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
  const label=entry.sourceId+' #'+trial+' '+[flaw,fighter?'fighter':'wizard',spell,'AC '+ac,undead&&'undead',weak&&'weak',wounded&&'wounded',night&&'night',misty&&'misty'].filter(Boolean).join(', ')+': ';
  try{
   const must=(ok:unknown,why:string)=>{if(!ok)throw Error(why);},tape:{value:number}[]=[];
   out.trials++;
   const dice={next:()=>{const value=random.next();tape.push({value});return value;}},start=initialCombatantSnapshot([owner,foe,...(flaw==='threatened'?[guard]:[])]);
   const run=routeNativeSpellgun(start,'shot',owner.id,'foe',{itemId:'gun',...(night?{night}:{})},g,dice);
   const done=run.kind==='native'&&run.result.status==='completed'?run.result.snapshot:undefined;
   if(flaw){must(!done,'was allowed');seen.add(flaw);continue;}
   must(done,'was refused: '+(run.kind==='native'?JSON.stringify(run.result).slice(0,200):run.reason));
   out.accepted++;
   const now=done!.state.find(c=>c.id==='owner')!,hit=done!.state.find(c=>c.id==='foe')!,next=(sides:number)=>Math.floor(tape.shift()!.value*sides)+1;
   must(now.actionsRemaining===1&&now.attacksThisTurn===again+1&&now.consumables![0].usedThisSession===1&&!now.heldItemHands?.link,'was not used up for two actions');
   if(misty){const flat=next(20);if(flat<5){must(hit.currentHp===foe.currentHp&&hit.conditions.length===1,'hit through the mist');seen.add('mist');continue;}}
   // A 5th-level fighter is an expert with simple firearms, a wizard trained.
   const attack=Math.max(spell??-99,dex+5+(fighter?4:2));
   const natural=next(20),penalty=[0,5,10][Math.min(2,again)]+2*Math.max(0,Math.ceil(5*steps/print.range)-1),total=natural+attack-penalty;
   const degree=Math.max(0,Math.min(3,(total>=ac+10?0:total>=ac?1:total<=ac-10?3:2)-(natural===20?1:0)+(natural===1?1:0)));
   const said=print.results[degree as 0|1] as Result|undefined,void_=print.dice.type==='void'&&undead;
   const event=done!.receipts.at(-1)!.events.find(e=>e.type==='check.degree')!;
   must(event.data.total===total,'rolled '+event.data.total+', expected '+total+' ('+natural+'+'+attack+'-'+penalty+')');
   seen.add('degree '+degree);
   if(!said||void_){must(hit.currentHp===foe.currentHp&&hit.conditions.length===foe.conditions.length&&hit.x===foe.x,'did something without a hit');if(void_&&said)seen.add('undead');continue;}
   const from=night?print.night!:print.dice;let sum=0;for(let i=0;i<from.count;i++)sum+=next(from.sides);
   const extra=weak&&print.silver?5:0,lost=sum*(said.double?2:1)+extra,drain=said.drained?(foe.currentHp-lost)*2<max?said.bloodied:said.drained:0;
   if(drain)seen.add('drained '+drain);
   must(foe.currentHp-hit.currentHp===lost+drain*5,'took '+(foe.currentHp-hit.currentHp)+', published '+(lost+drain*5));
   const has=(name:string)=>hit.conditions.find(c=>c.name===name),burn=has('Persistent Damage');
   must(print.lasting?burn?.damageFormula===print.lasting.count+'d'+print.lasting.sides&&burn.damageType===print.lasting.type&&(burn.persistentMultiplier??1)===(said.double?2:1):!burn,'burns '+JSON.stringify(burn));
   must(!!has('Blinded')===said.blinded&&!!has('Dazzled')===said.dazzled&&(!said.dazzled||!!has('Dazzled')!.expiresWithCondition===print.burning),'sight: '+JSON.stringify(hit.conditions));
   must((has('Enfeebled')?.value??0)===(weak?said.enfeebled:0)&&(has('Drained')?.value??0)===drain&&(has('Doomed')?.value??0)===said.doomed,'conditions: '+JSON.stringify(hit.conditions));
   must(hit.x-foe.x===said.push/5&&hit.y===foe.y,'was pushed '+(hit.x-foe.x)*5+', published '+said.push);
  }catch(error){out.failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 if(!out.failures.length)out.gaps=['stowed','spent','tired','far','friend','threatened','degree 0','degree 1','degree 2','degree 3','mist',...(print.dice.type==='void'?['undead','drained 1','drained 2','drained 3']:[])].filter(k=>!seen.has(k)).map(k=>'not exercised: '+k);
 return out;
}
