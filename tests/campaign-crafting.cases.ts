import { strict as assert } from 'node:assert';
import {getDowntimeBudget} from '../src/lib/campaignDowntime';
import type {CharacterSheet,CampaignState} from '../src/types/pf2e';
const campaign={completedSessions:[{sessionNumber:4}],sessions:[{sessionNumber:4,downtimeDays:12}]} as CampaignState;
import {resolveCraftTask} from '../src/lib/rules/exploration/craft';
import {craftingChoices,craftSetupDays,prepareCraftingProject,settleCraftingProject} from '../src/lib/campaigns/crafting';
const craftTask={priceCopper:1000,itemLevel:0,actorLevel:5,rank:4 as const,modifier:10,dc:14,requestedDays:6};
assert.equal(resolveCraftTask(craftTask,()=>7).costCopper,600);
assert.equal(resolveCraftTask(craftTask,()=>20).costCopper,500);
assert.equal(resolveCraftTask({...craftTask,modifier:0},()=>1).costCopper,50);
assert.equal(resolveCraftTask({...craftTask,modifier:0},()=>1).daysSpent,2);
const crafter={id:'crafter',name:'Crafter',level:5,currentHp:20,skills:{crafting:{profRank:4,modifier:12}},feats:[]} as unknown as CharacterSheet;
const craftCampaign={...campaign,id:'craft-test',activeSessionId:null,activePartyIds:[crafter.id],roster:[crafter],treasuryGp:1000,vaultItems:[],downtimeLog:[]} as CampaignState;
const mundane=craftingChoices(crafter)[0];
assert.ok(mundane);
const craftPlan=prepareCraftingProject(craftCampaign,crafter.id,mundane.id,2,()=>20,'2026-12-09')!;
assert.ok(craftPlan);
const crafted=settleCraftingProject(craftCampaign,craftPlan);
assert.equal(crafted.vaultItems?.[0].equipmentSourceId,mundane.id);
assert.equal(crafted.treasuryGp,1000-mundane.priceGp!);
assert.equal(getDowntimeBudget(crafted,crafted.roster[0]).remaining,10);
assert.equal(settleCraftingProject(crafted,craftPlan),crafted);
assert.equal(prepareCraftingProject({...craftCampaign,treasuryGp:0},crafter.id,mundane.id,2,()=>{throw Error('unfunded roll');},'2026-12-09'),undefined);

// Actual expedition gear uses the existing native Craft transaction, not a separate grant.
import {ownedToolkit,toolkitCheckModifier} from '../src/lib/equipmentToolkits';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
const gearChoices=craftingChoices(crafter);
for(const id of ['equipment:3lgwjrFEsQVKzhh7','equipment:4tIVTg9wj56RrveA','equipment:MPcM4Wt6KmWE2kGL']){
 const gear=gearChoices.find(g=>g.id===id)!;assert.ok(gear,id);
 const plan=prepareCraftingProject(craftCampaign,crafter.id,id,2,()=>20,'2026-12-10')!;
 assert.ok(plan);
 const next=settleCraftingProject(craftCampaign,plan);
 assert.equal(next.vaultItems?.[0].equipmentSourceId,id);
 assert.equal(next.vaultItems?.[0].quantity,gear.pricePer);
 assert.equal(next.treasuryGp,1000-gear.priceGp!);
}
assert.equal(gearChoices.some(g=>g.id==='equipment:2req0jGaxz8hScdB'),false);
const tools='Artisan\'s Toolkit (Sterling)',toolSource='equipment:0QgniSjpzksm5riV';
const toolOwner={...crafter,source:'builder',attributes:{int:3,str:0},skills:{crafting:{profRank:4,modifier:12}},equipment:[tools],equipmentSourceIds:{[tools]:toolSource},weapons:[],consumables:[]} as unknown as CharacterSheet;
const kit=ownedToolkit([toolOwner],'craft');assert.equal(kit?.sourceId,toolSource);assert.equal(kit?.bonus,1);
assert.equal(toolkitCheckModifier(toolOwner,'crafting',kit),13);
const lost={...toolOwner,inventory:ensureCharacterInventory(toolOwner).map(i=>({...i,carryState:'dropped' as const}))};
assert.equal(ownedToolkit([lost],'craft'),undefined);
assert.equal(toolkitCheckModifier(lost,'crafting',ownedToolkit([lost],'craft')),12);

// Formula-equivalent tool crafting uses the same time/cost/ownership transaction.
const improvised={...crafter,feats:[{id:'feats:3HChkcD1IRqv4DbA',name:'Improvise Tool',level:1,publishedFeatSourceId:'feats:3HChkcD1IRqv4DbA'}]} as CharacterSheet;
// Incidental rope and bedroll are now represented by the campaign kit. Exercise the same formula paths with separately supported gear.
for(const id of ['equipment:fyYnQf1NAx9fWFaS','equipment:fagzYdmfYyMQ6J77']){
 assert.equal(gearChoices.some(g=>g.id===id),false);
 assert.equal(prepareCraftingProject(craftCampaign,crafter.id,id,2,()=>{throw Error('retired component rolled');},'2026-12-10'),undefined);
}
const improvisedIds=['equipment:7fSnvJ2xoSfa6JXD','equipment:Ti4gWILk69LPxKuU','equipment:wob6DB1FFdWs0mbp','equipment:44F1mfJei4GY8f2X','equipment:3tOyV4VZEZhwnAMO','equipment:UlIxxLm71UdRgCFE','equipment:ML0GR2cIEdMn2hoD','equipment:5j5KyZsGOfbrJNUZ','equipment:oX39xqMLVB8kNrY0','equipment:ccsgob2TZ7WqTrp7','equipment:Sw7MBLASN3xK4Y44','equipment:wrpI5z7iWB8XvflQ','equipment:Zr4PwTEuBLE30kkn','equipment:8Jdw4yAzWYylGePS'];
const rope=gearChoices.find(g=>improvisedIds.includes(g.id)&&g.type==='equipment')!;
const bedroll=gearChoices.find(g=>g.id==='equipment:3lgwjrFEsQVKzhh7')!;
assert.ok(rope&&bedroll);
assert.equal(craftSetupDays(improvised,rope),1);
assert.equal(craftSetupDays(improvised,bedroll),2);
assert.equal(craftSetupDays(crafter,rope),2);
assert.equal(prepareCraftingProject(craftCampaign,crafter.id,rope.id,1,()=>20,'2026-12-10'),undefined);
const improvisedCampaign={...craftCampaign,roster:[improvised]};
const quickPlan=prepareCraftingProject(improvisedCampaign,improvised.id,rope.id,1,()=>20,'2026-12-10')!;
assert.ok(quickPlan);
const quickCraft=settleCraftingProject(improvisedCampaign,quickPlan);
assert.equal(quickCraft.vaultItems?.[0].equipmentSourceId,rope.id);
assert.equal(getDowntimeBudget(quickCraft,quickCraft.roster[0]).remaining,11);
assert.equal(quickCraft.treasuryGp,1000-rope.priceGp!);
assert.equal(prepareCraftingProject(improvisedCampaign,improvised.id,bedroll.id,1,()=>20,'2026-12-10'),undefined);

