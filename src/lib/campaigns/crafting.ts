import {ancestryDowntimeModifiers} from '../ancestryCombatPassives';
import {acupunctureModifiers} from './acupuncture';
import type {CampaignState,CharacterSheet,DowntimeActivityRecord,ProficiencyRank} from '../../types/pf2e';
import {lookupEquipment,searchEquipment,type EquipmentRecord} from '../equipmentCompendium';
import {isReplacedAdventuringGear} from '../../data/campaigns/adventurersKit';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {canParticipate,challengeModifier,sessionSkillModifiers} from './challengeChecks';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {getLevelDC} from '../pf2eRules';
import {merchantCopper} from './merchantAccounting';
import {specialtyCraftingChoice,loreIdentity} from '../rules/exploration/skillTrainingFeats';
import {ownsActionSource} from '../rules/exploration/authoredSkillActions';
import {receiveItem} from '../inventoryTransfer';
import {reviewedCraftConsumable} from './craftConsumables';
import {resolveCraftTask} from '../rules/exploration/craft';
import {knowsFormula} from './formulas';
import {stackModifiers} from '../rules/resolution/modifiers';
import {explorationSkillModifier} from '../rules/exploration/untrainedImprovisation';
import {checkedDie,resolveCheck,type DieRoller} from '../rules/resolution/checks';
import {earnIncomeDailyGp} from '../rules/exploration/earnIncome';
import {ownsEfficientAlchemy} from '../alchemistClass';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';

