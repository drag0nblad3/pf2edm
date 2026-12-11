import {test} from 'node:test';
import assert from 'node:assert/strict';
import {noCombatMechanics} from '../scripts/campaign-census-equipment.mjs';

const item=(description,extra={})=>({type:'equipment',system:{rules:[],description:{value:description},...extra},...('type' in extra?{type:extra.type}:{})});

test('gear is listed as having no combat mechanics only when its source states no rule',()=>{
 assert.equal(noCombatMechanics(item('<p>Bar of soap.</p>')),true);
 assert.equal(noCombatMechanics(item('')),true);
 assert.equal(noCombatMechanics(item('<p>When it\'s full, a waterskin contains roughly 1 day\'s worth of water.</p>')),true);
 // Any rule wording, link or rule element keeps the occurrence in the counts.
 assert.equal(noCombatMechanics(item('<p>50 feet of rope.</p>')),false);
 assert.equal(noCombatMechanics(item('<p>The first 2 Bulk of these items don\'t count against your Bulk limits.</p>')),false);
 assert.equal(noCombatMechanics(item('<p>You need a thieves\' toolkit to @UUID[Compendium.pf2e.actionspf2e.Item.Pick a Lock].</p>')),false);
 assert.equal(noCombatMechanics(item('<p>Pry things open.</p>',{rules:[{key:'FlatModifier'}]})),false);
 assert.equal(noCombatMechanics({type:'weapon',system:{rules:[],description:{value:''}}}),false);
 assert.equal(noCombatMechanics({type:'consumable',system:{rules:[],traits:{value:['ammunition']},description:{value:''}}}),false);
 assert.equal(noCombatMechanics(undefined),false);
});
