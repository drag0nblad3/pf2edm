import type {DailyResources,PreparedSlot,SpellcasterProfile,WizardThesis} from '../../../types/pf2e';

/** What a prepared caster does with spell slots at daily preparations besides
 * filling them. A slot given up stays in its rank's list, spent for the day, so
 * slot counts never change. Spell Blending's bonus slot is one of the two
 * slots traded for it, marked with the higher rank it now holds. */
type SlotUse=NonNullable<PreparedSlot['dayUse']>;
type Owner={level:number;className?:string;wizardThesis?:WizardThesis};
type Pool=Pick<SpellcasterProfile,'preparedSlots'>;

/** The rank a slot casts at. */
export const preparedSlotRank=(slot:PreparedSlot,listRank:number)=>slot.blendedRank??listRank;
/** Every slot that casts at this rank, without those given up for the day. */
export const slotsAtRank=(sc:Pool,rank:number)=>Object.entries(sc.preparedSlots??{}).flatMap(([r,list])=>list.filter(s=>!s.dayUse&&preparedSlotRank(s,Number(r))===rank));
export const slotsInUse=(sc:Pool,use:SlotUse)=>Object.entries(sc.preparedSlots??{}).flatMap(([r,list])=>list.filter(s=>s.dayUse===use).map(()=>Number(r)));
/** Nothing cast from slots or staff yet, so the day's preparations can still be arranged. */
export function preparationsOpen(sc:Pool,staff?:DailyResources['staff']):boolean{
 return !!sc.preparedSlots&&!Object.values(sc.preparedSlots).some(list=>list.some(s=>s.expended&&!s.dayUse))&&(!staff||staff.charges===staff.maxCharges);
}
const plain=(s:PreparedSlot)=>!s.expended&&!s.font&&s.blendedRank===undefined;
/** Give up one slot: an empty one first, a curriculum slot last. */
function pick(list:readonly PreparedSlot[]|undefined,ok:(s:PreparedSlot)=>boolean):number{
 const cost=(s:PreparedSlot)=>(s.spellName?1:0)+(s.curriculum?2:0);
 return (list??[]).reduce((best,s,i)=>ok(s)&&(best<0||cost(s)<cost(list![best]))?i:best,-1);
}
function put(sc:SpellcasterProfile,rank:number,change:(list:PreparedSlot[])=>PreparedSlot[]):SpellcasterProfile{
 const list=change(sc.preparedSlots![rank].map(s=>({...s})));
 return {...sc,preparedSlots:{...sc.preparedSlots,[rank]:list},slotsUsed:{...sc.slotsUsed,[rank]:list.filter(s=>s.expended).length}};
}
export function giveUpSlot(sc:SpellcasterProfile,rank:number,use:SlotUse):SpellcasterProfile{
 if(rank>=10)return sc; // tenth-rank slots cannot fund additional slots or casts
 const i=pick(sc.preparedSlots?.[rank],plain);
 return i<0?sc:put(sc,rank,list=>list.map((s,j)=>j===i?{...s,spellName:null,expended:true,dayUse:use}:s));
}
export function takeBackSlot(sc:SpellcasterProfile,rank:number,use:SlotUse):SpellcasterProfile{
 const i=(sc.preparedSlots?.[rank]??[]).findIndex(s=>s.dayUse===use);
 return i<0?sc:put(sc,rank,list=>list.map((s,j)=>{if(j!==i)return s;const {dayUse:_,...rest}=s;return {...rest,expended:false};}));
}
/** Ranks with a slot the caster can still give up. */
export const givableRanks=(sc:Pool)=>Object.entries(sc.preparedSlots??{}).filter(([rank,list])=>Number(rank)<10&&list.some(plain)).map(([r])=>Number(r)).sort((a,b)=>a-b);

const blender=(pc:Owner,sc:SpellcasterProfile)=>pc.className==='Wizard'&&pc.wizardThesis==='Spell Blending'&&sc.castingType==='prepared'&&
 sc.tradition==='arcane'&&!!sc.preparedSlots&&(!sc.castingSource||sc.castingSource==='class');
export interface SpellBlend {from:number;to:number}
export const currentBlends=(sc:Pool):SpellBlend[]=>Object.entries(sc.preparedSlots??{}).flatMap(([r,list])=>list.flatMap(s=>s.blendedRank===undefined?[]:[{from:Number(r),to:s.blendedRank}]));
/** Spell Blending (class-features:OAcxS625AXSGrQIC): two slots of one rank for
 * one up to two ranks higher, at most one bonus slot of each rank. */
export function blendChoices(pc:Owner,sc:SpellcasterProfile):SpellBlend[]{
 if(!blender(pc,sc))return [];
 const top=Math.min(9,Math.max(0,...Object.keys(sc.preparedSlots!).map(Number))),taken=currentBlends(sc).map(b=>b.to);
 return givableRanks(sc).filter(from=>{const free=sc.preparedSlots![from].filter(plain);return free.length>=2&&free.some(s=>!s.curriculum);})
  .flatMap(from=>[from+1,from+2].filter(to=>to<=top&&!taken.includes(to)).map(to=>({from,to})));
}
export function blendSlots(pc:Owner,sc:SpellcasterProfile,blend:SpellBlend):SpellcasterProfile{
 if(!blendChoices(pc,sc).some(b=>b.from===blend.from&&b.to===blend.to))return sc;
 const bonus=pick(sc.preparedSlots![blend.from],s=>plain(s)&&!s.curriculum);
 return giveUpSlot(put(sc,blend.from,list=>list.map((s,i)=>i===bonus?{spellName:null,expended:false,blendedRank:blend.to}:s)),blend.from,'blend');
}
export function undoBlend(sc:SpellcasterProfile,blend:SpellBlend):SpellcasterProfile{
 const i=(sc.preparedSlots?.[blend.from]??[]).findIndex(s=>s.blendedRank===blend.to&&!s.expended);
 return i<0?sc:takeBackSlot(put(sc,blend.from,list=>list.map((s,j)=>j===i?{spellName:null,expended:false}:s)),blend.from,'blend');
}
/** The thesis also trades one slot, and only one, for two more cantrips. */
export const canTradeForCantrips=(pc:Owner,sc:SpellcasterProfile)=>blender(pc,sc)&&!slotsInUse(sc,'cantrips').length;
export const blendedCantrips=(sc:Pool|undefined)=>sc&&slotsInUse(sc,'cantrips').length?2:0;

/** Staff Nexus's own staff, named as the item the wizard carries. */
export const MAKESHIFT_STAFF='Makeshift Staff';
/** Prepared casters put spells into the staff they prepare (GM Core); Staff
 * Nexus (class-features:Klb35AwlkNrq1gpB) raises that to two spells at 8th
 * level and three at 16th. */
export function staffSpellLimit(pc:Owner):number{
 return pc.className==='Wizard'&&pc.wizardThesis==='Staff Nexus'?pc.level>=16?3:pc.level>=8?2:1:1;
}
