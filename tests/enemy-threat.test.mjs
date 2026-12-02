import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {maxMeleeReach,firstMeleeInReach,oppositeSquareEdges} from '../src/lib/enemyThreat.mjs';
const t={x:0,y:0};
assert.ok(oppositeSquareEdges({x:-1,y:0},{x:1,y:0},t));
assert.ok(oppositeSquareEdges({x:-1,y:-1},{x:1,y:1},t));
assert.ok(oppositeSquareEdges({x:-2,y:-1},{x:2,y:1},t));
assert.ok(!oppositeSquareEdges({x:-1,y:-1},{x:1,y:0},t));
assert.ok(!oppositeSquareEdges({x:-1,y:-2},{x:3,y:1},t));
assert.ok(!oppositeSquareEdges(t,{x:1,y:0},t));
assert.ok(!oppositeSquareEdges({x:1,y:0},{x:2,y:0},t));
assert.equal(maxMeleeReach([]),-1);
assert.equal(maxMeleeReach([{isRanged:false,reachFt:0}]),0);
assert.equal(firstMeleeInReach([{isRanged:true,reachFt:99}],5),undefined);
const records=JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8')).filter(c=>c.level<=3);
let count=0;
for(const c of records){
 const melee=c.strikes.filter(w=>!w.isRanged);
 if(new Set(melee.map(w=>w.reachFt)).size<2)continue;
 const reach=Math.max(...melee.map(w=>w.reachFt));
 assert.equal(maxMeleeReach(c.strikes),reach,c.name);
 assert.ok(firstMeleeInReach(c.strikes,reach),c.name);
 assert.equal(firstMeleeInReach(c.strikes,reach+5),undefined,c.name);
 assert.equal(firstMeleeInReach(c.strikes,reach).reachFt,reach,c.name);
 count++;
}
assert.ok(count>=26);
console.log('Low-level threat checks passed for '+count+' mixed-reach records.');