import {craftProjectModifier} from '../src/lib/campaigns/crafting';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {getLevelDC} from '../src/lib/pf2eRules';
const leather=gearChoices.find(g=>g.id==='equipment:4tIVTg9wj56RrveA')!;
const chain=gearChoices.find(g=>g.id==='equipment:MPcM4Wt6KmWE2kGL')!;
assert.ok(leather);assert.ok(chain);
const specialty=classifyImportedFeat('Specialty Crafting','Skill',1,'Leatherworking');
assert.equal(specialty.publishedFeatSourceId,'feats:QLeMH5mQgh28sa5o');
const leatherworker={...crafter,level:1,skills:{...crafter.skills,crafting:{profRank:2 as const,modifier:4}},feats:[specialty]};
assert.equal(craftProjectModifier(leatherworker,leather),5);
assert.equal(craftProjectModifier(leatherworker,chain),4);
assert.equal(craftProjectModifier(leatherworker,rope),4);
assert.equal(craftProjectModifier({...leatherworker,feats:[{...specialty,extra:undefined}]},leather),4);
assert.equal(craftProjectModifier({...leatherworker,feats:[{...specialty,publishedFeatSourceId:'invalid',sourceLink:undefined}]},leather),4);
const master={...leatherworker,level:7,skills:{...leatherworker.skills,crafting:{profRank:6 as const,modifier:13}}};
assert.equal(craftProjectModifier(master,leather),15);
const ordinaryCrafter={...leatherworker,feats:[]};
const exactRoll=getLevelDC(0)-5;
for(const actor of [leatherworker,ordinaryCrafter]){
 const c={...craftCampaign,roster:[actor]};
 const plan=prepareCraftingProject(c,actor.id,leather.id,2,()=>exactRoll,'2026-12-11')!;
 assert.ok(plan);
 const settled=settleCraftingProject(c,plan);
 assert.equal(settled.vaultItems?.some(v=>v.equipmentSourceId===leather.id)??false,actor.feats.length>0);
 assert.equal(getDowntimeBudget(settled,settled.roster[0]).remaining,10);
}

const additionalSpecialtyCases=[
 ['blacksmithing','equipment:1k3AsSW7lpU0kEpY'],
 ['blacksmithing','equipment:MKSeXwUm56c15MZa'],
 ['blacksmithing','equipment:dfum7DpOEkwxwTsT'],
 ['leatherworking','equipment:wx7WY6YGvgMphDL1'],
 ['tailoring','equipment:zBYEU9E7034ENCmh'],
 ['woodworking','equipment:OdVDPN9vIpu3Zud3'],
 ['woodworking','equipment:hIgqLgH3YcLZBeoT'],
 ['pottery','equipment:Hg7btiITMu6Zf2EU'],
 ['weaving','equipment:oCLYbeDKhhv7yEzK'],
 ['bookmaking','equipment:qCEOZ6109Yo34tRx'],
 ['bookmaking','equipment:w4Hd6nunVVqw3GWj'],
] as const;
for(const [specialtyName,sourceId] of additionalSpecialtyCases){
 const item=craftingChoices(leatherworker).find(g=>g.id===sourceId)!;
 assert.ok(item,sourceId);
 const owner={...leatherworker,feats:[classifyImportedFeat('Specialty Crafting','Skill',1,specialtyName)]};
 assert.equal(craftProjectModifier(owner,item),5,sourceId);
 assert.equal(craftProjectModifier({...owner,feats:[]},item),4,sourceId);
 const c={...craftCampaign,roster:[owner]};
 const plan=prepareCraftingProject(c,owner.id,sourceId,2,()=>exactRoll,'2026-12-11')!;
 assert.ok(plan,sourceId);
 const settled=settleCraftingProject(c,plan);
 assert.equal(settled.vaultItems?.[0].equipmentSourceId,sourceId);
 assert.equal(settled.vaultItems?.[0].quantity,item.pricePer);
}
// The source describes Morningstar as a mixed-material example: do not
// invent a full Woodworking bonus. The exact item remains craftable.
const mixed=craftingChoices(leatherworker).find(g=>g.id==='equipment:5fu6dCtqhdBnHNqh')!;
assert.ok(mixed);
assert.equal(craftProjectModifier({...leatherworker,feats:[classifyImportedFeat('Specialty Crafting','Skill',1,'woodworking')]},mixed),4);

// Common consumables use real Craft checks, treasury and vault ownership.
import {claimCampaignVaultItem} from '../src/lib/campaignMerchantTransactions';
import {reviewedCraftConsumable} from '../src/lib/campaigns/craftConsumables';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
const alchemical=classifyImportedFeat('Alchemical Crafting','Skill',1);
const magical=classifyImportedFeat('Magical Crafting','Skill',2);
const seasoned=classifyImportedFeat('Seasoned','Skill',1);
const doseCrafter={...crafter,consumables:[],feats:[alchemical,magical,seasoned]};
const potion=lookupEquipment('equipment:2RuepCemJhrpKKao')!;
const life=lookupEquipment('equipment:hDLbR56Id2OtU318')!;
const bomb=lookupEquipment('equipment:yd3kEK21YknZLlcT')!;
const unaquired=new Set(craftingChoices({...doseCrafter,feats:[]}).map(x=>x.id));
for(const item of [potion,life,bomb])assert.equal(unaquired.has(item.id),false);
assert.equal(craftingChoices({...doseCrafter,skills:{...doseCrafter.skills,crafting:{profRank:2,modifier:12}}} as CharacterSheet).some(x=>x.id===potion.id),false);
assert.equal(craftingChoices({...doseCrafter,level:1,feats:[alchemical]}).some(x=>x.id==='equipment:TZUskLT7yvP7N2co'),false);
assert.equal(craftProjectModifier(doseCrafter,life),13);
assert.equal(craftProjectModifier(doseCrafter,potion),13);
assert.equal(craftProjectModifier(doseCrafter,bomb),12);
const doseChoices=craftingChoices(doseCrafter).filter(x=>!!reviewedCraftConsumable(x,'probe'));
assert.ok(doseChoices.length>=35);
for(const item of doseChoices){
 const c={...craftCampaign,roster:[doseCrafter]};
 const plan=prepareCraftingProject(c,doseCrafter.id,item.id,2,()=>20,'2026-12-11');
 assert.ok(plan,item.id);
 const settled=settleCraftingProject(c,plan);
 const lot=settled.vaultItems?.[0];assert.ok(lot,item.id);
 assert.equal(lot.equipmentSourceId,item.id);assert.equal(lot.isConsumable,true);
 assert.equal(settled.treasuryGp,1000-item.priceGp!);
 const claimed=claimCampaignVaultItem(settled,lot.id,doseCrafter.id);
 assert.ok(claimed.ok,item.id);if(!claimed.ok)continue;
 const acquired=claimed.campaign.roster[0].consumables[0];
 assert.equal(acquired.equipmentSourceId,item.id);assert.equal(acquired.quantity,1);
 assert.equal(acquired.infused,undefined);
 assert.equal(claimCampaignVaultItem(claimed.campaign,lot.id,doseCrafter.id).ok,false);
}

