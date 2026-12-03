import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,WeaponAttack,CombatEncounterData} from '../../src/types/pf2e';
import {resolveAcquiredFeatGrants} from '../../src/lib/rules/imports/foundryFeatGrants';
import {collectActionGrants} from '../../src/lib/rules/imports/actionGrants';
import {initialCombatantSnapshot,quickDrawRequest,previewBasicAction,dispatchCombatAction,resumeCombatAction} from '../../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
const feat:ImportedFeat={id:'duelist-2',name:'Duelist Dedication',category:'Archetype',level:2,summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:'Pathfinder Player Core 2'};
const direct:ImportedFeat={id:'quick-draw',name:'Quick Draw',category:'Class',level:2,summary:'',ruleStatus:'resolved',actions:1,sourceBook:'Pathfinder Player Core'};
const blade={id:'blade',name:'Sword',attackBonus:20,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile'],propertyRunes:[],handsRequired:1,attackHands:1} as unknown as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:2,actionsRemaining:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[blade],heldWeaponHands:{},freeHands:2,shieldHeld:false,attacksThisTurn:1,sneakAttackDice:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:20,feats:[feat]} as unknown as Combatant;
const enemy={...hero,id:'enemy',name:'Enemy',side:'enemy' as const,x:1,initiative:10,feats:[],heldWeaponHands:{blade:1 as const},freeHands:1};
const inherited=collectActionGrants(hero,'translated').filter(g=>g.actionId==='activity:quick-draw');
assert.equal(inherited.length,1);assert.equal(inherited[0].provenance,'inherited-feat');
assert.equal(inherited[0].source.id,'feats:qFt6zyWVX1njJf1l');assert.deepEqual(inherited[0].grantParentIds,[feat.id]);
assert.equal(collectActionGrants(hero,'native').some(g=>g.actionId==='activity:quick-draw'),false);
assert.equal(collectActionGrants({...hero,feats:[]},'translated').some(g=>g.actionId==='activity:quick-draw'),false);
const duplicate=collectActionGrants({...hero,feats:[feat,{...feat,id:'duelist-duplicate'}]},'translated').filter(g=>g.actionId==='activity:quick-draw');
assert.equal(duplicate.length,1);assert.equal(duplicate[0].grantParentIds?.length,2);
const both=collectActionGrants({...hero,feats:[feat,direct]},'translated').filter(g=>g.actionId==='activity:quick-draw');
assert.equal(both.length,1);assert.equal(both[0].provenance,'acquired-feat');
assert.equal(collectActionGrants({...hero,feats:[direct]},'translated').filter(g=>g.actionId==='activity:quick-draw').length,1);
for(const owner of [{...hero,level:1},{...hero,side:'enemy' as const},{...hero,feats:[{...feat,sourceBook:'Homebrew'}]},{...hero,feats:[{...feat,ruleStatus:'custom' as const}]},{...hero,feats:[{...feat,actions:'reaction' as const}]},{...hero,feats:[{...feat,category:'General' as const}]}])
 assert.equal(resolveAcquiredFeatGrants(owner,'translated').grants.length,0);
function withMode<T>(search:string,fn:()=>T):T{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search}}});
 try{return fn();}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'hero',defensiveWindows:true,outcomeWindows:true}};
let cases=0;
for(const seed of [1,2,3,42,99,123]){
 const request=quickDrawRequest('grant-quick:'+seed,'hero','enemy','blade');
 const initial=initialCombatantSnapshot([hero,enemy]);
 const disabled=withMode('',()=>previewBasicAction(initial,request,geometry));
 assert.ok(disabled.route==='resolver'&&!disabled.result.allowed);
 const enabled=withMode('?foundryRules=1',()=>previewBasicAction(initial,request,geometry));
 assert.ok(enabled.route==='resolver'&&enabled.result.allowed,JSON.stringify(enabled));
 const result=withMode('?foundryRules=1',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(seed))).snapshot;
 assert.equal(result.receipts[0].status,'completed');assert.equal(result.state[0].heldWeaponHands?.blade,1);
 assert.equal(result.state[0].actionsRemaining,2);assert.equal(result.state[0].attacksThisTurn,2);
 assert.deepEqual(result.state[0].feats,[feat]);
 assert.equal(initial.state[0].heldWeaponHands?.blade,undefined);
 const replay=withMode('?foundryRules=1',()=>dispatchCombatAction(JSON.parse(JSON.stringify(result)),request,0,geometry,new SeededRandom(999))).snapshot;
 assert.deepEqual(JSON.parse(JSON.stringify(replay)),JSON.parse(JSON.stringify(result)));
 cases++;
}
const threat={...enemy,hasReactiveStrike:true,weapons:[{...blade,attackBonus:35}]};
const initial=initialCombatantSnapshot([hero,threat]),request=quickDrawRequest('grant-react','hero','enemy','blade');
const pending=withMode('?foundryRules=1',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(42))).snapshot;
assert.ok(pending.pending);
const response={id:'grant-response',transactionId:request.id,windowId:pending.pending!.windowId,choiceId:null};
const resumed=withMode('?foundryRules=1',()=>resumeCombatAction(JSON.parse(JSON.stringify(pending)),response,pending.revision,geometry,new SeededRandom(99))).snapshot;
assert.equal(resumed.receipts[0].status,'completed');assert.equal(resumed.state[0].heldWeaponHands?.blade,1);
console.log(JSON.stringify({scope:'Duelist Dedication inherited Quick Draw ownership, native action transactions, revocation and resume',cases,resumeCases:1}));
