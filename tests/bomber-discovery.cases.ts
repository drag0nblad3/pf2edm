import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,GridTile} from '../src/types/pf2e';
import {planBombStrike} from '../src/lib/rules/integration/alchemistActions';
export function checkBomberDiscovery(adjacent:Combatant[],fum:Combatant,ally:Combatant,fire:ConsumableItem,tiles:Map<string,GridTile>){
 const rng=(...values:number[])=>{let i=0;return {next:()=>values[Math.min(i++,values.length-1)]};};
 // Level-5 Field Discovery upgrades the existing splash component only,
 // on both a primary hit and each secondary recipient; crits do not double it.
 const discovery={id:'field-discovery-bomber',name:'Field Discovery (Bomber)',category:'Feature' as const,level:5,
  actions:'passive' as const,publishedFeatSourceId:'class-features:8QAFgy9U8PxEa7Dw',ruleStatus:'resolved' as const,summary:''};
 const upgraded=adjacent.map(c=>c.id===fum.id?{...c,level:5,playerAttributes:{str:0,dex:3,con:1,int:4,wis:0,cha:0},feats:[...(c.feats??[]),discovery]}:c);
 const improved=planBombStrike([...upgraded,ally],fum.id,fum.id,'foe','af',rng(0.99,0.5),tiles,{selectiveSplash:false});
 assert.ok(improved.ok);
 assert.ok(improved.plan.damage.filter(d=>d.splash).length>0);
 assert.ok(improved.plan.damage.filter(d=>d.splash).every(d=>d.amount===4));
 const missing=upgraded.map(c=>c.id===fum.id?{...c,feats:c.feats?.filter(f=>f.id!==discovery.id)}:c);
 const ordinaryDiscovery=planBombStrike([...missing,ally],fum.id,fum.id,'foe','af',rng(0.99,0.5),tiles,{selectiveSplash:false});
 assert.ok(ordinaryDiscovery.ok);
 assert.ok(ordinaryDiscovery.plan.damage.filter(d=>d.splash).every(d=>d.amount===fire.splashDamage));
 assert.equal(improved.plan.damage.find(d=>d.targetId==='foe')!.amount-ordinaryDiscovery.plan.damage.find(d=>d.targetId==='foe')!.amount,4-fire.splashDamage!);
}