// Batch crafting: one check, full batch price, exact quantity and one claim.
const batchCampaign={...craftCampaign,roster:[doseCrafter]};
const batchPlan=prepareCraftingProject(batchCampaign,doseCrafter.id,life.id,2,()=>20,'2026-12-11',4)!;
assert.ok(batchPlan);
const batchDone=settleCraftingProject(batchCampaign,batchPlan);
const batchLot=batchDone.vaultItems![0];
assert.equal(batchLot.quantity,4);
assert.equal(batchLot.gpValue,life.priceGp!*4);
assert.equal(batchDone.treasuryGp,1000-life.priceGp!*4);
assert.equal(getDowntimeBudget(batchDone,batchDone.roster[0]).remaining,10);
const batchClaim=claimCampaignVaultItem(batchDone,batchLot.id,doseCrafter.id);
assert.ok(batchClaim.ok);
if(batchClaim.ok)assert.equal(batchClaim.campaign.roster[0].consumables[0].quantity,4);
for(const quantity of [0,5,1.5,NaN])assert.equal(prepareCraftingProject(batchCampaign,doseCrafter.id,life.id,2,()=>{throw Error('invalid quantity rolled');},'2026-12-11',quantity),undefined);
assert.equal(prepareCraftingProject(batchCampaign,doseCrafter.id,rope.id,2,()=>20,'2026-12-11',2),undefined);
assert.equal(prepareCraftingProject({...batchCampaign,treasuryGp:life.priceGp!},doseCrafter.id,life.id,2,()=>{throw Error('unfunded batch rolled');},'2026-12-11',4),undefined);

// Specialty Crafting (alchemy) now covers admitted alchemical projects and stacks normally with Seasoned.
const alchemySpecialist={...doseCrafter,feats:[alchemical,magical,classifyImportedFeat('Specialty Crafting','Skill',1,'Alchemy')]};
assert.equal(craftProjectModifier(alchemySpecialist,life),craftProjectModifier({...alchemySpecialist,feats:[alchemical,magical]},life)+1);
assert.equal(craftProjectModifier(alchemySpecialist,potion),craftProjectModifier({...alchemySpecialist,feats:[alchemical,magical]},potion));
assert.equal(craftProjectModifier({...alchemySpecialist,feats:[...alchemySpecialist.feats,seasoned]},life),craftProjectModifier(alchemySpecialist,life));
assert.equal(craftProjectModifier(alchemySpecialist,bomb),craftProjectModifier({...alchemySpecialist,feats:[alchemical,magical]},bomb)+1);

// Medical Researcher substitutes the actual Medicine statistic only for admitted medical supplies.
import {craftProjectStatistic} from '../src/lib/campaigns/crafting';
const researcherFeat=classifyImportedFeat('Medical Researcher','Skill',1);
assert.equal(researcherFeat.publishedFeatSourceId,'feats:6GO3dtFJnsNnSwWz');
const researcher={...doseCrafter,skills:{...doseCrafter.skills,medicine:{profRank:4 as const,modifier:15}},feats:[alchemical,magical,researcherFeat]};
assert.deepEqual(craftProjectStatistic(researcher,life),{skill:'medicine',rank:4,modifier:15});
assert.equal(craftProjectStatistic(researcher,bomb).skill,'crafting');
assert.equal(craftProjectStatistic(researcher,potion).skill,'crafting');
assert.equal(craftProjectStatistic({...researcher,feats:[alchemical]},life).skill,'crafting');
const medicineOnly={...researcher,skills:{...researcher.skills,crafting:{profRank:0 as const,modifier:0}},feats:[researcherFeat]};
const healerKit=craftingChoices(medicineOnly).find(x=>x.id==='equipment:s1vB3HdXjMigYAnY')!;
assert.ok(healerKit);
assert.equal(craftingChoices(medicineOnly).some(x=>x.id===life.id),false); // Alchemical Crafting remains required.
const medicineCampaign={...craftCampaign,roster:[medicineOnly]};
const medPlan=prepareCraftingProject(medicineCampaign,medicineOnly.id,healerKit.id,2,()=>10,'2026-12-11')!;
assert.ok(medPlan);
const medDone=settleCraftingProject(medicineCampaign,medPlan);
assert.equal(medDone.vaultItems?.[0].equipmentSourceId,healerKit.id);
assert.equal(medDone.treasuryGp,1000-healerKit.priceGp!);
assert.match(medDone.downtimeLog![0].summary,/Medicine/);
assert.equal(craftingChoices({...medicineOnly,feats:[]}).some(x=>x.id===healerKit.id),false);

