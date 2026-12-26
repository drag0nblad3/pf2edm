import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {SUNBOUGH_AP_MODULE} from '../src/data/campaigns/sunbough/module';
import {contestScore,settleContest} from '../src/lib/campaigns/conversationContest';
import {dueGifts,shareOutDrops} from '../src/lib/campaigns/sessionGifts';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import type {ConversationScene,SessionGift} from '../src/types/pf2e';

const session=(n:number)=>SUNBOUGH_AP_MODULE.sessions!.find(s=>s.sessionNumber===n)!;
const speaker={...createCampaignState().roster[0],id:'a',name:'A'};
const due=(gifts:readonly SessionGift[],flags:string[],extra:Partial<Parameters<typeof dueGifts>[1]>={})=>
 dueGifts(gifts,{sessionId:'s',nodeId:'x',sessionFlags:flags,earlierFlags:[],lootFound:[],partyIds:['a','b'],...extra});

// a contest pays 2, 1, 0 and -1 a check, never drops below zero, and the best total wins
{
 const contest=(session(5).nodes['s5-tall-tails-contest'] as ConversationScene).contest!;
 assert.equal(contestScore([{contestPoints:-1},{contestPoints:2},{},{contestPoints:1}]),3);
 const high=settleContest(contest,5,speaker,()=>assert.fail('no tie to break'));
 assert.deepEqual([high.won,high.flags],[true,['s5_tall_tails_complete','s5_tall_tails_complete:place-1','s5_tall_tails_won']]);
 assert.deepEqual(settleContest(contest,3,speaker,()=>1).flags,['s5_tall_tails_complete','s5_tall_tails_complete:place-2']);
 assert.deepEqual(settleContest(contest,0,speaker,()=>1).flags,['s5_tall_tails_complete','s5_tall_tails_complete:place-5']);
 assert.equal(settleContest(contest,4,speaker,()=>20).won,true);
 assert.equal(settleContest(contest,4,speaker,()=>1).won,false);
 assert.match(settleContest(contest,4,speaker,()=>20).text,/Tied with Grandmother Oka/);
}

// a gift comes once, for this session’s deeds, with a full set for every hero
{
 const gifts=session(6).gifts!;
 const spear=due(gifts,['s6_uba_resolved_peacefully']);
 assert.deepEqual(spear.map(d=>d.loot.map(l=>l.name)),[['Fulminating Spear']]);
 assert.equal(due(gifts,['s6_uba_resolved_peacefully'],{lootFound:spear[0].loot}).length,0);
 assert.equal(due(gifts,['s6_uba_resolved_peacefully'],{earlierFlags:['s6_uba_resolved_peacefully']}).length,0);
 const [supplies]=due(gifts,[],{nodeId:'s6-swamp-safehouse-combat'});
 for(const id of ['a','b'])assert.deepEqual(supplies.loot.filter(l=>l.assignedToPcId===id&&!l.name.startsWith('Manacles')).map(l=>l.name),['Healing Potion (Moderate)','Healing Potion (Moderate)','Antiplague (Moderate)']);
 assert.deepEqual(shareOutDrops([{name:'20 gp',gpValue:20,description:''}],'p',['a']).coinGp,20);
}

// every gift can be earned, and names real equipment
{

 for(const s of SUNBOUGH_AP_MODULE.sessions!)for(const gift of s.gifts??[]){
  const source=JSON.stringify(s.nodes);
  if(gift.atNodeId)assert.ok(s.nodes[gift.atNodeId],gift.id);
  for(const flag of [gift.requiresFlag,...(gift.requiresAllFlags??[]),...(gift.requiresAnyFlag??[])])if(flag)assert.ok(source.includes(`"${flag.split(':')[0]}"`),`${gift.id} waits for ${flag}`);
  for(const item of gift.items)if(item.equipmentSourceId)assert.ok(lookupEquipment(item.equipmentSourceId),item.name);
 }
}
