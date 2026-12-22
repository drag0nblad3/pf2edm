// Headless execution of compiled bombs and splash vials (slice 4.1). A real
// owner throws a held one at creatures with chosen natures, with every die
// known. Numbers come from the item's own pinned weapon fields, its material
// from its pinned rule, and what else it does from its raw text, never from
// engine output.
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {routeNativeBomb} from '../src/lib/rules/integration/nativeBomb';
import {settleCombatConditionList} from '../src/lib/rules/integration/combatConditionGrants';
import {publishedBombItem} from '../src/lib/alchemistClass';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

type Degree=0|1|2|3;
/** What one published result of the save leaves behind. */
interface Suffers {sickened?:number;slowed?:number;blinded?:boolean;deafened?:boolean}
export interface PublishedBomb {
 bonus:number;dice:number;die:number;type:string;splash:number;persistent?:{formula:string;type:string};material?:string;
 /** Natures that take damage from it, when not everyone does. */
 only?:'undead'|'living'|'holy'|'unholy';
 rider?:{name:string;value?:number;critical?:number;/** Also after a miss that still splashed. */damaged?:boolean;until?:'thrower-start'|'own-end'};
 speed?:{feet:number;until:'own-end'|'bleed'};mental:boolean;
 save?:{dc:number;radius:number;better:boolean;outcomes:readonly [Suffers,Suffers,Suffers,Suffers]};
}
const n=(match:RegExpExecArray|null,group=1)=>match?Number(match[group]):undefined;
const degreeOf=(natural:number,total:number,dc:number)=>Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total>dc-10?1:0)+(natural===20?1:natural===1?-1:0))) as Degree;
export function publishedBomb(doc:SourceDoc):PublishedBomb{
 const {damage,splashDamage,bonus,traits,rules}=doc.system,html=String(doc.system.description.value).replace(/@UUID\[[^\]]*\.([A-Za-z-]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]+>/g,' ').replace(/–/g,'-').replace(/\s+/g,' ');
 const lasting=damage.persistent,named=/(?:becomes|is|and the target is) (Enfeebled|Off-Guard|Frightened)(?: (\d))?/.exec(html),slower=/-(\d+)-foot (?:status )?penalty to its speeds?( until the end of its next turn)?/i.exec(html);
 const dc=n(/@Check\[fortitude\|dc:(\d+)/.exec(html)),stench=/Any creature hit by the bomb or in its splash area/.test(html),part=(from:string,to:string)=>html.slice(html.indexOf(from),html.indexOf(to));
 const suffers=(text:string):Suffers=>({sickened:n(/sickened (\d)/i.exec(text)),slowed:n(/slowed (\d) while sickened/i.exec(text)),blinded:/Blinded for 1 round/.test(text)});
 const only=/can damage only creatures with the (holy|unholy) trait/.exec(html)?.[1] as 'holy'|'unholy'|undefined;
 return {bonus:bonus.value,dice:damage.dice,die:Number(String(damage.die??'').replace('d',''))||1,type:damage.damageType,splash:splashDamage.value,
  ...(lasting?{persistent:{formula:lasting.faces?lasting.number+'d'+lasting.faces:String(lasting.number),type:lasting.type}}:{}),
  material:rules.find((r:Record<string,unknown>)=>r.key==='AdjustStrike'&&r.property==='materials')?.value,
  only:only??(/harms only undead and creatures with void healing/.test(html)?'undead':damage.damageType==='void'?'living':undefined),
  ...(named?{rider:{name:named[1],value:named[2]?Number(named[2]):undefined,critical:n(/Frightened (\d) on a critical hit/.exec(html)),damaged:/primary target that takes damage/.test(html),until:/until the start of your next turn/.test(html)?'thrower-start' as const:undefined}}:{}),
  ...(slower?{speed:{feet:Number(slower[1]),until:slower[2]?'own-end' as const:'bleed' as const}}:{}),mental:traits.value.includes('emotion'),
  ...(dc?{save:{dc,radius:stench?5:n(/each creature within (\d+) feet/.exec(html))!,better:/splash area treat the results of their saving throw as one step better/.test(html),
   outcomes:stench?[suffers(part('Critical Failure','Creatures sickened')),suffers(part('Failure','Critical Failure')),suffers(part('Success The','Failure')),{}]:[{deafened:true},{deafened:true},{},{}]}}:{})};
}
const natures={undead:['undead'],construct:['construct'],living:['humanoid'],holy:['celestial','holy'],unholy:['fiend','unholy']} as const;
type Nature=keyof typeof natures;
const harmed=(only:PublishedBomb['only'],nature:Nature)=>!only||only===nature||only==='living'&&(nature==='holy'||nature==='unholy');
const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'enemy',size:'Medium',x:4,y:4,zFt:0,level:4,actionsRemaining:3,currentHp:500,maxHp:500,tempHp:0,conditions:[],weapons:[],feats:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,skills:{},saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;
/** `expect` differs from the source only in the harness's own tests. */
export function checkBombEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect=publishedBomb(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},source=lookupEquipment(entry.sourceId),stock=source&&publishedBombItem(source);
 if(!stock)return {...none,gaps:['item has no live stock']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const geometry={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',defensiveWindows:true,outcomeWindows:true,nowSeconds:6} as unknown as Parameters<typeof routeNativeBomb>[5];
 const failures:string[]=[],pick=(count:number)=>Math.floor(random.next()*count),seen=new Set<Degree>(),kinds=Object.keys(natures) as Nature[];
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const natural=1+pick(20),face=random.next()<0.5?1:expect.die,saved=1+pick(20),ac=[12,19,26,33][pick(4)],held=random.next()<0.9,actions=random.next()<0.9?3:0,quantity=random.next()<0.9?1:0,brave=random.next()<0.2,weak=random.next()<0.4;
  // One creature in the splash, one just outside it, one far away.
  const foes=(['foe','near','aside','far'] as const).map((id,i)=>({id,nature:kinds[pick(kinds.length)],x:4+[0,1,2,4][i],feet:[0,5,10,20][i]}));
  const owner=person({id:'owner',side:'pc',x:1,className:'Alchemist',playerAttributes:{str:0,dex:3,con:0,int:0,wis:0,cha:0},actionsRemaining:actions,
   consumables:[{...stock,id:'bomb',quantity:1,usedThisSession:1-quantity}],carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:'bomb'}],heldItemHands:held?{carry:1}:{},freeHands:1} as Partial<Combatant>);
  const state=[owner,...foes.map(f=>person({id:f.id,x:f.x,ac,traits:[...natures[f.nature]],...(brave?{immunities:['emotion']}:{}),...(weak&&expect.material?{weaknesses:[{type:expect.material,value:7}]}:{})}))];
  const label=entry.sourceId+' #'+trial+' rolls '+natural+' against AC '+ac+' at '+foes.map(f=>f.nature).join(', ')+' saves '+saved;
  let die=0;
  const tape=()=>{const at=die++;return at===0?(natural-0.5)/20:at<=expect.dice&&expect.die>1&&rolled?(face-0.5)/expect.die:(saved-0.5)/20;};
  // Expert bomb proficiency is not reached at level 4: dexterity 3, level 4, trained 2.
  const degree=degreeOf(natural,natural+9+expect.bonus,ac),rolled=degree>1,legal=held&&actions>0&&quantity>0;
  try{
   const run=routeNativeBomb(initialCombatantSnapshot(state),'fuzz-'+trial,'owner','foe',{kind:'held',itemId:'bomb'},geometry,{next:tape});
   ran++;
   if((run.kind==='native')!==legal)throw Error(legal?'legal throw was refused: '+('reason' in run?run.reason:''):'illegal throw was allowed');
   if(run.kind!=='native')continue;
   if(run.result.status!=='completed')throw Error('did not settle: '+run.result.status);
   const after=run.result.snapshot.state,of=(id:string,list:readonly Combatant[]=after)=>list.find(c=>c.id===id)!,user=of('owner');
   if(user.actionsRemaining!==actions-1||user.attacksThisTurn!==1||user.consumables![0].usedThisSession!==1||user.heldItemHands?.carry!==undefined||user.currentHp!==500)throw Error('cost is wrong');
   seen.add(degree);
   for(const f of foes){
    const c=of(f.id),primary=f.id==='foe',hit=primary&&degree>1,splashed=degree>0&&f.feet<=5,hurt=splashed&&harmed(expect.only,f.nature)&&!(brave&&expect.mental);
    const direct=hit&&expect.dice?expect.dice*face*(degree===3?2:1):0,damage=hurt?direct+expect.splash+(weak&&expect.material?7:0):0;
    if(500-c.currentHp!==damage)throw Error(f.id+' lost '+(500-c.currentHp)+', published '+damage);
    const want:string[]=[],value=(v:number|undefined)=>v?' '+v:'';
    if(hit&&hurt&&expect.persistent)want.push('Persistent Damage '+expect.persistent.formula.replace(/^\d+/,x=>String(Number(x)*(degree===3?2:1)))+' '+expect.persistent.type);
    const rides=expect.rider&&primary&&(expect.rider.damaged?hurt:hit)&&(!expect.only||hurt)&&!(brave&&expect.mental);
    if(rides)want.push(expect.rider!.name+value(degree===3&&expect.rider!.critical||expect.rider!.value));
    const slows=expect.speed&&hit&&hurt;
    if(slows&&expect.speed!.until==='own-end')want.push('Frost Vial '+expect.speed!.feet);
    const save=expect.save&&degree>0&&f.feet<=expect.save.radius;
    if(save){
     const s=expect.save!,result=s.outcomes[Math.min(3,degreeOf(saved,saved+10,s.dc)+(s.better&&!hit?1:0))];
     if(result.sickened)want.push('Sickened '+result.sickened);if(result.slowed)want.push('Slowed '+result.slowed);if(result.blinded)want.push('Blinded');if(result.deafened)want.push('Deafened');
    }
    const shown=(x:Combatant)=>x.conditions.map(k=>k.name==='Persistent Damage'?k.name+' '+k.damageFormula+' '+k.damageType:k.name+value(k.value)).sort().join('; ');
    if(shown(c)!==want.sort().join('; '))throw Error(f.id+' has ['+shown(c)+'], published ['+want.join('; ')+']');
    const speed=(x:Combatant)=>movementAllowanceFt({...x,conditions:x.conditions.filter(k=>!['Slowed','Enfeebled'].includes(k.name))},after,'stride');
    if(speed(c)!==25-(slows?expect.speed!.feet:0))throw Error(f.id+' has Speed '+speed(c));
    // Each effect ends at the moment its own sentence names, and no earlier.
    let later=after;
    const ends=(id:string,phase:'start'|'end')=>{later=tickConditionDurations([...later],[id],phase).combatants;return of(f.id,later);};
    ends('owner','end');
    const own=want.filter(w=>w==='Blinded'||w==='Deafened'||w.startsWith('Frost Vial')),until=rides&&expect.rider!.until?want.find(w=>w.startsWith(expect.rider!.name)):undefined;
    if(shown(ends(f.id,'start'))!==want.join('; '))throw Error('an effect ended before its turn');
    const past=want.filter(w=>!own.includes(w)),turn=ends(f.id,'end');
    // Frightened falls by 1 at the end of its turn through its own rule.
    if(shown(turn).replace(/Frightened \d/,'')!==past.join('; ').replace(/Frightened \d/,''))throw Error('after its turn '+f.id+' has ['+shown(turn)+']');
    if(until&&ends('owner','start').conditions.some(k=>k.name===expect.rider!.name))throw Error(expect.rider!.name+' outlasted the start of the next turn');
    if(want.some(w=>w.startsWith('Slowed'))&&settleCombatConditionList(c,c.conditions.filter(k=>k.name!=='Sickened')).conditions.some(k=>k.name==='Slowed'))throw Error('stayed slowed after sickened ended');
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:!accepted?['never used']:seen.size<4&&trials>=48?['not every attack result was played']:[],failures};
}