// Known formulas: none by default; bought into an owned formula book; Craft setup drops to 1 day.
import {buyFormula,formulaChoices,formulaPriceCopper,knowsFormula,FORMULA_BOOK_ID,BASIC_CRAFTERS_BOOK_ID} from '../src/lib/campaigns/formulas';
import {merchantStock} from '../src/lib/merchantStock';
const shelf=merchantStock('craft-test',5,5);
assert.ok(shelf.some(i=>i.id===FORMULA_BOOK_ID)&&shelf.some(i=>i.id===BASIC_CRAFTERS_BOOK_ID));
assert.equal(formulaPriceCopper(0),50);assert.equal(formulaPriceCopper(5),800);
const bedrollItem=bedroll as Parameters<typeof knowsFormula>[1];
assert.equal(knowsFormula(crafter,bedrollItem),false);
assert.equal(buyFormula(craftCampaign,crafter.id,bedroll.id,5,'t1').ok,false);// no formula book
const book='Formula Book (Blank)';
const scholar={...crafter,equipment:[book],equipmentSourceIds:{[book]:FORMULA_BOOK_ID},weapons:[],consumables:[]} as unknown as CharacterSheet;
assert.ok(formulaChoices(scholar,5).some(o=>o.sourceId===bedroll.id));
const bought=buyFormula({...craftCampaign,roster:[scholar]},scholar.id,bedroll.id,5,'t1');
assert.ok(bought.ok);
const learned=bought.campaign.roster[0];
assert.deepEqual(learned.knownFormulas,[bedroll.id]);
assert.equal(bought.campaign.treasuryGp,1000-0.5);
assert.equal(craftSetupDays(learned,bedrollItem),1);
assert.equal(formulaChoices(learned,5).some(o=>o.sourceId===bedroll.id),false);
assert.equal(buyFormula(bought.campaign,scholar.id,bedroll.id,5,'t2').ok,false);// already known
const quick=prepareCraftingProject(bought.campaign,scholar.id,bedroll.id,1,()=>20,'2026-12-13');
assert.ok(quick);
// A carried Basic Crafter's Book holds every level-0 common Player Core formula.
const basic='Basic Crafter\'s Book';
const apprentice={...crafter,equipment:[basic],equipmentSourceIds:{[basic]:BASIC_CRAFTERS_BOOK_ID},weapons:[],consumables:[]} as unknown as CharacterSheet;
assert.equal(knowsFormula(apprentice,bedrollItem),bedrollItem.src==='Pathfinder Player Core');

// Feat-granted formulas: chosen once per pool, free, no formula book; automatic grants need no choice.
import {chooseGrantedFormula,formulaGrantPools,grantedFormulaOptions,withFormulaChoices} from '../src/lib/campaigns/formulas';
const feat=(id:string,name:string,level=1)=>({id,name,level,publishedFeatSourceId:id});
assert.equal(formulaGrantPools(crafter).length,0);
const alchemist={...crafter,feats:[feat('feats:is3Oz9wt11lNq62K','Alchemical Crafting')]} as CharacterSheet;
const [alchPool]=formulaGrantPools(alchemist);
assert.equal(alchPool.count,4);
const alchOptions=grantedFormulaOptions(alchemist,alchPool);
assert.ok(alchOptions.length>=4&&alchOptions.every(i=>i.l===1&&i.t.includes('alchemical')));
let grantCampaign={...craftCampaign,roster:[alchemist]} as CampaignState;
for(const item of alchOptions.slice(0,4)){const r=chooseGrantedFormula(grantCampaign,alchemist.id,alchPool.key,item.id);assert.ok(r.ok);grantCampaign=r.campaign;}
assert.equal(chooseGrantedFormula(grantCampaign,alchemist.id,alchPool.key,alchOptions[4].id).ok,false);// pool spent
assert.equal(knowsFormula(grantCampaign.roster[0],alchOptions[0]),true);
assert.equal(chooseGrantedFormula({...craftCampaign,roster:[alchemist]},alchemist.id,alchPool.key,bedroll.id).ok,false);// wrong kind
// Cauldron adds a pool at every even level from 4; Snare Setter grants Snare Crafting's pool.
const witch={...crafter,level:6,feats:[feat('feats:zUtdBd3IbM7UX0AD','Cauldron')]} as CharacterSheet;
assert.deepEqual(formulaGrantPools(witch).map(p=>p.key.split('#')[1]),['base','level-4','level-6']);
const kobold={...crafter,feats:[feat('feats:eMmdBpbMrpIuGowo','Snare Setter')]} as CharacterSheet;
assert.equal(formulaGrantPools(kobold)[0]?.source,'Snare Crafting');
// Talisman Dabbler knows every common talisman of its level or lower.
const dabbler={...crafter,feats:[feat('feats:1t5479E6bdvFs4E7','Talisman Dabbler Dedication',2)]} as CharacterSheet;
const talisman=grantedFormulaOptions(alchemist,{key:'t',source:'t',count:1,chosen:[],eligible:i=>i.t.includes('talisman')&&i.l===1})[0];
assert.ok(talisman);assert.equal(knowsFormula(dabbler,talisman),true);assert.equal(knowsFormula(crafter,talisman),false);
assert.equal(knowsFormula({...crafter,level:20,feats:[feat('feats:zOK6IFSz3DIBRjEw','Craft Philosopher\'s Stone',20)]} as CharacterSheet,lookupEquipment('equipment:Fv97oB3iEIFAyzTu')!),true);

