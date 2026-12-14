import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {buyFormula,formulaChoices,formulaBookUsed,formulaBookCapacity,knowsFormula,formulaGrantPools,chooseGrantedFormula} from '../src/lib/campaigns/formulas';
import type {CampaignState} from '../src/types/pf2e';

const built=buildCharacterSheetFromDraft(createRecommendedDraft('Runesmith',4));
// Explicitly remove book ownership, but keep class-feature authority.
const pc={...built,equipment:[],equipmentSourceIds:{},inventory:[],weapons:[],consumables:[],formulaBook:undefined,knownFormulas:[],grantedFormulas:{}};
const ghost=lookupEquipment('equipment:JQdwHECogcTzdd8R')!;
const potency=lookupEquipment('equipment:DKWuJb2rSgiotOG7')!;
// Bedrolls are bundled into the campaign Adventurer's Kit; use independently sold mundane gear.
const ordinaryGear=lookupEquipment('equipment:3lgwjrFEsQVKzhh7')!;
const campaign={roster:[pc],activePartyIds:[pc.id],activeSessionId:null,completedSessions:[],treasuryGp:1000,downtimeLog:[]} as unknown as CampaignState;
assert.equal(formulaBookCapacity(pc),0);
const offer=formulaChoices(pc,4).find(o=>o.sourceId===ghost.id);
assert.ok(offer?.memorized);
assert.equal(formulaChoices(pc,4).some(o=>o.sourceId===potency.id),false);
assert.equal(formulaChoices(pc,4).find(o=>o.sourceId===ordinaryGear.id)?.memorized,false);
assert.equal(buyFormula(campaign,pc.id,ordinaryGear.id,4,'ordinary').ok,false);
assert.equal(buyFormula({...campaign,treasuryGp:0},pc.id,ghost.id,4,'poor').ok,false);
assert.equal(buyFormula({...campaign,activePartyIds:[]},pc.id,ghost.id,4,'inactive').ok,false);
const purchased=buyFormula(campaign,pc.id,ghost.id,4,'purchase');
assert.ok(purchased.ok);
if(purchased.ok){
 const next=purchased.campaign,owner=next.roster[0];
 assert.equal(next.treasuryGp,1000-offer.priceCopper/100);
 assert.equal(knowsFormula(owner,ghost),true);
 assert.equal(formulaBookUsed(owner),0);
 assert.equal(formulaBookUsed({...owner,knownFormulas:[ghost.id,ordinaryGear.id]}),1);
 assert.equal(formulaBookUsed({...owner,feats:[]}),1);
 assert.match(next.downtimeLog![0].summary,/memorized/);
 assert.equal(buyFormula(next,pc.id,ghost.id,4,'repeat').ok,false);
 const pool=formulaGrantPools(owner).find(p=>p.key.startsWith('class-features:SQSq8uyENctclqew#'))!;
 assert.ok(pool);
 assert.equal(pool.chosen.length,0);
 assert.equal(chooseGrantedFormula(next,pc.id,pool.key,ghost.id).ok,false);
}
for(const nonOwner of [{...pc,feats:[]},{...pc,className:'Fighter'},{...pc,level:1}]){
 assert.equal(formulaChoices(nonOwner,4).some(o=>o.sourceId===ghost.id),false);
 assert.equal(buyFormula({...campaign,roster:[nonOwner]},pc.id,ghost.id,4,'unowned').ok,false);
}