// Ordinary mundane equipment, reviewed consumable stock, and what Magical Crafting, Snare
// Crafting, Tattoo Artist and Graft Technician add (craftFeat). Scrolls, wands, staves and
// items with special crafting requirements are not made here.
const mundaneTypes=new Set(['weapon','armor','shield','ammo','equipment','backpack']);
const excluded=new Set(['magical','alchemical','arcane','divine','occult','primal','invested','precious','artifact']);
// Medical Researcher: source-pinned, nonmagical medical supplies already supported by Craft.
// No medicine substitution for bombs, magical potions, ordinary mutagens or unrelated tools.
const medicalResearcherSource='feats:6GO3dtFJnsNnSwWz';
const medicalTools=new Set(['equipment:s1vB3HdXjMigYAnY','equipment:SGkOHFyBbzWdBk8D']);
const medicalDoses=new Set([
 'equipment:hDLbR56Id2OtU318','equipment:TZUskLT7yvP7N2co', // Elixirs of Life
 'equipment:ktjFOp3U0wQD9t0Z','equipment:UqinuuCWePTYGhVO', // Antidote, Antiplague
 'equipment:zA2UPGE9RYwlLPZJ','equipment:RM7WoJYfd2edlNZ8', // Soothing Tonics
 'equipment:2Vd9v0TvEXdVyMTP','equipment:8g2U2PMC0lkPZEvq', // Affliction Suppressant, Blood Booster
 'equipment:V35j3JEJMUbuJZNX','equipment:7D6ENmL3mRfUOMwf', // Numbing Tonics
]);
function medicalCraftRank(pc:CharacterSheet,item:EquipmentRecord):ProficiencyRank|undefined{
 const rank=pc.skills?.medicine?.profRank;
 if(rank===undefined||![2,4,6,8].includes(rank)||!ownsActionSource(pc,medicalResearcherSource)||item.t.includes('magical'))return;
 return medicalTools.has(item.id)||medicalDoses.has(item.id)&&!!reviewedCraftConsumable(item,'medical-craft-preview')?rank:undefined;
}
const MAGICAL_CRAFTING='feats:xWY5omyIcILNR7y1',SNARE_CRAFTING='feats:DMetdzt1VJL2Y62i',TATTOO_ARTIST='feats:z0HX5L7bOOrKi0dD',GRAFT_TECHNICIAN='feats:9OaF7Lkrtvusg5AA';
const magicTraits=new Set(['magical','arcane','divine','occult','primal']);
/** What each needs in its making that downtime has no way to supply: a casting, a creature's remains, another item. */
const needsMore=(item:EquipmentRecord)=>{const asks=/craft requirements?\W*([^.]*)/i.exec(item.d)?.[1];return asks!==undefined&&!/^you are an expert in crafting$/i.test(asks.trim());};
const scribed=new Set(['scroll','wand','staff','cursed','artifact','precious','intelligent']);
type CraftFeat='magic'|'snare'|'tattoo'|'graft';
/** The feat this item takes to make, when it is one that the shop could also deliver. */
function craftFeat(item:EquipmentRecord):CraftFeat|undefined{
 if(!['weapon','armor','shield','equipment','backpack','consumable'].includes(item.type)||needsMore(item)||item.t.some(t=>scribed.has(t)))return;
 const t=new Set(item.t);
 return t.has('alchemical')?undefined:t.has('graft')?'graft':t.has('tattoo')?'tattoo':t.has('snare')?'snare':item.t.some(x=>magicTraits.has(x))?'magic':undefined;
}
/** Higher items take a better craftsman: master from 9th level, legendary from 16th. */
const skilledEnough=(item:EquipmentRecord,rank:number)=>rank>=(item.l>=16?8:item.l>=9?6:2);
const wields=new WeakMap<CharacterSheet,Map<string,boolean>>();
/** A weapon or suit is only worth making when its maker could take it from the vault. */
function usable(pc:CharacterSheet,item:EquipmentRecord):boolean{
 if(item.type!=='weapon'&&item.type!=='armor'||!Array.isArray(pc.equipment))return true;
 const known=wields.get(pc)??new Map<string,boolean>();wields.set(pc,known);
 const found=known.get(item.id)??receiveItem(pc,{id:'craft-preview',name:item.n,gpValue:item.priceGp??0,description:'',originSession:0,equipmentSourceId:item.id,quantity:1}).ok;
 known.set(item.id,found);
 return found;
}
function craftsByFeat(pc:CharacterSheet,item:EquipmentRecord):boolean{
 const kind=craftFeat(item),rank=pc.skills?.crafting?.profRank??0;
 return kind==='graft'?ownsActionSource(pc,GRAFT_TECHNICIAN,3)&&(pc.skills?.medicine?.profRank??0)>=4&&skilledEnough(item,pc.skills.medicine.profRank)&&knowsFormula(pc,item):
  kind!==undefined&&skilledEnough(item,rank)&&(kind==='tattoo'?ownsActionSource(pc,TATTOO_ARTIST,2):kind==='snare'?ownsActionSource(pc,SNARE_CRAFTING):rank>=4&&ownsActionSource(pc,MAGICAL_CRAFTING,2));
}
function craftable(item:EquipmentRecord|undefined,pc:CharacterSheet):item is EquipmentRecord{
 const rank=pc.skills?.crafting?.profRank??0;
 if(!item||isReplacedAdventuringGear(item.n)||!['ORC','OGL'].includes(item.license)||item.ra!=='common'||item.l>pc.level||(![2,4,6,8].includes(rank)&&medicalCraftRank(pc,item)===undefined&&craftFeat(item)!=='graft')||
  !Number.isSafeInteger(item.pricePer)||item.pricePer<1||item.priceGp===undefined||(merchantCopper(item.priceGp)??0)<=0)return false;
 const dose=reviewedCraftConsumable(item,'craft-preview');
 if(dose)return item.t.includes('alchemical')?ownsActionSource(pc,'feats:is3Oz9wt11lNq62K'):
  rank>=4&&ownsActionSource(pc,'feats:xWY5omyIcILNR7y1',2);
 if(craftFeat(item))return craftsByFeat(pc,item)&&usable(pc,item);
 return mundaneTypes.has(item.type)&&(item.l===0||medicalTools.has(item.id))&&item.t.every(t=>!excluded.has(t));
}
export function craftingChoices(pc:CharacterSheet){
 const seen=new Set<string>();
 return searchEquipment({commonOnly:true,maxLevel:pc.level}).filter(item=>craftable(item,pc)&&!seen.has(item.n)&&!!seen.add(item.n))
   .sort((a,b)=>a.n.localeCompare(b.n));
}
// Improvise Tool's explicit published formula-equivalent list. The common
// Craft admission above still controls which kinds of goods can be created.
const improvisedFormulaSources=new Set([
 'equipment:7fSnvJ2xoSfa6JXD','equipment:Ti4gWILk69LPxKuU','equipment:wob6DB1FFdWs0mbp',
 'equipment:44F1mfJei4GY8f2X','equipment:3tOyV4VZEZhwnAMO','equipment:UlIxxLm71UdRgCFE',
 'equipment:ML0GR2cIEdMn2hoD','equipment:5j5KyZsGOfbrJNUZ','equipment:oX39xqMLVB8kNrY0',
 'equipment:fyYnQf1NAx9fWFaS','equipment:ccsgob2TZ7WqTrp7','equipment:Sw7MBLASN3xK4Y44',
 'equipment:wrpI5z7iWB8XvflQ','equipment:Zr4PwTEuBLE30kkn','equipment:8Jdw4yAzWYylGePS',
]);
export function craftSetupDays(pc:CharacterSheet,item:EquipmentRecord):1|2{
 return craftable(item,pc)&&(knowsFormula(pc,item)||improvisedFormulaSources.has(item.id)&&ownsActionSource(pc,'feats:3HChkcD1IRqv4DbA'))?1:2;
}
// Reviewed unambiguous material/specialty pairs from the pinned equipment
// descriptions. Mixed-material and unreviewed goods remain undecided by GM.
const specialtySource='feats:QLeMH5mQgh28sa5o';
const specialties:Readonly<Record<string,string>>={
 'equipment:4tIVTg9wj56RrveA':'leatherworking',
 'equipment:AnwzlOs0njF9Jqnr':'leatherworking',
 'equipment:Kd1WUWQnhagZGzjQ':'leatherworking',
 'equipment:Kf4eJEXnFPuAsseP':'blacksmithing',
 'equipment:MPcM4Wt6KmWE2kGL':'blacksmithing',
 'equipment:7fSnvJ2xoSfa6JXD':'blacksmithing',
 'equipment:Yr9yCuJiAlFh3QEB':'blacksmithing',
 'equipment:dDIPA1WE9ESF67EB':'tailoring',
 'equipment:ilbLQNy6TbBPW7sQ':'tailoring',
 'equipment:eH9QuNtPi5BkeKO7':'tailoring',
 'equipment:ezVp13Uw8cWW08Da':'woodworking',
 'equipment:1k3AsSW7lpU0kEpY':'blacksmithing',
 'equipment:3RUL5Oief3hdyUNU':'blacksmithing',
 'equipment:Ix2vicchE79d6Cl3':'blacksmithing',
 'equipment:IyBL38UtL4MDN6b5':'blacksmithing',
 'equipment:MKSeXwUm56c15MZa':'blacksmithing',
 'equipment:Mv2I6M70bagbaBPn':'blacksmithing',
 'equipment:XnD9zqlwRFFK1ltc':'blacksmithing',
 'equipment:dfum7DpOEkwxwTsT':'blacksmithing',
 'equipment:dgXjUcaoQDAY6ZpO':'blacksmithing',
 'equipment:lbAZmrRnV7OZvuol':'blacksmithing',
 'equipment:nSO0Z662LkkLfa2u':'blacksmithing',
 'equipment:ssDxSpQTYORoeCFA':'blacksmithing',
 'equipment:tOhoGvmCMw4JpWcS':'blacksmithing',
 'equipment:f1gwoTkf3Nn0v3PN':'leatherworking',
 'equipment:wx7WY6YGvgMphDL1':'leatherworking',
 'equipment:xIMLqveIz3DOZbRT':'leatherworking',
 'equipment:IGgK7NAdfyAPm8V0':'tailoring',
 'equipment:yiU4osCo6ql28r6M':'tailoring',
 'equipment:zBYEU9E7034ENCmh':'tailoring',
 'equipment:OdVDPN9vIpu3Zud3':'woodworking',
 'equipment:hIgqLgH3YcLZBeoT':'woodworking',
 'equipment:plplsXJsqrdqNQVI':'woodworking',
 'equipment:Hg7btiITMu6Zf2EU':'pottery',
 'equipment:oCLYbeDKhhv7yEzK':'weaving',
 'equipment:qCEOZ6109Yo34tRx':'bookmaking',
 'equipment:w4Hd6nunVVqw3GWj':'bookmaking',
};
/** Only a recorded choice on the same exact acquired feat qualifies. No
 * material guesses from names, and no bonus to Repair or Earn Income. */