// One known list: class formula book, bought and feat-granted alchemical formulas all feed Quick/Advanced Alchemy and Craft.
import {knownAlchemicalFormulas,advancedAlchemyOptions,formulaFamily} from '../src/lib/alchemistClass';
import {applyPf2eLevelUpDraft,planAutomaticPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
const fireLesser=searchEquipmentForTest('Alchemist\'s Fire (Lesser)'),frost=searchEquipmentForTest('Frost Vial (Lesser)');
function searchEquipmentForTest(n:string){const r=lookupEquipmentByNameForTest(n);assert.ok(r,n);return r!;}
function lookupEquipmentByNameForTest(n:string){return craftingChoicesPool().find(r=>r.n===n);}
function craftingChoicesPool(){return grantedFormulaOptions(alchemist,{key:'x',source:'x',count:1,chosen:[],eligible:i=>i.t.includes('alchemical')});}
const unified={...crafter,className:'Alchemist',attributes:{int:4},formulaBook:['Acid Flask'],knownFormulas:[fireLesser.id],grantedFormulas:{'feats:is3Oz9wt11lNq62K#base':[frost.id]}} as unknown as CharacterSheet;
assert.deepEqual(knownAlchemicalFormulas(unified),['Acid Flask','Frost Vial','Alchemist\'s Fire']);
assert.ok(advancedAlchemyOptions(unified).includes('Alchemist\'s Fire'));
const acid=grantedFormulaOptions(crafter,{key:'x',source:'x',count:1,chosen:[],eligible:i=>i.n==='Acid Flask (Lesser)'})[0];
assert.ok(acid);assert.equal(knowsFormula(unified,acid),true);

// Alchemist Goggles: native Craft transaction with actual item traits,
// investment and a single typed item stack. No bomb Strike automation here.
import {setWornItemRule,resolveWornItemModifier} from '../src/lib/rules/imports/wornItemModifiers';
for(const [id,value] of [["equipment:7JVgLiNTAs4clEW8",1],["equipment:8XZqdeZStFAM4XnH",2],["equipment:bnmfBLXOBd3ah6GK",3]] as const){
 const source=lookupEquipment(id)!;assert.ok(source,id);
 const sheet={...doseCrafter,source:'builder',equipment:[source.n],weapons:[],consumables:[],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[],feats:[alchemical,magical]} as CharacterSheet;
 const active=setWornItemRule(sheet,id,true);
 assert.equal(craftProjectModifier(active,life),craftProjectModifier(sheet,life)+value,id);
 assert.equal(craftProjectModifier(active,bomb),craftProjectModifier(sheet,bomb)+value,id);
 assert.equal(craftProjectModifier(active,potion),craftProjectModifier(sheet,potion),id);
 assert.equal(craftProjectModifier(active,rope),craftProjectModifier(sheet,rope),id);
 assert.equal(craftProjectModifier({...active,equipment:[]},life),craftProjectModifier(sheet,life),id);
 assert.equal(craftProjectModifier({...active,wornItemRules:[{sourceId:id,invested:false}]},life),craftProjectModifier(sheet,life),id);
 const equippedTools={...active,equipment:[source.n,tools],equipmentSourceIds:{[tools]:toolSource}};
 assert.equal(craftProjectModifier(equippedTools,life),craftProjectModifier(sheet,life)+value,id+' nonstacking tool');
 assert.equal(resolveWornItemModifier(active,'crafting',12).total,12,id+' no unscoped bonus');
 const c={...craftCampaign,roster:[active]};
 const plan=prepareCraftingProject(c,active.id,life.id,2,()=>20,'2026-12-13')!;
 assert.ok(plan,id);
 assert.equal(settleCraftingProject(c,plan).vaultItems?.[0].equipmentSourceId,life.id,id);
}

import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {ownsRunicCrafter,runicCrafterAutomaticFormulas} from '../src/lib/campaigns/formulas';
{
 const rune=(id:string)=>{const item=lookupEquipment('equipment:'+id);assert.ok(item,id);return item!;};
 const potency=rune('DKWuJb2rSgiotOG7'),striking=rune('DxCuJKynlnMQZHgp'),reinforcing=rune('x9SNVpAAnXKJeoqp'),armor=rune('Ro3g2JpJXrKXVyEr'),resilient=rune('eSjQgsl3pYkirOwk'),ghost=rune('JQdwHECogcTzdd8R'),shifting=rune('roeYtwlIe65BPMJ1');
 for(const level of [1,2,4,5,6,8]){
  const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Runesmith',level));
  assert.equal(ownsRunicCrafter(pc),level>=2);
  for(const item of [potency,striking,reinforcing,armor,resilient]){
   assert.equal(knowsFormula(pc,item),level>=Math.max(2,item.l),item.n);
   assert.equal(runicCrafterAutomaticFormulas(pc).includes(item.id),level>=Math.max(2,item.l));
  }
  assert.equal(knowsFormula({...pc,feats:[]},potency),false);
  assert.equal(knowsFormula({...pc,className:'Fighter'},potency),false);
  const pools=formulaGrantPools(pc).filter(p=>p.key.startsWith('class-features:SQSq8uyENctclqew#'));
  assert.equal(pools.length,Math.max(0,Math.floor((level-2)/2)));
  if(level>=4){
   const first=pools[0];
   assert.ok(first.eligible(ghost));assert.equal(first.eligible(potency),false);assert.equal(first.eligible(reinforcing),false);assert.equal(first.eligible(shifting),false);
   const c={...craftCampaign,roster:[pc],activePartyIds:[pc.id]};
   const grant=chooseGrantedFormula(c,pc.id,first.key,ghost.id);
   assert.ok(grant.ok);if(grant.ok){assert.equal(knowsFormula(grant.campaign.roster[0],ghost),true);assert.equal(grant.campaign.treasuryGp,c.treasuryGp);assert.equal(chooseGrantedFormula(grant.campaign,pc.id,first.key,'equipment:qlunQzfnzPQpMG6U').ok,false);}
  }
 }
}

// Reconfigure uses one day even on a failed check, retains the armor item,
// and replaces the actual owned modification only on success.
import {innovationReconfigureChoices} from '../src/lib/campaigns/inventorReconfigure';
import {planDowntimeProject} from '../src/lib/campaigns/downtimeProjects';
import {ownedArmorInnovation} from '../src/lib/rules/integration/inventorArmorInnovation';
{
 const draft=createRecommendedDraft('Inventor',3);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:'Armor Innovation — Power Suit (Harmonic Oscillator; replaces starting armor)'}:c)});
 const original=ownedArmorInnovation(sheet);assert.ok(original);
 const choice=innovationReconfigureChoices(sheet).find(m=>m.name==='Speed Boosters');assert.ok(choice);
 assert.ok(!innovationReconfigureChoices(sheet).some(m=>m.name==='Subtle Dampeners'));
 const c={...craftCampaign,roster:[sheet],activePartyIds:[sheet.id]};
 const apply=planDowntimeProject(c,sheet.id,'Reconfigure Innovation',1,choice.sourceId,()=>20,'2026-12-13');assert.ok(apply);
 const next=apply(c);assert.notEqual(next,c);
 assert.equal(getDowntimeBudget(next,next.roster[0]).remaining,11);
 assert.equal(ownedArmorInnovation(next.roster[0])?.id,original.id);
 assert.ok(next.roster[0].feats.some(f=>f.publishedFeatSourceId===choice.sourceId));
 assert.ok(!next.roster[0].feats.some(f=>f.name==='Harmonic Oscillator'));
 assert.equal(apply(next),next);
 const fail=planDowntimeProject(c,sheet.id,'Reconfigure Innovation',1,choice.sourceId,()=>1,'2026-12-13');assert.ok(fail);
 const failed=fail(c);assert.equal(getDowntimeBudget(failed,failed.roster[0]).remaining,11);
 assert.deepEqual(failed.roster[0].feats,sheet.feats);
 assert.equal(planDowntimeProject(c,sheet.id,'Reconfigure Innovation',1,'invalid',()=>{throw Error('illegal selection rolled');},'2026-12-13'),undefined);
}

