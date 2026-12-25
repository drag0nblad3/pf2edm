import {strict as assert} from 'node:assert';
import type {CampaignState,CharacterSheet,Combatant,CombatEncounterData} from '../src/types/pf2e';
import {ensureDailyResources,refreshDailyResources} from '../src/lib/dailyResources';
import {claimCampaignVaultItem} from '../src/lib/campaignMerchantTransactions';
import {craftingChoices,prepareCraftingProject,tailorChoices} from '../src/lib/campaigns/crafting';
import {planDowntimeProject} from '../src/lib/campaigns/downtimeProjects';
import {isStudied,studyCreature} from '../src/lib/rules/exploration/personalizedPoison';
import {applyPoisonRequest} from '../src/lib/rules/integration/injuryPoison';
import {STRIKE_AFFLICTION} from '../src/lib/rules/integration/strikeAffliction';
import {advancePersistentAfflictions} from '../src/lib/rules/integration/afflictionConditions';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {initializeCombatants} from '../src/lib/combatEngine';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';

// Personalized Poisoning: study a creature's quarters, craft a poison for it,
// and play the dose against that creature and against another one.
const VENOM='equipment:ScclzFrjyB0YJlrb';
const built=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',4),subclassName:'Alchemical Sciences',selectedFeats:['Personalized Poisoning']});
const plain=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',4),subclassName:'Alchemical Sciences',selectedFeats:[]});
assert.equal(studyCreature(plain,'Merek Varnish'),undefined,'the feat is required');
assert.equal(studyCreature(built,'  '),undefined);
assert.deepEqual(studyCreature(built,' Merek  Varnish '),['Merek Varnish']);
assert.ok(isStudied('Elite Captain Merek Varnish (Corsair)','Merek Varnish')&&!isStudied('Varnish Merchant','Merek Varnish'));
const studied:CharacterSheet={...built,knownFormulas:[...built.knownFormulas??[],VENOM],daily:{...ensureDailyResources(built),studiedCreatures:['wolf']}};
assert.equal(studyCreature(studied,'Wolf'),undefined,'already studied');
assert.deepEqual(refreshDailyResources(studied,studied.daily).studiedCreatures,['wolf'],'a night of rest keeps what was learned');

const campaign={completedSessions:[{sessionNumber:4}],sessions:[{sessionNumber:4,downtimeDays:12}],id:'poison-test',activeSessionId:null,activePartyIds:[studied.id],roster:[studied],treasuryGp:1000,vaultItems:[],downtimeLog:[]} as unknown as CampaignState;
const venom=craftingChoices(studied).find(i=>i.id===VENOM)!;
assert.ok(venom,'an injury poison can be crafted');
assert.deepEqual(tailorChoices(studied,venom),['wolf']);
assert.deepEqual(tailorChoices(studied,craftingChoices(studied).find(i=>!i.t.includes('poison'))),[],'only poisons are tailored');
assert.equal(prepareCraftingProject(campaign,studied.id,VENOM,2,()=>20,'2026-12-25',1,[],'bear'),undefined,'only a studied creature');
const craft=planDowntimeProject(campaign,studied.id,'Crafting',2,JSON.stringify([VENOM,2,[],'wolf']),()=>20,'2026-12-25')!;
assert.ok(craft,'the downtime panel plans it');
const made=craft(campaign),stock=made.vaultItems![0];
assert.equal(stock.tailoredTo,'wolf');
const claim=claimCampaignVaultItem(made,stock.id,studied.id);
assert.ok(claim.ok,JSON.stringify(claim));
const owner=(claim as {campaign:CampaignState}).campaign.roster[0],dose=owner.consumables.find(c=>c.equipmentSourceId===VENOM&&c.tailoredTo)!;
assert.deepEqual([dose.quantity,dose.tailoredTo],[2,'wolf']);

const wolf=searchCreatures({query:'wolf'}).find(c=>c.name.toLowerCase()==='wolf')!;
const encounter:CombatEncounterData={id:'poison',title:'Poison',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',
 enemies:[instantiateCreature({compendiumId:wolf.id,id:'wolf-1',spawnX:2,spawnY:1})]};
const start=initializeCombatants([owner],encounter,[]);
const pc0=start.find(c=>c.side==='pc')!,foe={...start.find(c=>c.side==='enemy')!,ac:12,currentHp:80,maxHp:80,conditions:[]};
const blade={...pc0.weapons[0],id:'blade',name:'Dagger',damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['agile','finesse'],weaponCategory:'simple' as const,attackEffects:[]};
const pc={...pc0,x:1,y:1,heroPoints:0,actionsRemaining:3,weapons:[blade],heldWeaponHands:{blade:1},consumables:[{...dose,infused:true}]} as Combatant;
const grid={encounter,tileMap:new Map(),strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:pc.id,nowSeconds:0}};
const roll=(...v:number[])=>{let i=0;return {next:()=>v[Math.min(i++,v.length-1)]};};
const applied=dispatchCombatAction(initialCombatantSnapshot([pc,foe]),applyPoisonRequest('coat',pc.id,dose.id,'blade'),0,grid,roll(.5));
const armed={...applied.snapshot.state.find(c=>c.id===pc.id)!,actionsRemaining:3,heroPoints:0};
assert.deepEqual(armed.weapons[0].appliedPoison,{equipmentId:VENOM,tailoredTo:'wolf'});
const stab=(attacker:Combatant,name:string,save:number)=>{
 const done=dispatchCombatAction(initialCombatantSnapshot([attacker,{...foe,name}]),strikeRequest('stab-'+name+save,pc.id,foe.id,'blade'),0,grid,roll(.7,.5,save,.5));
 const change=done.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type===STRIKE_AFFLICTION);
 assert.ok(change,JSON.stringify(done.route).slice(0,600));
 return {done,degree:String(change.data.degree)};
};
const untailored={...armed,weapons:[{...armed.weapons[0],appliedPoison:{equipmentId:VENOM}}]};
// The lowest d20 that saves moves by exactly two each way.
const firstSave=(attacker:Combatant,name:string)=>{for(let d=2;d<=20;d++)if(/success/i.test(stab(attacker,name,(d-.5)/20).degree)&&!/fail/i.test(stab(attacker,name,(d-.5)/20).degree))return d;return 21;};
const usual=firstSave(untailored,'Wolf');
assert.deepEqual([firstSave(armed,'Gray Wolf'),firstSave(armed,'Bear')],[usual+2,usual-2]);
const hurt=stab(armed,'Gray Wolf',.05).done.snapshot.state,sick=hurt.find(c=>c.id===foe.id)!;
const later:unknown[]=[];
assert.throws(()=>advancePersistentAfflictions(sick.conditions,sick.id,6,input=>{later.push(...input.modifiers);throw Error('save asked');},()=>3),/save asked/);
assert.deepEqual(later,[{source:'Personalized Poisoning',type:'circumstance',value:-2}],'later saves keep the penalty');
console.log('personalized-poisoning ok');
