import type {CompendiumSourceRecord,SaveKey,ImportedDamageComponent} from '../types/pf2e';
import {rollImportedDamage} from './damageResolution';
type Obj=Record<string,unknown>;
const obj=(v:unknown):Obj=>v&&typeof v==='object'&&!Array.isArray(v)?v as Obj:{};
const val=(v:unknown)=>obj(v).value;
const num=(v:unknown):number|undefined=>typeof v==='number'&&Number.isFinite(v)?v:undefined;
const str=(v:unknown)=>typeof v==='string'?v:'';
export interface EnemySpellOption {
 id:string;name:string;rank:number;actions:1|2|3;rangeFt:number;area?:{shape:'burst'|'cone'|'line';size:number};
 targetCount:number;attack:boolean;save?:SaveKey;dc?:number;attackBonus?:number;damage:ImportedDamageComponent[];traits:string[];
 resourceKey?:string;damageAdjustment?:number;kind:'basic'|'attack'|'force'|'fear'|'slow';persistentOnCrit?:ImportedDamageComponent;
}
export interface EnemyCastingState {options:EnemySpellOption[];remaining:Record<string,number>;manual:string[]}
const supported=new Set(['fireball','breathe fire','lightning bolt','electric arc','ignition','force barrage','fear','slow']);
function project(spell:CompendiumSourceRecord,entry:CompendiumSourceRecord,rank:number,key:string|undefined):EnemySpellOption|null{
 const s=spell.system,e=entry.system,name=spell.name??'',n=name.toLowerCase();
 if(!supported.has(n))return null;
 const traits=Array.isArray(val(s.traits))?(val(s.traits) as unknown[]).filter((x):x is string=>typeof x==='string'):[];
 const base=num(val(s.level));if(base===undefined||rank<base)return null;
 const action=val(s.time);const force=n==='force barrage';
 if(force&&rank>2)return null;
 const actions=force?2:Number(action);if(![1,2,3].includes(actions))return null;
 const defense=obj(s.defense),save=obj(defense.save),stat=str(save.statistic);
 const saveKey=['fortitude','reflex','will'].includes(stat)?stat as SaveKey:undefined;
 const dc=num(obj(e.spelldc).dc),attackBonus=num(obj(e.spelldc).value);
 const attack=traits.includes('attack');
 const kind=n==='fear'?'fear':n==='slow'?'slow':force?'force':attack?'attack':'basic';
 if((kind==='fear'||kind==='slow')&&(!saveKey||dc===undefined||rank!==base))return null;
 if(kind==='basic'&&(!saveKey||save.basic!==true||dc===undefined))return null;
 if(kind==='attack'&&attackBonus===undefined)return null;
 if(kind==='force'&&rank!==base)return null; // higher-rank missile count is not a simple heightening formula
 const a=obj(s.area),shape=str(a.type),size=num(a.value);
 const area=shape&&size&&['burst','cone','line'].includes(shape)?{shape:shape as 'burst'|'cone'|'line',size}:undefined;
 if(shape&&!area)return null;
 const rangeText=str(val(s.range)),rangeMatch=/^(\d+)\s*(feet|foot|ft)$/i.exec(rangeText.trim());
 const rangeFt=rangeMatch?Number(rangeMatch[1]):area&&area.shape!=='burst'?area.size:0;
 if(rangeFt<=0)return null;
 const damage:ImportedDamageComponent[]=[];
 const h=obj(s.heightening);
 for(const [id,raw] of Object.entries(obj(s.damage))){
  const d=obj(raw),formula=str(d.formula),type=str(d.type),category=str(d.category);
  if(!formula||!type||d.applyMod||category||!Array.isArray(d.kinds)||!d.kinds.includes('damage'))return null;
  let next=formula;
  if(rank>base){
   const interval=num(h.interval),add=str(obj(h.damage)[id]);
   if(h.type!=='interval'||!interval||!add)return null;
   const count=Math.floor((rank-base)/interval);
   if(count>10)return null;
   for(let i=0;i<count;i++)next+='+'+add;
  }
  if(rollImportedDamage(next,()=>1)===null)return null;
  damage.push({id,formula:next,type});
 }
 if(['basic','attack','force'].includes(kind)&&!damage.length)return null;
 const targetCount=n==='electric arc'?2:1;
 return {id:entry.id+':'+spell.id+':'+rank+':'+(key??'at-will'),name,rank,actions:actions as 1|2|3,rangeFt,area,targetCount,attack,save:saveKey,dc,attackBonus,damage,traits,resourceKey:key,kind,persistentOnCrit:n==='ignition'?{formula:rank+'d4',type:'fire',category:'persistent'}:undefined};
}
export function importEnemyCasting(raw:CompendiumSourceRecord|undefined,level:number):EnemyCastingState{
 const state:EnemyCastingState={options:[],remaining:{},manual:[]};
 const items=raw?.items??[],spells=items.filter(i=>i.type==='spell');
 for(const e of items.filter(i=>i.type==='spellcastingEntry')){
  const mode=str(val(e.system.prepared)),slotData=obj(e.system.slots),linked=spells.filter(s=>val(s.system.location)===e.id);
  const rankFor=(s:CompendiumSourceRecord)=>num(obj(s.system.location).heightenedLevel)??num(val(s.system.level))??0;
  const cantrip=(s:CompendiumSourceRecord)=>Array.isArray(val(s.system.traits))&&(val(s.system.traits) as unknown[]).includes('cantrip');
  const add=(s:CompendiumSourceRecord,rank:number,key?:string)=>{
   const option=project(s,e,rank,key);
   if(option){if(!state.options.some(o=>o.id===option.id))state.options.push(option);}
   else state.manual.push((s.name??'Unknown')+' (rank '+rank+')');
  };
  const cantripSlot=obj(slotData.slot0),preparedCantrips=Array.isArray(cantripSlot.prepared)?cantripSlot.prepared:Object.values(obj(cantripSlot.prepared));
  for(const s of linked.filter(cantrip)){
   if(mode==='prepared'&&!obj(e.system.prepared).flexible&&!preparedCantrips.slice(0,num(cantripSlot.max)??0).some(p=>obj(p).id===s.id))continue;
   add(s,num(val(e.system.autoHeightenLevel))??Math.max(rankFor(s),Math.ceil(level/2),1));
  }
  if(mode==='prepared'&&!obj(e.system.prepared).flexible){
   for(const [slot,rawSlot] of Object.entries(slotData)){
    const rank=Number(slot.replace(/^slot/,''));if(!Number.isInteger(rank)||rank<1||rank>10)continue;
    const r=obj(rawSlot),entries=Array.isArray(r.prepared)?r.prepared:Object.values(obj(r.prepared));
    const max=num(r.max);if(max===undefined)continue;
    for(const [index,entry] of entries.slice(0,max).entries()){
     const prep=obj(entry),s=linked.find(s=>s.id===prep.id);if(!s||prep.expended||cantrip(s))continue;
     const key=e.id+':'+slot+':'+index;state.remaining[key]=1;add(s,rank,key);
    }
   }
  }else if(mode==='spontaneous'){
   for(const s of linked.filter(s=>!cantrip(s))){
    const rank=rankFor(s),r=obj(slotData['slot'+rank]),max=num(r.max),available=num(r.value)??max;
    if(rank<1||available===undefined){state.manual.push(s.name??'Unknown spell');continue;}
    const key=e.id+':slot'+rank;state.remaining[key]=Math.max(0,Math.min(max??available,available));add(s,rank,key);
   }
  }else if(mode==='innate'){
   for(const s of linked.filter(s=>!cantrip(s))){
    const location=obj(s.system.location),uses=obj(location.uses),max=num(uses.max),available=num(uses.value)??max;
    if(location.atWill===true){add(s,rankFor(s));continue;}
    if(max===undefined||available===undefined){state.manual.push((s.name??'Unknown spell')+' (uses unverified)');continue;}
    const key=e.id+':'+s.id;state.remaining[key]=Math.max(0,Math.min(max,available));add(s,rankFor(s),key);
   }
  }else for(const s of linked.filter(s=>!cantrip(s)))state.manual.push((s.name??'Unknown spell')+' ('+mode+')');
 }
 return {...state,manual:[...new Set(state.manual)]};
}
export function canCastEnemySpell(state:EnemyCastingState|undefined,option:EnemySpellOption,actions:number):boolean{
 return Boolean(state&&actions>=option.actions&&(!option.resourceKey||(state.remaining[option.resourceKey]??0)>0));
}
export function spendEnemySpell(state:EnemyCastingState,option:EnemySpellOption):EnemyCastingState{
 if(!canCastEnemySpell(state,option,3))return state;
 return option.resourceKey?{...state,remaining:{...state.remaining,[option.resourceKey]:state.remaining[option.resourceKey]-1}}:state;
}
export function scaleEnemyCasting(state:EnemyCastingState|undefined,delta:number):EnemyCastingState|undefined{
 if(!state)return undefined;
 return {...state,options:state.options.map(o=>({...o,dc:o.dc===undefined?undefined:o.dc+delta,attackBonus:o.attackBonus===undefined?undefined:o.attackBonus+delta,damageAdjustment:(o.damageAdjustment??0)+delta*(o.resourceKey?2:1)}))};
}