function projectSpecialty(pc:CharacterSheet,item:EquipmentRecord){
 const specialty=reviewedCraftConsumable(item,'craft-preview')&&item.t.includes('alchemical')?'alchemy':specialties[item.id];
 return specialty&&pc.feats?.some(feat=>ownsActionSource({...pc,feats:[feat]},specialtySource)&&specialtyCraftingChoice(feat.name,feat.extra)===specialty)?specialty:undefined;
}
export function craftProjectDegrees(pc:CharacterSheet,item:EquipmentRecord,skill:'crafting'|'medicine'):import('../rules/resolution/checks').DegreeAdjustment[]{
 const source='feats:PiUe3tpv7UVtnfvS';
 return skill==='crafting'&&craftable(item,pc)&&(pc.skills?.crafting?.profRank??0)>=6&&projectSpecialty(pc,item)&&ownsLowLevelSource(pc,source,7,'Skill')?[{source,from:'success',to:'criticalSuccess'}]:[];
}
function ordinaryCraftProjectModifier(pc:CharacterSheet,item:EquipmentRecord){
 const kit=ownedToolkit([pc],'craft');
 const ordinary=toolkitCheckModifier(pc,'crafting',kit);
 const rank=pc.skills?.crafting?.profRank??0,specialty=projectSpecialty(pc,item);
 if(!craftable(item,pc))return ordinary;
 const candidates=sessionSkillModifiers(pc,'crafting'),extra:import('../rules/resolution/modifiers').NumericModifier[]=[...acupunctureModifiers(pc),...ancestryDowntimeModifiers(pc)];
 if(specialty&&rank>=2)
  extra.push({source:specialtySource,type:'circumstance',value:rank>=6?2:1});
 const dose=reviewedCraftConsumable(item,'craft-preview');
 if(dose&&(dose.category==='elixir'||dose.category==='potion')&&ownsActionSource(pc,'feats:1Eceqc6zbMj2x0q9')){
  const relevantRank=Math.max(rank,...(pc.lores??[]).filter(l=>['alcohol','cooking'].includes(loreIdentity(l.name))).map(l=>l.profRank));
  if(relevantRank>=2)extra.push({source:'feats:1Eceqc6zbMj2x0q9',type:'circumstance',value:relevantRank>=6?2:1});
 }
 if(craftFeat(item)==='tattoo')extra.push({source:TATTOO_ARTIST,type:'circumstance',value:rank>=6?2:1});
 // The actual admitted project supplies its item traits. Rebuild a single
 // stack from the unprojected skill base; do not add the goggles to an
 // already projected toolkit/item subtotal.
 if(pc.passiveItemBase==='pathbuilder-skill-perception-v1')return explorationSkillModifier(pc,'crafting','craft',{itemTraits:item.t,extra:[...candidates,...extra,...(kit?.bonus?[{source:kit.sourceId,type:'item' as const,value:kit.bonus}]:[])]});
 return ordinary+stackModifiers([...candidates,...extra]).total-stackModifiers(candidates).total;
}
/** Choose the legal statistic for the same Craft transaction, without mixing skill-specific bonuses.
 * Ordinary Crafting wins ties; a higher Medicine modifier is selected only for reviewed medical projects.
 */