// Weapon Reconfigure removes only the old projected traits and retains the
// exact physical weapon, attack statistics, rune state and inventory.
import {projectWeaponInnovation,DYNAMIC_WEIGHTING,ENTANGLING_FORM} from '../src/lib/rules/integration/inventorInnovation';
{
 const draft=createRecommendedDraft('Inventor',3);
 const sheet=buildCharacterSheetFromDraft({...draft,primaryWeaponId:'longsword',secondaryWeaponId:'mace',taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:'Weapon Innovation — primary melee weapon (Entangling Form)'}:c)});
 const binding=projectWeaponInnovation(sheet);assert.ok(binding);assert.equal(binding.modification,ENTANGLING_FORM);
 const choice=innovationReconfigureChoices(sheet).find(m=>m.sourceId===JSON.stringify([DYNAMIC_WEIGHTING,'bludgeoning']));assert.ok(choice);
 const c={...craftCampaign,roster:[sheet],activePartyIds:[sheet.id]};
 const apply=planDowntimeProject(c,sheet.id,'Reconfigure Innovation',1,choice.sourceId,()=>20,'2026-12-13');assert.ok(apply);
 const next=apply(c),reconfigured=next.roster[0],newBinding=projectWeaponInnovation(reconfigured);assert.ok(newBinding);
 assert.equal(newBinding.itemId,binding.itemId);assert.equal(newBinding.weaponId,binding.weaponId);assert.equal(newBinding.modification,DYNAMIC_WEIGHTING);
 const old=sheet.weapons.find(w=>w.id===binding.weaponId)!,weapon=reconfigured.weapons.find(w=>w.id===binding.weaponId)!;
 assert.deepEqual(weapon.traits,['Versatile P','Versatile B','Two-Hand d10']);
 assert.deepEqual({...weapon,traits:old.traits},old);
 assert.deepEqual(reconfigured.inventory,sheet.inventory);
 assert.equal(getDowntimeBudget(next,reconfigured).remaining,11);
 assert.equal(apply(next),next);
 const failure=planDowntimeProject(c,sheet.id,'Reconfigure Innovation',1,choice.sourceId,()=>1,'2026-12-13');assert.ok(failure);
 const failed=failure(c);assert.deepEqual(failed.roster[0].weapons,sheet.weapons);assert.deepEqual(failed.roster[0].weaponInnovation,binding);
 assert.equal(getDowntimeBudget(failed,failed.roster[0]).remaining,11);
}

// Construct Reconfigure retains independent vitality and owner identity while
// rebuilding the modification-dependent profile from the same native factory.
import {CONSTRUCT_INNOVATION,ownedPrototype,constructChoiceOptions} from '../src/lib/rules/integration/constructCompanion';
{
 const old=constructChoiceOptions.find(o=>o.extra==='Medium:piercing:accelerated-mobility')!;
 const projectile=constructChoiceOptions.find(o=>o.extra==='Medium:piercing:projectile-launcher-b')!;
 const draft=createRecommendedDraft('Inventor',3);
 const built=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:old.label}:c)});
 const prototype=built.companions?.find(comp=>ownedPrototype(built,comp));assert.ok(prototype);
 const damaged={...prototype,currentHp:prototype.maxHp-7,portraitUrl:'custom-construct-art',companionSpriteOverride:true,constructBreakage:{sparking:0,breakRounds:[4]},constructVitalityAtSeconds:0};
 const sheet={...built,companions:built.companions?.map(comp=>comp.id===prototype.id?damaged:comp)};
 const choices=innovationReconfigureChoices(sheet);assert.equal(choices.length,6);
 const key=JSON.stringify([CONSTRUCT_INNOVATION,projectile.extra]);assert.ok(choices.some(o=>o.sourceId===key));
 assert.ok(!choices.some(o=>o.sourceId===JSON.stringify([CONSTRUCT_INNOVATION,'Small:piercing:projectile-launcher-b'])));
 const c={...craftCampaign,roster:[sheet],activePartyIds:[sheet.id]};
 const apply=planDowntimeProject(c,sheet.id,'Reconfigure Innovation',1,key,()=>20,'2026-12-13');assert.ok(apply);
 const next=apply(c),owner=next.roster[0],comp=owner.companions?.find(x=>x.id===prototype.id);assert.ok(comp);
 assert.ok(ownedPrototype(owner,comp));assert.equal(comp.speedFt,25);assert.equal(comp.weapons.length,3);assert.equal(comp.weapons[2].damageType,'bludgeoning');
 assert.equal(comp.maxHp,damaged.maxHp);assert.equal(comp.currentHp,damaged.currentHp);assert.equal(comp.portraitUrl,damaged.portraitUrl);assert.deepEqual(comp.constructBreakage,damaged.constructBreakage);assert.equal(comp.constructVitalityAtSeconds,0);
 assert.equal(getDowntimeBudget(next,owner).remaining,11);assert.equal(apply(next),next);
 const failed=planDowntimeProject(c,sheet.id,'Reconfigure Innovation',1,key,()=>1,'2026-12-13');assert.ok(failed);
 const failure=failed(c);assert.deepEqual(failure.roster[0].companions,sheet.companions);assert.deepEqual(failure.roster[0].feats,sheet.feats);assert.equal(getDowntimeBudget(failure,failure.roster[0]).remaining,11);
 const destroyed={...sheet,companions:sheet.companions?.map(x=>x.id===prototype.id?{...x,currentHp:0,constructDestroyed:true}:x)};assert.deepEqual(innovationReconfigureChoices(destroyed),[]);
}


