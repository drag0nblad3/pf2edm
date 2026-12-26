// Headless execution of specific magic weapons whose text only adds damage
// (slice 4.1). A real character buys and wields the weapon, Strikes with it,
// then activates it. Every number and limit is read here from the raw text,
// apart from the compiler; the same Strike with an
// ordinary +1 weapon of its kind says what is not its own.
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,computeInventorySummary,setInventoryItemCarryState} from '../src/lib/inventoryState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {wornUseOptions,wornUseRequest} from '../src/lib/rules/integration/wornUses';
import {activeEffects} from '../src/lib/rules/combat/combatFeedback';
import {lookupEquipment,searchEquipment} from '../src/lib/equipmentCompendium';
import type {CombatEncounterData,Combatant,WeaponAttack} from '../src/types/pf2e';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

export interface PublishedWeapon {potency:number;extra?:{amount:number;type:string};critical?:{count:number;sides:number};use?:{name:string;actions:number;traits:string[];count:number;sides:number;type:string;insteadOf:number;minutes:number}}
/** What the text says, in the reader's own words rather than the compiler's. */
export function publishedWeapon(doc:SourceDoc):PublishedWeapon{
 const html=String(doc.system.description?.value??''),text=html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 const extra=/deals (\d+) extra (\w+) damage(?! instead)/.exec(text),critical=/can't see you and you get a critical hit, the target takes an extra (\d+)d(\d+) damage/.exec(text);
 const block=/Activate[—–-]([\w ]+?) (\d) \(([^)]*)\)/.exec(text),surge=/deals (\d+)d(\d+) extra (\w+) damage instead of just (\d+)/.exec(text),wait=/again for (\d+) minutes/.exec(text),ends=/Until the end of your turn/.test(text);
 return {potency:Number(/\+(\d) magic/.exec(text)?.[1]),
  ...(extra?{extra:{amount:Number(extra[1]),type:extra[2]}}:{}),...(critical?{critical:{count:Number(critical[1]),sides:Number(critical[2])}}:{}),
  ...(block&&surge&&wait&&ends?{use:{name:block[1],actions:Number(block[2]),traits:block[3].split(', '),count:Number(surge[1]),sides:Number(surge[2]),type:surge[3],insteadOf:Number(surge[4]),minutes:Number(wait[1])}}:{})};
}
const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[{x:2,y:4},{x:9,y:9}],terrainTiles:[]} as unknown as CombatEncounterData;
const start=5000,tileMap=new Map();
/** `expect` differs from the source only in the harness's own tests. */
export function checkWeaponEntry(entry:CompiledEntry|undefined,doc:SourceDoc,expect=publishedWeapon(doc)):ReactionResult{
 const failures:string[]=[],source=lookupEquipment(doc.id);
 let trials=0,accepted=0;
 if(!entry||!source)return {trials:0,accepted:0,disrupted:0,gaps:['item has no live stock'],failures};
 const must=(ok:unknown,why:string)=>{if(!ok)throw Error(why);};
 try{
  const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),name:'Wielder'});
  const free=computeInventorySummary(base).items.filter(i=>i.carryState==='held').reduce((s,i)=>{const r=setInventoryItemCarryState(s,i.id,'dropped');return r.ok?r.sheet:s;},base);
  const wielder=(carryState:'held'|'stowed')=>{
   const bought=addInventoryItem(free,{name:source.n,equipmentSourceId:source.id,carryState});
   if(!bought.ok)throw Error('it cannot be bought: '+bought.reason);
   const actor=initializeCombatants([bought.sheet],encounter,[]).find(c=>c.side==='pc')!;
   return {...actor,x:2,y:4,actionsRemaining:3,attacksThisTurn:0,conditions:[],currentHp:200,maxHp:200,heroPoints:0} as Combatant;
  };
  const me=wielder('held'),mine=(c:Combatant)=>c.weapons.filter(w=>w.equipmentSourceId===source.id),weapon=mine(me)[0];
  must(mine(me).length===1,'it gives no Strike');
  must(weapon.potency===expect.potency&&weapon.potency===doc.system.runes?.potency&&weapon.damageDice===1&&'d'+weapon.damageDie===doc.system.damage.die&&weapon.damageType===doc.system.damage.damageType,'its Strike differs from the published weapon');
  const foe=(ac:number,over:Partial<Combatant>={})=>({id:'foe',name:'Foe',side:'enemy',size:'Medium',x:3,y:4,zFt:0,level:4,actionsRemaining:3,currentHp:500,maxHp:500,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,feats:[],traits:[],
   reactionAvailable:false,defeated:false,heroPoints:0,ac,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:0,reflex:0,will:0},...over}) as unknown as Combatant;
  const at=(nowSeconds:number,turnOwnerId=me.id)=>({strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds},encounter,tileMap}) as never;
  const dealt=(actor:Combatant,target:Combatant,share:number)=>{
   let first=true;
   const s=initialCombatantSnapshot([actor,target]),run=dispatchCombatAction(s,strikeRequest('strike',actor.id,target.id,weapon.id),s.revision,at(start),{next:()=>{if(first){first=false;return .475;}return share;}});
   trials++;
   must(run.route.route==='resolver'&&run.route.result.status==='completed','a Strike did not settle: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
   accepted++;
   return 500-run.snapshot.state.find(c=>c.id===target.id)!.currentHp;
  };
  const plainWeapon=searchEquipment({type:'weapon',maxLevel:0}).find(w=>w.baseItem===source.baseItem&&w.n.toLowerCase().replace(/ /g,'-')===w.baseItem)!;
  const strip=(actor:Combatant)=>({...actor,weapons:actor.weapons.map((w):WeaponAttack=>w.id===weapon.id?{...w,equipmentSourceId:plainWeapon.id,traits:w.traits.filter(t=>!['magical',expect.extra?.type].includes(t.toLowerCase()))}:w)});
  const roll=(d:{count:number;sides:number},share:number)=>d.count*(1+Math.floor(share*d.sides));
  const strikes=(actor:Combatant,what:string,extra:((share:number)=>number)|undefined,type:string|undefined)=>{
   for(const critical of [false,true])for(const sight of ['seen','hidden','blinded'] as const)for(const share of [.01,.5,.99])for(const immune of type?[false,true]:[false]){
    const target=foe(critical?5:18,{...(sight==='blinded'?{conditions:[{name:'Blinded'}]}:{}),...(immune?{immunities:[type!]}:{})} as Partial<Combatant>);
    const by=sight==='hidden'?{...actor,conditions:[...actor.conditions,{name:'Hidden' as const,vsId:'foe'}]}:actor;
    const plain=dealt(strip(by),target,share),gained=dealt(by,target,share)-plain;
    must(plain>0,'the plain Strike missed');
    const want=(immune?0:(extra?.(share)??0)*(critical?2:1))+(expect.critical&&critical&&sight!=='seen'?roll(expect.critical,share):0);
    must(gained===want,what+(critical?' critical hit':' hit')+' on a creature that '+(sight==='seen'?'sees':'cannot see')+' the attacker'+(immune?' and is immune to '+type:'')+': expected '+want+' more damage, got '+gained);
   }
  };
  const {extra,use}=expect;
  must(extra||expect.critical,'its text adds no damage');
  strikes(me,'an ordinary',extra&&(()=>extra.amount),extra?.type);
  const options=(c:Combatant,now=start)=>wornUseOptions(c,now).filter(o=>o.sourceId===source.id);
  if(!use)must(!options(me).length,'it offers a use the text does not have');
  else{
   must(extra&&use.insteadOf===extra.amount&&use.type===extra.type,'its activation replaces something else');
   const [option,...rest]=options(me);
   must(option&&!rest.length&&option.ready&&option.selfOnly&&option.activationName===use.name&&option.cost===use.actions,'its activation differs from the text');
   const action=entry.actions[0];
   must(JSON.stringify(action.traits.action?.map(t=>t.id))===JSON.stringify(use.traits),'its activation has other traits');
   const activate=(actor:Combatant,now:number,turn=actor.id)=>{const s=initialCombatantSnapshot([actor,foe(18)]),run=dispatchCombatAction(s,wornUseRequest('use',actor.id,actor.id,option.id),s.revision,at(now,turn),{next:()=>{throw Error('an unexpected roll');}});
    trials++;const ok=run.route.route==='resolver'&&run.route.result.status==='completed';if(ok)accepted++;return ok?run.snapshot.state.find(c=>c.id===actor.id)!:undefined;};
   must(!activate(me,start,'foe'),'it was activated on another turn');
   must(!options(wielder('stowed')).length,'it can be activated without wielding it');
   must(!activate({...me,actionsRemaining:0},start),'it was activated for free');
   const on=activate(me,start);
   if(!on)throw Error('it could not be activated');
   must(activeEffects(on).some(e=>e.name===source.n&&e.detail.includes(use.count+'d'+use.sides+' '+use.type)),'the board does not show that it is active');
   must(on.actionsRemaining===3-use.actions,'its activation cost differs');
   strikes({...on,actionsRemaining:3},'an activated',share=>roll(use,share),use.type);
   const after=tickConditionDurations([on,foe(18)],[me.id],'end').combatants.find(c=>c.id===me.id)!;
   must(!activeEffects(after).some(e=>e.name===source.n),'it stays active');
   strikes({...after,actionsRemaining:3},'a later',()=>extra!.amount,extra!.type);
   const again={...after,actionsRemaining:3},wait=use.minutes*60;
   must(!options(again,start+wait-1)[0]?.ready&&!activate(again,start+wait-1),'it was used again too soon');
   must(options(again,start+wait)[0]?.ready&&activate(again,start+wait),'it could not be used again in time');
  }
 }catch(error){failures.push(entry.sourceId+': '+(error instanceof Error?error.message:String(error)));}
 return {trials,accepted,disrupted:0,gaps:[],failures};
}
