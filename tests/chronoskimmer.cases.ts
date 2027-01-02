import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {moveActivityRequest} from '../src/lib/rules/integration/moveActivities';
import {nextRollFortune,checkMisfortune,rollSkillDie,spendAttackMisfortune} from '../src/lib/rules/combat/attackMisfortune';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {hasCondition} from '../src/lib/rules/combat/conditionState';
import {rollStrikeCheck} from '../src/lib/rules/integration/strikeCheck';
import {enemy,geometry,hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const feat=(name:string,level:number)=>({...classifyImportedFeat(name,'Archetype',level),slot:'Free Archetype '+level});
const skimmer={...hero,level:8,classDC:26,x:0,y:2,feats:[feat('Chronoskimmer Dedication',2),feat('Guide the Timeline',6),feat('Reversing Charge',8),feat('Superimpose Time Duplicates',8)]} as Combatant;
const ally={...hero,id:'ally',name:'Ally',x:0,y:4,feats:[]} as Combatant;
const foe={...enemy,id:'e1',x:3,y:2,maxHp:200,currentHp:200,conditions:[],saves:{fortitude:8,reflex:8,will:8}} as Combatant;
const encounter={...geometry.encounter,id:'timeline'},clocked={...geometry,encounter,strike:{...geometry.strike,encounter,nowSeconds:600}};
const GUIDE='feats:Ek1CoyGKxsozDsaD',DUPLICATES='feats:EoKgJXfNfHwsy2sk';
type Snapshot=ReturnType<typeof initialCombatantSnapshot>;
const attempt=(s:Snapshot,r:Parameters<typeof dispatchCombatAction>[1],next=.3)=>dispatchCombatAction(s,r,s.revision,clocked,{next:()=>next});
const act=(s:Snapshot,r:Parameters<typeof dispatchCombatAction>[1],next?:number)=>{
 const done=attempt(s,r,next);
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',r.id+' '+JSON.stringify('result' in done.route&&'issues' in done.route.result?done.route.result.issues:done.route).slice(0,500));
 return done.snapshot;
};
const refused=(s:Snapshot,r:Parameters<typeof dispatchCombatAction>[1])=>{const done=attempt(s,r);assert.ok(done.route.route!=='resolver'||done.route.result.status!=='completed',r.id+' should be refused');};
const at=(s:Snapshot,id:string)=>s.state.find(c=>c.id===id)!;
const start=(me:Combatant=skimmer)=>initialCombatantSnapshot([me,ally,foe]);

// Guide the Timeline: an ally's next attack or skill check is rolled twice for the better result, a foe's for the worse.
{
 const helped=act(start(),l4ClassFeatRequest('g','hero',GUIDE,['ally']));
 assert.ok(nextRollFortune(at(helped,'ally')));
 refused(helped,l4ClassFeatRequest('g2','hero',GUIDE+':foe',['e1']));
 const dice=(...faces:number[])=>()=>faces.shift()!;
 assert.deepEqual([rollSkillDie(at(helped,'ally'),dice(4,17)),rollStrikeCheck(at(helped,'ally'),'e1',ally.weapons[0],0,15,dice(4,17)).nat],[17,17]);
 assert.ok(!hasCondition(spendAttackMisfortune(at(helped,'ally')),'Guided Timeline'),'one roll uses it up');
 const cursed=act(start(),l4ClassFeatRequest('f','hero',GUIDE+':foe',['e1']),.1);
 assert.ok(checkMisfortune(at(cursed,'e1')));
 assert.equal(rollSkillDie(at(cursed,'e1'),dice(17,4)),4);
 const saved=act(start(),l4ClassFeatRequest('s','hero',GUIDE+':foe',['e1']),.94);
 assert.ok(!hasCondition(at(saved,'e1'),'Guided Timeline'));
 refused(saved,l4ClassFeatRequest('s2','hero',GUIDE,['ally']));
 refused(start({...skimmer,feats:[feat('Chronoskimmer Dedication',2)]}),l4ClassFeatRequest('n','hero',GUIDE,['ally']));
}
// Superimpose Time Duplicates: you flank alone, in reach only, once per hour.
{
 const near={...skimmer,x:2},s=act(start(near),l4ClassFeatRequest('d','hero',DUPLICATES));
 assert.deepEqual([isFlankedBy(foe,near,[near,foe]),isFlankedBy(foe,at(s,'hero'),[at(s,'hero'),foe]),isFlankedBy({...foe,x:6},at(s,'hero'),[at(s,'hero'),foe])],[false,true,false]);
 assert.equal(isFlankedBy(foe,{...ally,x:3,y:3},[at(s,'hero'),{...ally,x:3,y:3},foe]),false,'the duplicates flank for their owner');
 refused(s,l4ClassFeatRequest('d2','hero',DUPLICATES));
}
// Reversing Charge: Stride, Strike, and back again.
{
 const s=act(start(),moveActivityRequest('r',{actorId:'hero',actionId:'feats:9LwOCcutlLxd4bfS',move:'stride',path:['0,2','1,2','2,2'],strike:{targetId:'e1',weaponId:skimmer.weapons[0].id}} as never),.6);
 assert.deepEqual([at(s,'hero').x,at(s,'hero').y,at(s,'hero').actionsRemaining,at(s,'e1').currentHp<200],[0,2,skimmer.actionsRemaining-2,true]);
}
console.log('Chronoskimmer: guided rolls, time duplicates and Reversing Charge passed.');