export function craftProjectStatistic(pc:CharacterSheet,item:EquipmentRecord):{skill:'crafting'|'medicine';rank:ProficiencyRank;modifier:number}{
 const rank=pc.skills?.crafting?.profRank??0,ordinary=ordinaryCraftProjectModifier(pc,item);
 // A graft is set into its host with Medicine, whatever the Crafting modifier.
 if(craftFeat(item)==='graft'&&craftable(item,pc)){
  const hands=pc.skills.medicine.profRank;
  return {skill:'medicine',rank:hands,modifier:challengeModifier(pc,'medicine')+stackModifiers([{source:GRAFT_TECHNICIAN,type:'circumstance',value:hands>=6?2:1},...acupunctureModifiers(pc),...ancestryDowntimeModifiers(pc)]).total};
 }
 const medicineRank=craftable(item,pc)?medicalCraftRank(pc,item):undefined;
 if(medicineRank!==undefined){
  const modifier=challengeModifier(pc,'medicine')+stackModifiers([...acupunctureModifiers(pc),...ancestryDowntimeModifiers(pc)]).total;
  if(Number.isSafeInteger(modifier)&&(![2,4,6,8].includes(rank)||modifier>ordinary))return {skill:'medicine',rank:medicineRank,modifier};
 }
 return {skill:'crafting',rank,modifier:ordinary};
}
export function craftProjectModifier(pc:CharacterSheet,item:EquipmentRecord){return craftProjectStatistic(pc,item).modifier;}
/** Consumables are crafted in batches of up to four identical doses. Mundane gear retains its published lot. */
export function craftBatchLimit(item:EquipmentRecord,pc?:CharacterSheet):number{
 return reviewedCraftConsumable(item,'craft-preview')?(pc&&item.t.includes('alchemical')&&ownsEfficientAlchemy(pc)?8:4):item.type==='consumable'&&item.pricePer===1?4:1;
}
const communalSource='feats:lUXVmSFJbaPos5pY';
const ownsCommunal=(pc:CharacterSheet)=>(pc.skills?.crafting?.profRank??0)>=4&&ownsLowLevelSource(pc,communalSource,2,'Skill');
/** Ordinary Crafting is always relevant. Other GM-selected skills remain manual. */
export function communalCraftingHelpers(c:CampaignState,leader:CharacterSheet,days:number){
 return c.roster.filter(p=>p.id!==leader.id&&c.activePartyIds.includes(p.id)&&canParticipate(p)&&
  (ownsCommunal(leader)||ownsCommunal(p))&&[2,4,6,8].includes(p.skills?.crafting?.profRank??0)&&getDowntimeBudget(c,p).remaining>=days);
}
type CraftHelper={actorId:string;expectedUsed:number;natural:number};
export interface CraftingPlan {helpers?:CraftHelper[];quantity?:number;campaignId:string;sessionNumber:number;actorId:string;sourceId:string;requestedDays:number;expectedUsed:number;natural:number;timestamp:string}
function context(c:CampaignState,pcId:string,sourceId:string,days:number,quantity=1){
 const pc=c.roster.find(p=>p.id===pcId),item=lookupEquipment(sourceId);
 if(c.activeSessionId||!c.activePartyIds.includes(pcId)||!pc||!canParticipate(pc)||!craftable(item,pc)||!Number.isSafeInteger(days)||days<craftSetupDays(pc,item))return;
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>craftBatchLimit(item,pc))return;
 const budget=getDowntimeBudget(c,pc),unitCopper=merchantCopper(item.priceGp!)!,priceCopper=unitCopper*quantity,balance=merchantCopper(c.treasuryGp??24);
 if(!Number.isSafeInteger(priceCopper))return;
 // Lodge workshop access is provided by this campaign downtime activity.
 // Require a full-price reserve so an already rolled success can always finish.
 if(!budget.sessionNumber||days>budget.remaining||balance===undefined||balance<priceCopper)return;
 const statistic=craftProjectStatistic(pc,item);
 const task={priceCopper,itemLevel:item.l,actorLevel:pc.level,rank:statistic.rank,
  modifier:statistic.modifier,dc:getLevelDC(item.l),requestedDays:days,setupDays:craftSetupDays(pc,item),degreeAdjustments:craftProjectDegrees(pc,item,statistic.skill)};
 if(!Number.isSafeInteger(task.modifier))return;
 return {pc,item,budget,task,balance,statistic};
}
export function prepareCraftingProject(c:CampaignState,pcId:string,sourceId:string,days:number,roll:DieRoller,timestamp:string,quantity=1,helperIds:readonly string[]=[]):CraftingPlan|undefined{
 const found=context(c,pcId,sourceId,days,quantity);
 if(!found)return;
 const choices=communalCraftingHelpers(c,found.pc,days);
 if(new Set(helperIds).size!==helperIds.length||helperIds.some(id=>!choices.some(p=>p.id===id)))return;
 const result=resolveCraftTask(found.task,roll);
 const helpers=helperIds.map(id=>({actorId:id,expectedUsed:getDowntimeBudget(c,choices.find(p=>p.id===id)!).used,natural:checkedDie(roll,20)}));
 return {helpers,campaignId:c.id,sessionNumber:found.budget.sessionNumber,actorId:pcId,sourceId,requestedDays:days,expectedUsed:found.budget.used,natural:result.natural,timestamp,quantity};
}
export function settleCraftingProject(c:CampaignState,plan:CraftingPlan):CampaignState{
 if(plan.campaignId!==c.id||!Number.isSafeInteger(plan.natural)||plan.natural<1||plan.natural>20)return c;
 const found=context(c,plan.actorId,plan.sourceId,plan.requestedDays,plan.quantity??1);
 if(!found||found.budget.used!==plan.expectedUsed||found.budget.sessionNumber!==plan.sessionNumber)return c;
 const {pc,item,budget,balance}=found;
 const helpers=plan.helpers??[],choices=communalCraftingHelpers(c,pc,plan.requestedDays);
 if(new Set(helpers.map(h=>h.actorId)).size!==helpers.length)return c;
 let helperDailyCopper=0;
 const participants: {actor:CharacterSheet;expectedUsed:number;total:number;degree:string}[]=[];
 for(const h of helpers){
  const actor=choices.find(p=>p.id===h.actorId);
  if(!actor||getDowntimeBudget(c,actor).used!==h.expectedUsed||!Number.isSafeInteger(h.natural)||h.natural<1||h.natural>20)return c;
  const rank=actor.skills.crafting.profRank,modifier=toolkitCheckModifier(actor,'crafting',ownedToolkit([actor],'craft'));
  if(!Number.isSafeInteger(modifier)||!Number.isSafeInteger(actor.level)||actor.level<1||actor.level>20)return c;
  const check=resolveCheck({baseModifier:modifier,dc:found.task.dc},()=>h.natural);
  helperDailyCopper+=Math.round(100*earnIncomeDailyGp(actor.level-1,rank,check.degree));
  participants.push({actor,expectedUsed:h.expectedUsed,total:check.total,degree:check.degree});
 }
 const result=resolveCraftTask({...found.task,helperDailyCopper},()=>plan.natural);
 const id='craft-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used;
 if(c.vaultItems?.some(v=>v.id===id)||c.downtimeLog?.some(r=>r.id===id))return c;
 const quantity=item.pricePer*(plan.quantity??1);
 const lotName=item.n+(quantity>1?' (lot of '+quantity+')':'');
 const summary=pc.name+' crafted '+lotName+(found.statistic.skill==='medicine'?' (Medicine)':'')+': '+result.total+' vs DC '+result.dc+' ('+result.degree+'). '+(result.completed?'Completed for '+result.costCopper/100+' gp; item assigned in the vault.':'No item completed; '+result.costCopper/100+' gp materials lost.');
 const entry:DowntimeActivityRecord={id,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,
  activityType:'downtime_project',projectKind:'Crafting',daysSpent:result.daysSpent,summary};
 let settled=settleDowntimeActivity(c,entry,budget.used);
 if(settled===c)return c;
 // All helpers spend the entire actual project duration. No partial debits
 // survive a stale reservation or a failed transaction.
 for(const h of participants){
  const helpEntry:DowntimeActivityRecord={id:id+'-helper-'+h.actor.id,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,
   characterId:h.actor.id,characterName:h.actor.name,activityType:'downtime_project',projectKind:'Crafting',daysSpent:result.daysSpent,
   summary:h.actor.name+' helped '+pc.name+' craft '+lotName+': '+h.total+' vs DC '+result.dc+' ('+h.degree+').'};
  const next=settleDowntimeActivity(settled,helpEntry,h.expectedUsed);
  if(next===settled)return c;
  settled=next;
 }
 return {...settled,treasuryGp:(balance-result.costCopper)/100,
  vaultItems:result.completed?[...(c.vaultItems??[]),{id,name:lotName,gpValue:found.task.priceCopper/100,description:item.d,originSession:budget.sessionNumber,
   assignedToPcId:pc.id,equipmentSourceId:item.id,quantity,isConsumable:!!reviewedCraftConsumable(item,'craft-preview')}]:c.vaultItems,
  downtimeLog:(settled.downtimeLog??[]).map(r=>r.id===id?{...r,goldDeltaGp:-result.costCopper/100}:r)};
}
