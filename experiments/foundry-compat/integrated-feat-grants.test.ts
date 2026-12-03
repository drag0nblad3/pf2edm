import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,WeaponAttack,CombatEncounterData} from '../../src/types/pf2e';
import {resolveAcquiredFeatGrants} from '../../src/lib/rules/imports/foundryFeatGrants';
import {collectActionGrants} from '../../src/lib/rules/imports/actionGrants';
import {initialCombatantSnapshot,quickDrawRequest,strikeRequest,previewBasicAction,dispatchCombatAction,resumeCombatAction} from '../../src/lib/rules/integration/basicCombatActions';
import {reactiveStrikeCandidates} from '../../src/lib/rules/integration/legacyReactiveStrike';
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

const acquired=(name:string,level:number,sourceBook:string):ImportedFeat=>({...feat,id:name,name,level,sourceBook});
const bastion=acquired('Bastion Dedication',2,'Pathfinder Player Core 2');
const sentry=acquired('Lastwall Sentry Dedication',2,'Pathfinder Lost Omens World Guide');
const viking=acquired('Viking Weapon Familiarity',4,'Pathfinder Player Core 2');
const striker=acquired('Reactive Striker',4,'Pathfinder Player Core');
const casesBySource=[
 {feat:bastion,action:'reaction:reactive-shield',target:'feats:w8Ycgeq2zfyshtoS'},
 {feat:sentry,action:'reaction:reactive-shield',target:'feats:w8Ycgeq2zfyshtoS'},
 {feat:viking,action:'reaction:shield-block',target:'feats:jM72TjJ965jocBV8'},
 {feat:striker,action:'reaction:reactive-strike',target:'actions:KAVf7AmRnbCAHrkT'}
] as const;
let grantCases=0;
for(const c of casesBySource)for(const level of [1,2,3,4,5,20])for(const metadata of ['valid','wrong-book','custom','wrong-category']){
 const owned={...c.feat,...(metadata==='wrong-book'?{sourceBook:'Homebrew'}:metadata==='custom'?{ruleStatus:'custom' as const}:metadata==='wrong-category'?{category:'General' as const}:{})};
 const owner={...hero,level,feats:[owned]};
 const actual=collectActionGrants(owner,'translated').filter(g=>g.actionId===c.action);
 assert.equal(actual.length,Number(level>=c.feat.level&&metadata==='valid'));
 if(actual.length){assert.equal(actual[0].source.id,c.target);assert.deepEqual(actual[0].grantParentIds,[owned.id]);}
 assert.equal(collectActionGrants(owner,'native').some(g=>g.actionId===c.action),false);
 grantCases++;
}
const multi=collectActionGrants({...hero,feats:[bastion,sentry]},'translated').filter(g=>g.actionId==='reaction:reactive-shield');
assert.equal(multi.length,1);assert.equal(multi[0].grantParentIds?.length,2);assert.equal(multi[0].grantRuleIds?.length,2);
const remaining=collectActionGrants({...hero,feats:[sentry]},'translated').filter(g=>g.actionId==='reaction:reactive-shield');
assert.equal(remaining[0].occurrenceId,multi[0].occurrenceId);assert.deepEqual(remaining[0].grantParentIds,[sentry.id]);
const readyHero={...hero,level:4,heldWeaponHands:{blade:1 as const},freeHands:1,weapons:[blade],feats:[striker]};
for(const phase of ['manipulate','ranged','departure','stationary'] as const){
 assert.equal(withMode('',()=>reactiveStrikeCandidates(enemy,enemy,[readyHero,enemy],phase,()=>true)).length,0);
 const reactions=withMode('?foundryRules=1',()=>reactiveStrikeCandidates(enemy,enemy,[readyHero,enemy],phase,()=>true));
 assert.equal(reactions.length,1);assert.equal(reactions[0].reactor.id,hero.id);
 assert.equal(withMode('?foundryRules=1',()=>reactiveStrikeCandidates(enemy,enemy,[{...readyHero,reactionAvailable:false},enemy],phase,()=>true)).length,0);
 assert.equal(withMode('?foundryRules=1',()=>reactiveStrikeCandidates(enemy,enemy,[readyHero,enemy],phase,()=>false)).length,0);
}
const shieldHero={...hero,level:4,freeHands:1,shieldHeld:true,shield:{name:'Test shield',acBonus:2,hardness:5,currentHp:100,maxHp:100},conditions:[],feats:[bastion]} as Combatant;
const defenseGeometry={...geometry,strike:{...geometry.strike,turnOwnerId:'enemy'}};
const lowAttack={...enemy,attacksThisTurn:0,weapons:[{...blade,attackBonus:3}]};
let reactionCases=0;
for(const source of [bastion,sentry]){
 const defender={...shieldHero,feats:[source]};
 const request=strikeRequest('grant-shield:'+source.id,'enemy','hero','blade');
 const initial=initialCombatantSnapshot([lowAttack,defender]);
 const disabled=withMode('',()=>dispatchCombatAction(initial,request,0,defenseGeometry,new SeededRandom(42))).snapshot;
 assert.equal(disabled.pending,undefined);
 const pending=withMode('?foundryRules=1',()=>dispatchCombatAction(initial,request,0,defenseGeometry,new SeededRandom(42))).snapshot;
 assert.ok(pending.pending);
 assert.equal(pending.pending.choices[0].actionId,'reaction:reactive-shield');
 const answer={id:'raise:'+source.id,transactionId:request.id,windowId:pending.pending.windowId,choiceId:pending.pending.choices[0].id};
 const raised=withMode('?foundryRules=1',()=>resumeCombatAction(JSON.parse(JSON.stringify(pending)),answer,pending.revision,defenseGeometry,new SeededRandom(0))).snapshot;
 assert.equal(raised.receipts[0].status,'completed');assert.equal(raised.state.find(c=>c.id==='hero')?.currentHp,100);
 assert.equal(raised.state.find(c=>c.id==='hero')?.reactionAvailable,false);
 assert.ok(raised.state.find(c=>c.id==='hero')?.conditions.some(c=>c.name==='Shield Raised'));
 reactionCases++;
}
const blockHero={...shieldHero,conditions:[{name:'Shield Raised' as const}],feats:[viking]};
const blockRequest=strikeRequest('grant-block','enemy','hero','blade'),blockInit=initialCombatantSnapshot([{...enemy,attacksThisTurn:0},blockHero]);
const blockPending=withMode('?foundryRules=1',()=>dispatchCombatAction(blockInit,blockRequest,0,defenseGeometry,new SeededRandom(42))).snapshot;
assert.ok(blockPending.pending);assert.equal(blockPending.pending.choices[0].actionId,'reaction:shield-block');
const blockResponse={id:'block-response',transactionId:blockRequest.id,windowId:blockPending.pending.windowId,choiceId:blockPending.pending.choices[0].id};
const blocked=withMode('?foundryRules=1',()=>resumeCombatAction(JSON.parse(JSON.stringify(blockPending)),blockResponse,blockPending.revision,defenseGeometry,new SeededRandom(1))).snapshot;
const unblocked=withMode('?foundryRules=1',()=>resumeCombatAction(blockPending,{...blockResponse,id:'decline',choiceId:null},blockPending.revision,defenseGeometry,new SeededRandom(999))).snapshot;
assert.equal(blocked.state.find(c=>c.id==='hero')!.currentHp,unblocked.state.find(c=>c.id==='hero')!.currentHp+5);
assert.equal(blocked.state.find(c=>c.id==='hero')!.reactionAvailable,false);
reactionCases++;
console.log(JSON.stringify({scope:'four additional acquired feat grants, native reaction discovery and defensive reaction transactions',grantCases,reactionCases,triggerPhases:4}));
