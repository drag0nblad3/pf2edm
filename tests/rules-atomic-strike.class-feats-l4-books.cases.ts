import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariantRequest,strikeVariantsOf} from '../src/lib/rules/integration/strikeVariants';
import {MEGATON_STRIKE,WUKONG_EXTENSION} from '../src/lib/rules/integration/inventorInnovation';
import {strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {maneuverDefenseDC,resolveAthleticsDefenseDC} from '../src/lib/rules/combat/statistics';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {enemy,geometry,hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// Class feats of level 4 and under from books other than Player Core.
const feat=(name:string,level=4)=>classifyImportedFeat(name,'Class',level);
const idOf=(name:string)=>feat(name).publishedFeatSourceId!;
const foe={...enemy,saves:{fortitude:8,reflex:8,will:8},id:'e1',x:1,y:2,maxHp:200,currentHp:200} as Combatant;
const base=(className:string,feats:string[],extra:Partial<Combatant>={})=>({...hero,className,level:4,x:0,y:2,feats:feats.map(f=>feat(f)),...extra}) as Combatant;
const allowed=(state:Combatant[],id:string,weaponId:string)=>{const p=previewBasicAction(initialCombatantSnapshot(state),strikeVariantRequest('p','hero',id,'e1',weaponId),geometry);return p.route==='resolver'&&p.result.allowed;};
const play=(state:Combatant[],id:string,weaponId:string,roll=.8)=>{
 const done=dispatchCombatAction(initialCombatantSnapshot(state),strikeVariantRequest('v:'+id,'hero',id,'e1',weaponId),0,geometry,{next:()=>roll});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',id+' '+JSON.stringify('result' in done.route&&'issues' in done.route.result?done.route.result.issues:done.route).slice(0,700));
 return {snapshot:done.snapshot,me:done.snapshot.state.find(c=>c.id==='hero')!,foe:done.snapshot.state.find(c=>c.id==='e1')!};
};
const blade=hero.weapons[0];

// Set-Up Strike, Guiding Shot: the next attack by someone else is helped, and spends the help.
{
 const ally={...hero,id:'ally',name:'Ally',x:1,y:1,feats:[],actionsRemaining:3,attacksThisTurn:0} as Combatant;
 const commander=base('Commander',['Set-Up Strike','Unsteadying Strike']);
 const {me,foe:hit}=play([commander,ally,foe],idOf('Set-Up Strike'),blade.id);
 assert.ok(me.flourishUsed);
 const ac=(a:Combatant)=>getEffectiveAC(hit,a,[me,ally,hit],new Map(),{ranged:true});
 assert.equal(ac(ally).isOffGuard,true,'an ally finds the foe off-guard');
 assert.equal(ac(me).isOffGuard,false,'the commander does not');
 const allyTurn={...geometry,strike:{...geometry.strike!,turnOwnerId:'ally'}};
 const followed=dispatchCombatAction(initialCombatantSnapshot([me,ally,hit]),strikeRequest('f','ally','e1',blade.id),0,allyTurn,{next:()=>.01});
 assert.ok(followed.route.route==='resolver'&&followed.route.result.status==='completed',JSON.stringify(followed.route).slice(0,400));
 assert.ok(!followed.snapshot.state.find(c=>c.id==='e1')!.conditions.some(c=>c.nextAttack),'even a miss spends it');
 // Unsteadying Strike lowers four DCs and leaves Trip alone.
 const steady=play([commander,foe],idOf('Unsteadying Strike'),blade.id).foe;
 for(const [action,save] of [['shove','fortitude'],['reposition','fortitude'],['disarm','reflex']] as const)assert.equal(maneuverDefenseDC(steady,save,action),maneuverDefenseDC(foe,save,action)-2,action);
 assert.equal(resolveAthleticsDefenseDC(steady,'fortitude','grapple'),resolveAthleticsDefenseDC(foe,'fortitude','grapple')-2);
 assert.equal(maneuverDefenseDC(steady,'reflex','trip'),maneuverDefenseDC(foe,'reflex','trip'));
 console.log('Set-Up Strike and Unsteadying Strike');
}
// Megaton Strike: more dice, and the unstable version rolls the flat check.
{
 const fist={...blade,id:'fist',name:'Fist',weaponCategory:'unarmed',traits:['Unarmed','Agile']} as WeaponAttack;
 const inventor=base('Inventor',['Megaton Strike'],{weapons:[fist]});
 assert.equal(strikeVariantsOf(inventor.feats![0]).length,2,'both versions are offered');
 const plain=play([inventor,foe],MEGATON_STRIKE,'fist');
 assert.equal(plain.me.actionsRemaining,1);
 const usual=dispatchCombatAction(initialCombatantSnapshot([inventor,foe]),strikeRequest('s','hero','e1','fist'),0,geometry,{next:()=>.8}).snapshot.state.find(c=>c.id==='e1')!;
 assert.ok(plain.foe.currentHp<usual.currentHp,'an extra die');
 assert.ok(!allowed([inventor,foe],MEGATON_STRIKE+':unstable','fist'),'no innovation to destabilize');
 assert.ok(!allowed([{...inventor,feats:[feat('Wukong Extension')]},foe],WUKONG_EXTENSION,'fist'),'needs the weapon innovation');
 console.log('Megaton Strike');
}
// Brutal Crush: directly after an unarmed Strike that hit the same foe in a battle form.
{
 const claw={...blade,id:'claw',name:'Claw',weaponCategory:'unarmed',damageType:'bludgeoning',traits:['Unarmed']} as WeaponAttack;
 const druid=base('Druid',['Brutal Crush'],{weapons:[claw],battleForm:{} as never});
 const id=idOf('Brutal Crush');
 assert.ok(!allowed([druid,foe],id,'claw'),'nothing to follow');
 const after={...druid,attacksThisTurn:1,lastActionStrike:{targetId:'e1',weaponId:'claw',hit:true}} as Combatant;
 assert.ok(allowed([after,foe],id,'claw'));
 assert.ok(!allowed([{...after,battleForm:undefined},foe],id,'claw'),'needs the form');
 assert.ok(!allowed([{...after,lastActionStrike:{...after.lastActionStrike!,hit:false}},foe],id,'claw'),'needs a hit');
 const first=dispatchCombatAction(initialCombatantSnapshot([{...druid,battleForm:undefined},foe]),strikeRequest('s','hero','e1','claw'),0,geometry,{next:()=>.8}).snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual(first.lastActionStrike,{targetId:'e1',weaponId:'claw',hit:true});
 console.log('Brutal Crush');
}