// Inventor (skill feat) researches a formula through the native Craft task.
import {inventionChoices,prepareInvention,settleInvention} from '../src/lib/campaigns/inventFormula';
import {planDowntimeProject as planFormulaProject} from '../src/lib/campaigns/downtimeProjects';
const inventorFeat={...classifyImportedFeat('Inventor','Skill',2),publishedFeatSourceId:'feats:XR95taODq1sq82Du'};
const researcherInventor={...scholar,feats:[inventorFeat]};
const researchCampaign={...craftCampaign,roster:[researcherInventor]};
assert.ok(inventionChoices(researcherInventor).some(o=>o.sourceId===bedroll.id));
assert.equal(inventionChoices({...researcherInventor,feats:[]}).length,0);
assert.equal(inventionChoices({...researcherInventor,equipment:[],equipmentSourceIds:{}}).length,0);
assert.equal(inventionChoices(researcherInventor).some(o=>o.sourceId===life.id||o.sourceId===potion.id),false);
assert.ok(inventionChoices({...researcherInventor,feats:[inventorFeat,alchemical,magical]}).some(o=>o.sourceId===life.id));
const inventionPlan=planFormulaProject(researchCampaign,researcherInventor.id,'Invent Formula',5,bedroll.id,()=>20,'2026-12-13')!;
assert.ok(inventionPlan);
const invented=inventionPlan(researchCampaign);
assert.equal(invented.treasuryGp,999.75);
assert.equal(getDowntimeBudget(invented,invented.roster[0]).used,3);
assert.ok(knowsFormula(invented.roster[0],bedrollItem));
assert.equal(craftSetupDays(invented.roster[0],bedrollItem),1);
assert.equal(invented.vaultItems?.length,0);
assert.equal(inventionPlan(invented),invented);
const failedResearch=prepareInvention(researchCampaign,researcherInventor.id,bedroll.id,2,()=>1,'2026-12-13')!;
const failedInvention=settleInvention(researchCampaign,failedResearch);
assert.equal(knowsFormula(failedInvention.roster[0],bedrollItem),false);
assert.equal(getDowntimeBudget(failedInvention,failedInvention.roster[0]).used,2);
assert.equal(prepareInvention({...researchCampaign,treasuryGp:0},researcherInventor.id,bedroll.id,2,()=>{throw Error('unfunded');},'2026-12-13'),undefined);

import './runic-crafter-purchases.cases';

{
 const specialist=(className:string,name:string,source:string,rank:4|6|8)=>({...crafter,className,level:15,skills:{...crafter.skills,crafting:{...crafter.skills.crafting,profRank:rank}},feats:[{...classifyImportedFeat(name,'Class',4),publishedFeatSourceId:source}]}) as CharacterSheet;
 for(const rank of [4,6,8] as const){
  const gadget=specialist('Inventor','Gadget Specialist','feats:DQN7YC7s7T0pL6Aa',rank);
  const pools=formulaGrantPools(gadget).filter(p=>p.source==='Gadget Specialist');
  assert.equal(pools.reduce((n,p)=>n+p.count,0),rank/2*3-3);
  assert.equal(formulaGrantPools({...gadget,className:'Fighter'}).length,0);
  const ranger=specialist('Ranger','Snare Specialist','feats:0haS0qXR9xTYKoTG',rank);
  assert.equal(formulaGrantPools(ranger).length,0);
  const snare={...ranger,feats:[...ranger.feats,{...classifyImportedFeat('Snare Crafting','Skill',1),publishedFeatSourceId:'feats:DMetdzt1VJL2Y62i'}]};
  assert.equal(formulaGrantPools(snare).filter(p=>p.source==='Snare Specialist').reduce((n,p)=>n+p.count,0),rank/2*3-3);
 }
 const thaum={...crafter,className:'Thaumaturge',level:4,feats:[{...classifyImportedFeat('Talisman Esoterica','Class',2),publishedFeatSourceId:'feats:ygCLN0brunmBYtJR'}]} as CharacterSheet;
 const common=searchEquipment({commonOnly:true,maxLevel:4}).find(i=>i.src==='Pathfinder GM Core'&&i.t.includes('talisman')&&i.rm);
 assert.ok(common);assert.ok(knowsFormula(thaum,common));assert.equal(knowsFormula({...thaum,feats:[]},common),false);
 assert.equal(knowsFormula(thaum,{...common,l:5}),false);
 assert.equal(knowsFormula(thaum,{...common,ra:'uncommon'}),false);
}

import {searchEquipment} from '../src/lib/equipmentCompendium';

// Communal Crafting: the actual project initiator or helper owns the feat;
// both spend the project duration, and only the leader determines completion.
const communalFeat=classifyImportedFeat('Communal Crafting','Skill',2);
assert.equal(communalFeat.publishedFeatSourceId,'feats:lUXVmSFJbaPos5pY');
const communalLead={...crafter,level:2,skills:{...crafter.skills,crafting:{profRank:4 as const,modifier:6}},feats:[communalFeat]};
const communalHelper={...communalLead,id:'helper',name:'Helper',feats:[]};
const communalCampaign={...craftCampaign,roster:[communalLead,communalHelper],activePartyIds:[communalLead.id,communalHelper.id]};
const soloPlan=prepareCraftingProject(communalCampaign,communalLead.id,chain.id,3,()=>12,'2026-12-19')!;
const helpDice=[12,20];
const helpPlan=prepareCraftingProject(communalCampaign,communalLead.id,chain.id,3,()=>helpDice.shift()!,'2026-12-19',1,[communalHelper.id])!;
assert.ok(helpPlan);
const helpDone=settleCraftingProject(communalCampaign,helpPlan);
assert.equal(helpDone.vaultItems?.length,1);
assert.ok(helpDone.treasuryGp!>settleCraftingProject(communalCampaign,soloPlan).treasuryGp!);
assert.equal(getDowntimeBudget(helpDone,helpDone.roster[0]).used,3);
assert.equal(getDowntimeBudget(helpDone,helpDone.roster[1]).used,3);
assert.equal(settleCraftingProject(helpDone,helpPlan),helpDone);
const staleHelp={...communalCampaign,roster:[communalLead,{...communalHelper,downtimeUsage:{sessionNumber:4,days:1}}]};
assert.equal(settleCraftingProject(staleHelp,helpPlan),staleHelp);
const noFeat={...communalCampaign,roster:[{...communalLead,feats:[]},communalHelper]};
assert.equal(prepareCraftingProject(noFeat,communalLead.id,chain.id,3,()=>{throw Error('unowned helper rolled');},'2026-12-19',1,[communalHelper.id]),undefined);
const helperOwns={...communalCampaign,roster:[{...communalLead,feats:[]},{...communalHelper,feats:[communalFeat]}]};
assert.ok(prepareCraftingProject(helperOwns,communalLead.id,chain.id,3,()=>12,'2026-12-19',1,[communalHelper.id]));
const failDice=[1,20];
const failedHelp=settleCraftingProject(communalCampaign,prepareCraftingProject(communalCampaign,communalLead.id,chain.id,3,()=>failDice.shift()!,'2026-12-19',1,[communalHelper.id])!);
assert.equal(failedHelp.vaultItems?.length,0);
assert.equal(getDowntimeBudget(failedHelp,failedHelp.roster[1]).used,2);

