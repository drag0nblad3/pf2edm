import {classLevelFeatureRequirements,characterSourceRevision} from '../characterSourceFacts';
import {isDniFeat} from '../compendium/contentDni';
import type {CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../types/pf2e';
import {lookupEquipment,searchEquipment,type EquipmentRecord} from '../equipmentCompendium';
import {ensureCharacterInventory,normItemName} from '../inventorySynthesis';
import {accessibleInventoryItem} from '../equipmentToolkits';
import {merchantCopper} from './merchantAccounting';
import {merchantLevelCap} from '../merchantStock';
import {reviewedCraftConsumable} from './craftConsumables';
import {ownsActionSource} from '../rules/exploration/authoredSkillActions';
import {ownsReviewedClassFeat} from '../rules/imports/reviewedClassFeatOwnership';
import {formulaBookBudget,formulaFamily,knownAlchemicalFormulas,hasAlchemicalSciences,ALCHEMICAL_SCIENCES,tinctureFormulaEligible} from '../alchemistClass';
import grantData from '../../data/compendium/reviewed-formula-grants.json';

/** Player Core Formulas. Nobody knows a formula by default: a character learns
 * one by buying it (Table 6-13) and copying it into a formula book they own. */
export const FORMULA_BOOK_ID='equipment:qCEOZ6109Yo34tRx';
export const BASIC_CRAFTERS_BOOK_ID='equipment:w4Hd6nunVVqw3GWj';
export const FORMULA_BOOK_CAPACITY=100;
const PRICE_CP=[50,100,200,300,500,800,1300,1800,2500,3500,5000,7000,10000,15000,22500,32500,50000,75000,120000,200000,350000];
export function formulaPriceCopper(level:number):number|undefined{
 return Number.isSafeInteger(level)&&level>=0&&level<=20?PRICE_CP[level]:undefined;
}
function ownedCopies(pc:CharacterSheet,sourceId:string){
 if(!Array.isArray(pc.weapons)||!Array.isArray(pc.consumables)||!Array.isArray(pc.equipment))return 0;
 const items=ensureCharacterInventory(pc),name=normItemName(lookupEquipment(sourceId)?.n??'');
 return items.filter(i=>i.equipmentSourceId===sourceId&&normItemName(i.name)===name&&accessibleInventoryItem(items,i))
  .reduce((n,i)=>n+i.quantity,0);
}
/** Each blank formula book holds up to 100 formulas; an alchemist's class formula book counts as one. */
export const formulaBookCapacity=(pc:CharacterSheet)=>(ownedCopies(pc,FORMULA_BOOK_ID)+(pc.formulaBook||hasAlchemicalSciences(pc)?1:0))*FORMULA_BOOK_CAPACITY;
/** The Basic Crafter's Book holds the formulas for the level-0 common items of Player Core chapter 6. */
const basicCrafterFormula=(item:EquipmentRecord)=>item.l===0&&item.ra==='common'&&item.src==='Pathfinder Player Core'&&item.id!==BASIC_CRAFTERS_BOOK_ID;
const RUNIC_CRAFTER='class-features:SQSq8uyENctclqew';
// Pinned GM Core fundamental rune documents, including higher grades.
// The character's actual level determines when each formula becomes known.
const fundamentalRunes=new Set([
 'equipment:DKWuJb2rSgiotOG7','equipment:pOoEiuEuITm4I2Il','equipment:rvItjGQaYT7Luwtm',
 'equipment:DxCuJKynlnMQZHgp','equipment:KCQRFvUgbyclvOGi','equipment:woxl2FrrgAcJDu0t',
 'equipment:Ro3g2JpJXrKXVyEr','equipment:4Hb8tvvWFtykbZhG','equipment:6ELjUFY0sEJ7nZlZ',
 'equipment:eSjQgsl3pYkirOwk','equipment:fCdcyCkGlmp0c34A','equipment:WKcvvaZ0LxwYreb7',
 'equipment:x9SNVpAAnXKJeoqp','equipment:o65PFCSOyMje6fwi','equipment:bvROhtzAez0KP7Vt',
 'equipment:vT1LG3uNuCCnZhPq','equipment:1Nhc0C2gdJvIM7Mv','equipment:0iPTcAgtbtMj6Lwn',
]);
export function ownsRunicCrafter(pc:CharacterSheet){
 if(pc.className!=='Runesmith'||!Number.isSafeInteger(pc.level)||pc.level<2||pc.level>20||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||isDniFeat('Runic Crafter',RUNIC_CRAFTER))return false;
 const edge=classLevelFeatureRequirements('Runesmith',2)?.find(e=>e.identityResolved&&e.sourceId===RUNIC_CRAFTER);
 return !!edge&&pc.feats?.filter(f=>f.id==='class-edge:'+edge.classId+':'+edge.edge&&f.publishedFeatSourceId===RUNIC_CRAFTER&&f.category==='Feature'&&f.level===2&&f.actions==='passive'&&(!f.sourceLink||f.sourceLink.documentId===RUNIC_CRAFTER&&f.sourceLink.revision===characterSourceRevision)).length===1;
}
const admittedRune=(item:EquipmentRecord)=>item.type==='equipment'&&['ORC','OGL'].includes(item.license)&&item.t.includes('magical')&&!!item.usage?.startsWith('etched-onto-');
const propertyRune=(item:EquipmentRecord)=>admittedRune(item)&&!fundamentalRunes.has(item.id)&&/(armor|weapon)$|weapon-/.test(item.usage??'');
/** Runic Crafter memorizes equipment rune formulas, not its separate runic repertoire. */
export function memorizesRuneFormula(pc:CharacterSheet,item:EquipmentRecord):boolean{
 return ownsRunicCrafter(pc)&&admittedRune(item)&&(fundamentalRunes.has(item.id)||propertyRune(item));
}
/** Only recorded formulas which still require a book consume its capacity. */
export function formulaBookUsed(pc:CharacterSheet):number{
 return (pc.knownFormulas??[]).filter(id=>{const item=lookupEquipment(id);return !item||!memorizesRuneFormula(pc,item);}).length;
}
export function runicCrafterAutomaticFormulas(pc:CharacterSheet):string[]{
 if(!ownsRunicCrafter(pc))return [];
 return [...fundamentalRunes].filter(id=>{const item=lookupEquipment(id);return !!item&&admittedRune(item)&&item.l<=pc.level;});
}
export function knowsFormula(pc:CharacterSheet,item:EquipmentRecord):boolean{
 if(ownsRunicCrafter(pc)&&fundamentalRunes.has(item.id)&&admittedRune(item)&&item.l<=pc.level)return true;
 return !!pc.knownFormulas?.includes(item.id)||item.t.includes('alchemical')&&!!pc.formulaBook?.some(f=>formulaFamily(f).toLowerCase()===formulaFamily(item.n).toLowerCase())||Object.values(pc.grantedFormulas??{}).some(ids=>ids.includes(item.id))||
  automaticFormula(pc,item)||basicCrafterFormula(item)&&ownedCopies(pc,BASIC_CRAFTERS_BOOK_ID)>0;
}
// Feat-granted formulas (reviewed-formula-grants.json). A pool is a choice the
// player records once; automatic grants (all common talismans, a named item) need none.
type PoolSpec={id:string;count:number;allowUncommon?:boolean;traits?:string[];anyTraits?:string[];level?:number;maxLevel?:number;craftingRank?:number;perEvenLevelFrom?:number;perLevelFrom?:number;exactLevel?:boolean};
type GrantRow={feat:string;name:string;className?:string;level?:number;requiresFeat?:string;grantsFeat?:string;pools?:PoolSpec[];automatic?:{traits?:string[];items?:string[];maxLevelIsCharacterLevel?:boolean;sourceBook?:string}};
const GRANTS=(grantData as {grants:GrantRow[]}).grants;
function ownsGrantFeat(pc:CharacterSheet,feat:string){
 return ownsActionSource(pc,feat)||GRANTS.some(g=>g.grantsFeat===feat&&ownsActionSource(pc,g.feat));
}
function ownsGrantRow(pc:CharacterSheet,g:GrantRow){
 return g.className&&g.level!==undefined?ownsReviewedClassFeat({...pc,side:'pc'},{source:g.feat,name:g.name,className:g.className,level:g.level},true)&&(!g.requiresFeat||ownsGrantFeat(pc,g.requiresFeat)):ownsGrantFeat(pc,g.feat);
}
function automaticFormula(pc:CharacterSheet,item:EquipmentRecord){
 return GRANTS.some(g=>{const a=g.automatic;if(!a||!ownsGrantRow(pc,g))return false;
  if(a.items)return a.items.includes(item.id);
  return item.ra==='common'&&(!a.sourceBook||item.src===a.sourceBook)&&(a.traits??[]).every(t=>item.t.includes(t))&&(!a.maxLevelIsCharacterLevel||item.l<=pc.level);});
}
/** Formula Book (alchemist): two common alchemical formulas at each new level. */
const ALCHEMIST_BOOK='class-features:XPPG7nN9pxt0sjMg',ALCHEMICAL_CRAFTING='feats:is3Oz9wt11lNq62K';
export type FormulaPool={key:string;source:string;count:number;chosen:string[];allowUncommon?:boolean;eligible:(item:EquipmentRecord)=>boolean;/** One formula covers every type of the item, so types are not offered apart. */byFamily?:boolean};
/** The level a formula book was written at. Older sheets kept no creation record, so the size of the book tells it. */
function bookStartLevel(pc:CharacterSheet){
 if(pc.creationRecord)return pc.creationRecord.startingLevel;
 let level=1;
 while(level<pc.level&&formulaBookBudget(level).field+formulaBookBudget(level).chosen<(pc.formulaBook?.length??0))level++;
 return level;
}
export function formulaGrantPools(pc:CharacterSheet):FormulaPool[]{
 const pools:FormulaPool[]=[];
 if(pc.className==='Alchemist'&&pc.source==='builder'&&pc.formulaBook){
  // The book written at creation already covers every level up to the starting one.
  for(let at=bookStartLevel(pc)+1;at<=pc.level;at++){
   const key=ALCHEMIST_BOOK+'#level-'+at,known=new Set(knownAlchemicalFormulas(pc).map(f=>formulaFamily(f).toLowerCase()));
   pools.push({key,source:'Formula book (level '+at+')',count:2,byFamily:true,chosen:pc.grantedFormulas?.[key]??[],
    eligible:item=>item.ra==='common'&&item.t.includes('alchemical')&&item.t.includes('consumable')&&item.l<=at&&!known.has(formulaFamily(item.n).toLowerCase())});
  }
 }
 if(hasAlchemicalSciences(pc)){
  for(let at=1;at<=pc.level;at++){
   const key=ALCHEMICAL_SCIENCES+'#formula-'+at;
   // Evaluate ownership at the historical acquisition level, not the current
   // sheet level: a later feat cannot increase earlier formula entitlements.
   const discoveries=ownsReviewedClassFeat({...pc,side:'pc',level:at},{source:'feats:0FNLI8APwj9NsBDa',name:'Alchemical Discoveries',className:'investigator',level:4},true);
   pools.push({key,source:'Alchemical Sciences (level '+at+')',count:at===1||discoveries?2:1,chosen:pc.grantedFormulas?.[key]??[],eligible:item=>tinctureFormulaEligible(item,at)&&(at!==1||item.l===1)});
  }
 }
 if(ownsRunicCrafter(pc))for(let at=4;at<=pc.level;at+=2){
  const key=RUNIC_CRAFTER+'#property-'+at;
  pools.push({key,source:'Runic Crafter (level '+at+')',count:1,chosen:pc.grantedFormulas?.[key]??[],eligible:item=>propertyRune(item)&&item.ra==='common'&&item.l<=at});
 }
 for(const g of GRANTS){
  if(!g.pools||!ownsGrantRow(pc,g))continue;
  // An alchemist's book was written with Alchemical Crafting's four formulas in it.
  if(g.feat===ALCHEMICAL_CRAFTING&&pc.formulaBook?.length)continue;
  for(const spec of g.pools){
   if(spec.craftingRank&&(pc.skills?.crafting?.profRank??0)<spec.craftingRank)continue;
   const step=spec.perEvenLevelFrom?2:1,from=spec.perEvenLevelFrom??spec.perLevelFrom;
   const levels=from===undefined?[undefined]:Array.from({length:Math.max(0,Math.floor((pc.level-from)/step)+1)},(_,i)=>from+i*step);
   for(const at of levels){
    const key=g.feat+'#'+spec.id+(at===undefined?'':'-'+at);
    const min=at!==undefined&&spec.exactLevel?at:spec.level,max=at??spec.maxLevel??spec.level;
    pools.push({key,source:g.name,count:spec.count,chosen:pc.grantedFormulas?.[key]??[],allowUncommon:spec.allowUncommon,eligible:item=>['ORC','OGL'].includes(item.license)&&(item.ra==='common'||spec.allowUncommon===true&&item.ra==='uncommon')&&
     (spec.traits??[]).every(t=>item.t.includes(t))&&(!spec.anyTraits||spec.anyTraits.some(t=>item.t.includes(t)))&&
     (min===undefined||item.l>=min)&&(max===undefined||item.l<=max)});
   }
  }
 }
 return pools;
}
/** Formula picks the character's grants still allow. */
export const openFormulaChoices=(pc:CharacterSheet)=>formulaGrantPools(pc).reduce((n,p)=>n+Math.max(0,p.count-p.chosen.length),0);
export function grantedFormulaOptions(pc:CharacterSheet,pool:FormulaPool){
 const seen=new Set<string>(),name=(i:EquipmentRecord)=>pool.byFamily?formulaFamily(i.n):i.n;
 return searchEquipment({commonOnly:!pool.allowUncommon,maxLevel:20}).filter(i=>pool.eligible(i)&&!knowsFormula(pc,i))
  .sort((a,b)=>a.l-b.l||a.n.localeCompare(b.n)).filter(i=>!seen.has(name(i))&&!!seen.add(name(i)));
}
/** Add one formula to a grant the character owns. No cost and no formula book needed. */
export function addGrantedFormula(pc:CharacterSheet,key:string,sourceId:string):{ok:true;character:CharacterSheet}|{ok:false;reason:string}{
 const pool=formulaGrantPools(pc).find(p=>p.key===key),item=lookupEquipment(sourceId);
 if(!pool||pool.chosen.length>=pool.count)return {ok:false,reason:'No formula choice left for that feat.'};
 if(!item||!pool.eligible(item)||knowsFormula(pc,item))return {ok:false,reason:'That formula does not fit this grant or is already known.'};
 return {ok:true,character:{...pc,grantedFormulas:{...pc.grantedFormulas,[key]:[...pool.chosen,sourceId]}}};
}
/** Formulas picked at creation or level-up, by grant. A pick whose grant was changed away is dropped. */
export function withFormulaChoices(pc:CharacterSheet,choices:FormulaChoices|undefined):CharacterSheet{
 for(const [key,ids] of Object.entries(choices??{}))for(const id of ids){const added=addGrantedFormula(pc,key,id);if(added.ok)pc=added.character;}
 return pc;
}
export type FormulaChoices=Record<string,string[]>;
/** Record one formula chosen between sessions. */
export function chooseGrantedFormula(c:CampaignState,pcId:string,key:string,sourceId:string):FormulaPurchase{
 const pc=c.roster.find(p=>p.id===pcId);
 if(c.activeSessionId)return {ok:false,reason:'Choose formulas between sessions.'};
 if(!pc||!c.activePartyIds.includes(pcId))return {ok:false,reason:'Choose an active party member.'};
 const added=addGrantedFormula(pc,key,sourceId);
 return added.ok?{ok:true,campaign:{...c,roster:c.roster.map(p=>p.id===pc.id?added.character:p)}}:added;
}
const mundane=new Set(['weapon','armor','shield','ammo','equipment','backpack']);
const nonMundane=new Set(['magical','alchemical','arcane','divine','occult','primal','invested','precious','artifact']);
/** Formulas a merchant sells: common published items the Craft activity can make. */
function sellable(item:EquipmentRecord){
 return ['ORC','OGL'].includes(item.license)&&item.ra==='common'&&formulaPriceCopper(item.l)!==undefined&&
  (mundane.has(item.type)&&item.t.every(t=>!nonMundane.has(t))||!!reviewedCraftConsumable(item,'craft-preview'));
}
export type FormulaOffer={sourceId:string;name:string;level:number;priceCopper:number;memorized:boolean};
export function formulaChoices(pc:CharacterSheet,partyLevel:number):FormulaOffer[]{
 const seen=new Set<string>();
 return searchEquipment({commonOnly:true,maxLevel:merchantLevelCap(partyLevel)})
  .filter(item=>(sellable(item)||memorizesRuneFormula(pc,item)&&formulaPriceCopper(item.l)!==undefined)&&!knowsFormula(pc,item)&&!seen.has(item.n)&&!!seen.add(item.n))
  .map(item=>({sourceId:item.id,name:item.n,level:item.l,priceCopper:formulaPriceCopper(item.l)!,memorized:memorizesRuneFormula(pc,item)}))
  .sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name));
}
export type FormulaPurchase={ok:true;campaign:CampaignState}|{ok:false;reason:string};
/** Buy a common formula from the treasury; Runic Crafter memorizes eligible rune formulas. */
export function buyFormula(c:CampaignState,pcId:string,sourceId:string,partyLevel:number,timestamp:string):FormulaPurchase{
 const pc=c.roster.find(p=>p.id===pcId);
 if(c.activeSessionId)return {ok:false,reason:'Formulas are bought between sessions.'};
 if(!pc||!c.activePartyIds.includes(pcId))return {ok:false,reason:'Choose an active party member.'};
 const offer=formulaChoices(pc,partyLevel).find(o=>o.sourceId===sourceId);
 if(!offer)return {ok:false,reason:'That formula is not for sale or is already known.'};
 if(!offer.memorized&&formulaBookUsed(pc)>=formulaBookCapacity(pc))return {ok:false,reason:pc.name+' needs a formula book with room for another formula.'};
 const balance=merchantCopper(c.treasuryGp??24);
 if(balance===undefined||balance<offer.priceCopper)return {ok:false,reason:'Insufficient treasury funds.'};
 const id='formula-'+pc.id+'-'+sourceId+'-'+timestamp;
 if(c.downtimeLog?.some(l=>l.id===id))return {ok:false,reason:'Purchase already recorded.'};
 const entry:DowntimeActivityRecord={id,timestamp,afterSessionNumber:c.completedSessions.length,characterId:pc.id,characterName:pc.name,activityType:'lodge_purchase',
  summary:pc.name+' bought the formula for '+offer.name+(offer.memorized?' and memorized it.':' and copied it into a formula book (1 hour).'),goldDeltaGp:-offer.priceCopper/100};
 return {ok:true,campaign:{...c,treasuryGp:(balance-offer.priceCopper)/100,downtimeLog:[...(c.downtimeLog??[]),entry],
  roster:c.roster.map(p=>p.id===pc.id?{...p,knownFormulas:[...(p.knownFormulas??[]),sourceId]}:p)}};
}
