import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {l4ActionModes,l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {STRATEGIC_REPOSE} from '../src/lib/rules/combat/classFeatPassives';
import {strikeLethality} from '../src/lib/rules/combat/strikeLethality';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import type {ActionRequest} from '../src/lib/rules/core/contracts';
import {enemy,geometry,hero,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// Investigator class feats of level 4 and lower, played to the end.
const sleuth=(feats:string[],extra:Partial<Combatant>={})=>({...hero,className:'Investigator',level:4,heroPoints:0,feats:feats.map(n=>classifyImportedFeat(n,'Class',4)),weapons:[sword],
 devisedTargetId:'enemy',devisedRoll:15,stratagemTargetId:'enemy',playerAttributes:{str:0,dex:3,con:1,int:4,wis:2,cha:0},...extra}) as Combatant;
const foe={...enemy,ac:28,maxHp:200,currentHp:200} as Combatant,ghoul={...foe,traits:['Undead']} as Combatant;
const go=(state:Combatant[],request:ActionRequest)=>{const p=previewBasicAction(initialCombatantSnapshot(state),request,geometry);assert.ok(p.route==='resolver'&&p.result.allowed,JSON.stringify(p).slice(0,500));return dispatchCombatAction(initialCombatantSnapshot(state),request,0,geometry,{next:()=>.5}).snapshot;};
const hero1=(s:readonly Combatant[])=>s.find(c=>c.id==='hero')!;
const packets=(a:Combatant,t:Combatant)=>(go([a,t],strikeRequest('hit','hero',t.id,'sword')).receipts.at(-1)!.changes.find(c=>c.type==='strike.damage')!.data.packets as {type:string;amount:number;precision?:number}[]).map(p=>[p.type,p.amount]);

// Strategic Repose: the player switches strategic strike to vitality damage, and back.
{
 const plain=sleuth(['Strategic Repose']),modes=(c:Combatant)=>l4ActionModes([c,ghoul],'hero',STRATEGIC_REPOSE,undefined,geometry.strike).map(m=>m.key);
 assert.deepEqual(modes(plain),['vitality']);
 const flip=(c:Combatant,mode:string)=>hero1(go([c,ghoul],l4ClassFeatRequest('repose:'+mode,'hero',STRATEGIC_REPOSE,[],{mode})).state);
 const holy=flip(plain,'vitality');
 assert.equal(holy.actionsRemaining,plain.actionsRemaining,'a choice, not an action');
 const before=packets(plain,ghoul),after=packets(holy,ghoul);
 assert.equal(before.length,1);
 assert.deepEqual([after.length,after[1][0]],[2,'vitality']);
 assert.equal(Number(after[0][1])+Number(after[1][1]),before[0][1]);
 assert.deepEqual(packets(holy,foe),[after[0]],'vitality does not harm the living');
 assert.deepEqual(modes(holy),['precision']);
 assert.deepEqual(packets(flip(holy,'precision'),ghoul),before);
 const without=previewBasicAction(initialCombatantSnapshot([sleuth([]),ghoul]),l4ClassFeatRequest('no','hero',STRATEGIC_REPOSE,[],{mode:'vitality'}),geometry);
 assert.ok(without.route!=='resolver'||!without.result.allowed);
}
// Takedown Expert: any Strike can be nonlethal without the penalty; lethal use of a nonlethal weapon still pays it.
{
 const expert=sleuth(['Takedown Expert']);
 assert.deepEqual(strikeLethality(sword,true,expert),{nonlethal:true,penalty:0});
 assert.deepEqual(strikeLethality(sword,true,sleuth([])),{nonlethal:true,penalty:-2});
 assert.equal(strikeLethality({...sword,traits:['Nonlethal']},false,expert).penalty,-2);
}
console.log('Investigator level 4 feats: played to the end');