// Owned Efficient Alchemy doubles legal alchemical batches, not ordinary gear or magical potions.
import {craftBatchLimit} from '../src/lib/campaigns/crafting';
import {advancedAlchemyCapacity} from '../src/lib/alchemistClass';
{
 const efficient=classifyImportedFeat('Efficient Alchemy (Alchemist)','Class',4);
 const alchemist={...doseCrafter,className:'Alchemist',level:4,attributes:{...doseCrafter.attributes,int:4},feats:[...doseCrafter.feats,efficient]} as CharacterSheet;
 const c={...batchCampaign,roster:[alchemist]};
 assert.equal(advancedAlchemyCapacity(alchemist),10);
 assert.equal(advancedAlchemyCapacity({...alchemist,feats:doseCrafter.feats}),8);
 assert.equal(craftBatchLimit(life,alchemist),8);
 assert.equal(craftBatchLimit(potion,alchemist),4);
 assert.equal(craftBatchLimit(rope,alchemist),1);
 const plan=prepareCraftingProject(c,alchemist.id,life.id,2,()=>20,'2026-12-25',8)!;
 assert.ok(plan);
 const done=settleCraftingProject(c,plan);
 assert.equal(done.vaultItems?.[0].quantity,8);
 assert.equal(done.treasuryGp,1000-life.priceGp!*8);
 const single=prepareCraftingProject(c,alchemist.id,life.id,2,()=>20,'2026-12-25',1)!;
 assert.equal(getDowntimeBudget(done,alchemist).remaining,getDowntimeBudget(settleCraftingProject(c,single),alchemist).remaining);
 for(const invalid of [{...alchemist,level:3},{...alchemist,className:'Fighter'},{...alchemist,feats:[{...efficient,publishedFeatSourceId:'feats:wrong'}]}]){
  assert.equal(craftBatchLimit(life,invalid),4);
  assert.equal(prepareCraftingProject({...c,roster:[invalid]},invalid.id,life.id,2,()=>{throw Error('illegal batch rolled')},'2026-12-25',8),undefined);
 }
}

// Formulas are chosen at creation and level-up, not only in the lodge.
{
 const draft=(className:string,level=1,extra={})=>({...createRecommendedDraft(className,level),name:'Tess',...extra});
 const newAlchemist=buildCharacterSheetFromDraft(draft('Alchemist'));
 assert.equal(formulaGrantPools(newAlchemist).length,0,'the starting book already holds the Alchemical Crafting formulas');
 assert.equal(formulaGrantPools(buildCharacterSheetFromDraft(draft('Alchemist',4))).length,0,'a book written at level 4 covers levels 1 to 4');
 const second={...newAlchemist,level:2} as CharacterSheet;
 const [book,...rest]=formulaGrantPools(second);
 assert.equal(rest.length,0);assert.equal(book.count,2);assert.equal(book.chosen.length,0);
 const offered=grantedFormulaOptions(second,book);
 assert.ok(offered.length>2&&offered.every(i=>i.l<=2&&i.ra==='common'&&i.t.includes('alchemical')));
 assert.equal(new Set(offered.map(i=>formulaFamily(i.n))).size,offered.length,'one entry for each item, not each type');
 const learned=withFormulaChoices(second,{[book.key]:offered.slice(0,3).map(i=>i.id),'feats:none#base':[offered[3].id]});
 assert.deepEqual(learned.grantedFormulas,{[book.key]:offered.slice(0,2).map(i=>i.id)},'no more than the grant allows, and none without a grant');
 assert.ok(knownAlchemicalFormulas(learned).includes(formulaFamily(offered[0].n)),'learned formulas can be used');
 const legacy={...second,creationRecord:undefined} as CharacterSheet;
 assert.equal(formulaGrantPools(legacy).length,1);

 const investigator=buildCharacterSheetFromDraft(draft('Investigator',1,{subclassName:'Alchemical Sciences'}));
 const pool=formulaGrantPools(investigator)[0],[first]=grantedFormulaOptions(investigator,pool);
 const picked=buildCharacterSheetFromDraft(draft('Investigator',1,{subclassName:'Alchemical Sciences',grantedFormulas:{[pool.key]:[first.id]}}));
 assert.equal(knowsFormula(picked,first),true);
 assert.equal(buildCharacterSheetFromDraft(draft('Fighter',1,{grantedFormulas:{[pool.key]:[first.id]}})).grantedFormulas,undefined,'a pick goes when its grant does');

 // The level-up draft carries the picks to the new sheet.
 const plan=planAutomaticPf2eLevelUp(newAlchemist);
 assert.ok(plan.ok);
 assert.ok(plan.preview.highlights.includes('2 formulas still to choose'));
 const chosen=offered.slice(0,2).map(i=>i.id),up=applyPf2eLevelUpDraft(newAlchemist,{...plan.draft!,formulaChoices:{[book.key]:chosen}});
 assert.ok(up.ok);
 assert.deepEqual(up.character.grantedFormulas,{[book.key]:chosen});
}

import {craftProjectDegrees} from '../src/lib/campaigns/crafting';
{
 const impeccable={...master,feats:[...master.feats,classifyImportedFeat('Impeccable Crafting','Skill',7)]};
 const upgrades=craftProjectDegrees(impeccable,leather,'crafting');
 assert.equal(resolveCraftTask({...craftTask,degreeAdjustments:upgrades},()=>7).degree,'criticalSuccess');
 assert.deepEqual(craftProjectDegrees(impeccable,chain,'crafting'),[]);
 assert.deepEqual(craftProjectDegrees(impeccable,leather,'medicine'),[]);
 const c={...craftCampaign,roster:[impeccable]};
 const roll=getLevelDC(leather.l)-craftProjectModifier(impeccable,leather)+5;
 // Create/replay the actual project at a normal successful roll.
 const adjusted={...impeccable,skills:{...impeccable.skills,crafting:{profRank:6 as const,modifier:5}}};
 const camp={...c,roster:[adjusted]};
 const natural=getLevelDC(leather.l)-craftProjectModifier(adjusted,leather);
 assert.ok(natural>1&&natural<20);
 const plan=prepareCraftingProject(camp,adjusted.id,leather.id,2,()=>natural,'2026-12-27')!;
 assert.ok(plan);
 const result=settleCraftingProject(camp,plan);
 assert.ok(result.downtimeLog?.some(r=>r.summary.includes('criticalSuccess')));
}
