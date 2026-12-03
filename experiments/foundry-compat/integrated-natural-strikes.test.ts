import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,ImportedFeat} from '../../src/types/pf2e';
import {resolveFreshNaturalStrikes} from '../../src/lib/rules/imports/foundryNaturalStrikes';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from '../../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {weaponReady} from '../../src/lib/playerRules';
const specs=[
 {ancestry:'Kobold',heritage:'Strongjaw Kobold',name:'Jaws',type:'piercing',id:'heritages:WaCn0mcivFv1omNK',finesse:true,agile:false},
 {ancestry:'Goblin',heritage:'Razortooth Goblin',name:'Jaws',type:'piercing',id:'heritages:a6F2WjYU8D0suT8T',finesse:true,agile:false},
 {ancestry:'Catfolk',heritage:'Clawed Catfolk',name:'Claw',type:'slashing',id:'heritages:bLhIBwqdjTiVJ5qm',finesse:true,agile:true},
 {ancestry:'Leshy',heritage:'Cactus Leshy',name:'Spine',type:'piercing',id:'heritages:2cii5ZkBsJ4DYdd2',finesse:true,agile:false},
 {ancestry:'Orc',heritage:'',feat:'Tusks (Orc)',name:'Tusks',type:'piercing',id:'feats:M5195FvfCN3X7gi9',finesse:true,agile:false},
 {ancestry:'Catfolk',heritage:'',feat:'Saber Teeth',name:'Jaws',type:'piercing',id:'feats:AL2KD88ddEl5AetZ',finesse:false,agile:false}
];
const makeFeat=(name:string):ImportedFeat=>({id:name,name,category:'Ancestry',level:1,summary:'',ruleStatus:'resolved',actions:'passive'});
let cases=0;
for(const s of specs)for(let level=1;level<=20;level++)for(const rank of [2,4,6,8] as const)for(const str of [0,4])for(const dex of [1,4]){
 const scope={ancestry:s.ancestry,heritage:s.heritage,level,feats:s.feat?[makeFeat(s.feat)]:[],rank,str,dex,specialization:2,thief:false};
 const result=resolveFreshNaturalStrikes(scope,'translated');
 assert.equal(result.weapons.length,1,JSON.stringify(result.issues));
 const w=result.weapons[0];
 assert.equal(w.id,'wpn-source-'+s.id+'-0');assert.equal(w.name,s.name);assert.equal(w.damageType,s.type);assert.equal(w.damageDie,6);
 assert.equal(w.attackBonus,level+rank+(s.finesse?Math.max(str,dex):str));
 assert.equal(w.damageBonus,str+2);assert.equal(w.damageDice,1);assert.equal(w.potency,0);
 assert.equal(w.handsRequired,0);assert.equal(w.attackHands,0);assert.ok(w.traits.includes('Unarmed'));
 assert.equal(w.traits.includes('Finesse'),s.finesse);assert.equal(w.traits.includes('Agile'),s.agile);
 assert.deepEqual(resolveFreshNaturalStrikes(scope,'native').weapons,[]);
 assert.deepEqual(resolveFreshNaturalStrikes({...scope,ancestry:'Human'},'translated').weapons,[]);
 cases++;
}
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData,tileMap=new Map();
const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'hero',defensiveWindows:true,outcomeWindows:true}};
let builderCases=0,combatCases=0;
for(const s of specs)for(const level of [1,5,10,20]){
 const draft={...createRecommendedDraft('Fighter',level),ancestryName:s.ancestry,...(s.heritage?{heritageName:s.heritage}:{}),selectedFeats:s.feat?[s.feat]:[],primaryWeaponId:'longsword',secondaryWeaponId:''};
 const base=buildCharacterSheetFromDraft(draft,'native'),pilot=buildCharacterSheetFromDraft(draft,'translated');
 const w=pilot.weapons.find(w=>w.id==='wpn-source-'+s.id+'-0');
 assert.ok(w,JSON.stringify({source:s,feats:pilot.feats,heritage:pilot.heritage}));
 assert.deepEqual(pilot.weapons.filter(w=>!w.id.startsWith('wpn-source-')),base.weapons);
 const a={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:pilot.weapons,heldWeaponHands:{},freeHands:0,shieldHeld:false,actionsRemaining:3,attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:20} as unknown as Combatant;
 const target={...a,id:'enemy',side:'enemy' as const,x:1,initiative:10,ac:1,freeHands:2};
 assert.ok(weaponReady(a,w));
 const request=strikeRequest('natural:'+builderCases,'hero','enemy',w.id);
 const init=initialCombatantSnapshot([a,target]);
 const hit=dispatchCombatAction(init,request,0,geometry,new SeededRandom(42)).snapshot;
 assert.equal(hit.receipts[0].status,'completed');
 assert.equal(hit.state[0].actionsRemaining,2);assert.equal(hit.state[0].attacksThisTurn,1);
 assert.ok(hit.state[1].currentHp<100);assert.deepEqual(hit.state[0].weapons,pilot.weapons);
 assert.deepEqual(JSON.parse(JSON.stringify(hit.state[0].weapons)),JSON.parse(JSON.stringify(pilot.weapons)));
 builderCases++;combatCases++;
}
const claws={ancestry:'Catfolk',heritage:'Clawed Catfolk',level:1,rank:2 as const,str:2,dex:3,specialization:0,thief:false,feats:[makeFeat('Saber Teeth'),makeFeat('Saber Teeth')]};
assert.equal(resolveFreshNaturalStrikes(claws,'translated').weapons.length,2);
assert.equal(resolveFreshNaturalStrikes({...claws,feats:[{...makeFeat('Saber Teeth'),ruleStatus:'custom'}]},'translated').weapons.length,1);
assert.equal(resolveFreshNaturalStrikes({...claws,feats:[{...makeFeat('Saber Teeth'),sourceBook:'Homebrew'}]},'translated').weapons.length,1);
console.log(JSON.stringify({scope:'Natural Strike ownership, fresh character builds, no rune progression and real atomic unarmed attacks',cases,builderCases,combatCases}));
