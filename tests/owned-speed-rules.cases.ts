import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {readFileSync} from 'node:fs';
import {ownedRuleSpeed,type OwnedSpeedKind} from '../src/lib/rules/imports/ownedSpeedRules';
import {reviewedFlySpeed} from '../src/lib/rules/combat/reachability';
import {reviewedClimbSpeed} from '../src/lib/rules/combat/movementTraversal';
import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {ownedRuleSenseRange} from '../src/lib/rules/imports/ownedSenseRules';
import {impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {BURROW,burrowDestinations,burrowRequest,reviewedBurrowSpeed} from '../src/lib/rules/integration/burrowMovement';

const records=(JSON.parse(readFileSync(new URL('../src/data/compendium/owned-rule-inventory.json',import.meta.url),'utf8')) as {records:{id:string;name:string}[]}).records;
const live:Record<OwnedSpeedKind,(c:Combatant)=>number|undefined>={fly:reviewedFlySpeed,climb:reviewedClimbSpeed,swim:reviewedSwimSpeed,burrow:reviewedBurrowSpeed};
const pc=(id:string,over:Partial<Combatant>={},extra?:string)=>({id:'pc',sourceCharacterId:'pc',name:'Hero',side:'pc',className:'Fighter',level:20,speedFt:25,conditions:[],weapons:[],skills:{},skillRanks:{},
 feats:[{name:records.find(r=>r.id===id)!.name,level:1,category:'General',publishedFeatSourceId:id,...(extra?{extra}:{})}],...over}) as unknown as Combatant;

// permanent Speeds from the feat's own rule reach the live movement readers.
const rows:[string,OwnedSpeedKind,number][]=[
 ['feats:01gapNO8U6kbLSbD','fly',25],['feats:fhpCUQUKRNtJMnf6','fly',25],['feats:CYSH4aFmzH9PM3sm','fly',25],['feats:4CF5zlYC7WHX8mwG','fly',25],
 ['feats:4Ai8aNHYw7oEj7eE','climb',15],['feats:MD33E76f2olLnDZb','climb',12],['feats:I1xq9TDYRHNtqzGz','swim',25],['feats:8H72RC7QI1i8wjJ1','burrow',15],
];
for(const [id,kind,feet] of rows){
 assert.equal(live[kind](pc(id)),feet,id+' '+kind);
 assert.equal(live[kind](pc(id,{side:'enemy'})),undefined,'creatures use their own published Speeds');
}
assert.equal(reviewedFlySpeed(pc('feats:CYSH4aFmzH9PM3sm',{speedFt:40})),40,'equal to the land Speed');
// a form, shape or place nobody states grants nothing.
for(const [id,kind] of [['feats:5Unc9AhGAAw1klFN','climb'],['feats:lzCObPONWqrcmt30','climb'],['feats:RtqMWOyfNoruyoxK','fly'],['feats:2wLfchKVDSKBOIpV','fly']] as const)assert.equal(ownedRuleSpeed(pc(id),kind),undefined,id);
// Lighter than Air works only while cursebound.
assert.equal(ownedRuleSpeed(pc('feats:Vcn3fPJU8HMEkON5'),'fly'),undefined);
assert.equal(ownedRuleSpeed(pc('feats:Vcn3fPJU8HMEkON5',{conditions:[{name:'Cursebound',value:1}],speedFt:15} as Partial<Combatant>),'fly'),20);
// War Conditioning is the player's choice, never picked here.
assert.equal(ownedRuleSpeed(pc('feats:S1Z5dFAkMKkFSofk'),'climb'),undefined);
assert.equal(ownedRuleSpeed(pc('feats:S1Z5dFAkMKkFSofk',{},'climb'),'climb'),20);
assert.equal(ownedRuleSpeed(pc('feats:S1Z5dFAkMKkFSofk',{},'climb'),'swim'),undefined);
// senses from feats find creatures in the live visibility reader, within their range.
{
 const target=(x:number,traits:string[]=[])=>({...pc('feats:8H72RC7QI1i8wjJ1'),id:'foe',side:'enemy',x,y:0,zFt:0,traits}) as unknown as Combatant,at=(id:string)=>pc(id,{x:0,y:0,zFt:0});
 const sensed=(id:string,x:number,traits?:string[])=>impreciseArchetypeSense(at(id),target(x,traits),new Map());
 assert.deepEqual([sensed('feats:nkU7tWNTNaQKK1iU',6),sensed('feats:nkU7tWNTNaQKK1iU',7),sensed('feats:nkU7tWNTNaQKK1iU',6,['undead'])],['scent',undefined,undefined]);
 assert.deepEqual([sensed('feats:InTchkd50pzQok3f',3),sensed('feats:InTchkd50pzQok3f',4)],['tremorsense',undefined]);
 assert.deepEqual([sensed('feats:5JmzFpI488FXsnKP',6,['undead']),sensed('feats:5JmzFpI488FXsnKP',6,['construct'])],['lifesense',undefined]);
 assert.deepEqual([4,9,20].map(level=>ownedRuleSenseRange({...at('feats:CBJ3GZZsrAXioDNM'),level},'tremorsense')),[5,10,15],'the range grows by level');
}
// a character burrows on the board and surfaces again, one action each, and only with the feat.
{
 const encounter={id:'soil',gridWidth:8,gridHeight:8,ambientLight:'bright',tiles:[],enemies:[]} as never,tileMap=new Map();
 const g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'pc',defensiveWindows:true,outcomeWindows:true,nowSeconds:0}} as never;
 const digger=pc('feats:8H72RC7QI1i8wjJ1',{x:2,y:2,zFt:0,size:'Medium',currentHp:50,maxHp:50,tempHp:0,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,defeated:false,saves:{fortitude:10,reflex:10,will:10},perception:10} as Partial<Combatant>);
 assert.ok(burrowDestinations([digger],digger,g).every(d=>!d.surface&&d.cost<=15));
 assert.deepEqual(burrowDestinations([{...digger,feats:[]}],{...digger,feats:[]},g),[]);
 const start=initialCombatantSnapshot([digger]),down=dispatchCombatAction(start,burrowRequest(BURROW+'-down','pc',3,2,false),0,g,{next:()=>.5}).snapshot;
 assert.deepEqual([down.state[0].x,down.state[0].burrowDepthFt,down.state[0].actionsRemaining],[3,5,2]);
 const up=dispatchCombatAction(down,burrowRequest(BURROW+'-up','pc',4,2,true),down.revision,g,{next:()=>.5}).snapshot;
 assert.deepEqual([up.state[0].x,up.state[0].burrowDepthFt,up.state[0].actionsRemaining],[4,undefined,1]);
}
