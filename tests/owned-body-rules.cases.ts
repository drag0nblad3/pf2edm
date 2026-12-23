import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {ownedMaximumHpBonus,ownedRecoveryDcReduction} from '../src/lib/rules/imports/ownedVitalityRuntime';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';

const records=(JSON.parse(readFileSync(new URL('../src/data/compendium/owned-rule-inventory.json',import.meta.url),'utf8')) as {records:{id:string;name:string;level?:number}[]}).records;
const feat=(id:string)=>{const r=records.find(x=>x.id===id)!;return {name:r.name,level:r.level??1,category:'General',publishedFeatSourceId:id,actions:'passive'};};
const pc=(ids:string[],over:Record<string,unknown>={})=>({id:'pc',sourceCharacterId:'pc',name:'Hero',side:'pc',className:'Fighter',level:20,speedFt:25,nativeArchetypeSpeedBaseline:true,x:0,y:0,zFt:0,size:'Medium',
 currentHp:200,maxHp:200,tempHp:0,conditions:[],weapons:[],skills:{},skillRanks:{},saves:{fortitude:10,reflex:10,will:10},playerAttributes:{str:4,con:4},wearingArmor:false,feats:ids.map(feat),...over}) as unknown as Combatant;
const foe=(over:Record<string,unknown>={})=>pc([],{id:'foe',side:'enemy',sourceCharacterId:undefined,className:undefined,level:10,x:1,traits:[],...over});
const taken=(target:Combatant,damageType:string,source=foe(),extra:Record<string,unknown>={})=>200-applyCombatDamage([target,source],{targetId:'pc',rawDamage:30,damageType,extra:{attackerId:source.id,strike:true,...extra}} as never,undefined,()=>1).state.find(c=>c.id==='pc')!.currentHp;

// resistances reach the damage a character really takes, and only the printed types.
for(const [id,type,value,other] of [
 ['feats:FqZKSSBU7M4zhsXM','void',5,'cold'],['feats:arlZTqfppOAXBhdw','cold',15,'fire'],['feats:UojXcKf98oAFJUE0','slashing',4,'bludgeoning'],
 ['feats:RXs4YB6Kie4MbgDs','mental',10,'slashing'],['feats:YCqHaqn0TxdiGxiW','sonic',7,undefined],
] as const){
 assert.equal(taken(pc([id]),type),30-value,id+' '+type);
 if(other)assert.equal(taken(pc([id]),other),30,id+' leaves '+other);
}
assert.equal(taken(pc(['feats:xoB4RDYkdAALt0U4']),'cold'),30,'Magical Resistance waits for the chosen energy');
// the attacker decides Scars and Sacred Defender.
assert.deepEqual([['devil'],['demon']].map(traits=>taken(pc(['feats:97zURBF7RiVcbBsQ']),'slashing',foe({traits}))),[20,30]);
assert.deepEqual([['unholy'],['holy'],[]].map(traits=>taken(pc(['feats:JaBDNtNYYDfTGYad'],{traits:['holy']}),'slashing',foe({traits}))),[20,25,25]);
// one resistance per archetype feat, except against adamantine.
{
 const stone=pc(['feats:MxNb97qr1yMhbjiP']);
 assert.deepEqual(projectPacketDefenses(stone).materialResistances,[{type:'physical',value:1,exceptMaterials:['adamantine']}]);
 const hit=(materials:string[])=>taken(stone,'slashing',foe(),{damageSource:{magical:false,ghostTouch:false,materials}});
 assert.deepEqual([hit([]),hit(['adamantine'])],[29,30]);
}
// Hit Points stack with Toughness, and the recovery DC is the printed one.
assert.deepEqual([[],['feats:COP89tjrNhEucuRW'],['feats:COP89tjrNhEucuRW','feats:AmP0qu7c5dlBSath']].map(ids=>[ownedMaximumHpBonus(pc(ids)),ownedRecoveryDcReduction(pc(ids))]),[[0,0],[20,1],[40,4]]);
assert.equal(ownedMaximumHpBonus(pc(['feats:jc7FwozKhGJsp8Fp'])),0);
// status bonuses to Speed: best one only, by armor, and never on top of an imported total.
{
 const speed=(ids:string[],over={})=>{const c=pc(ids,over);return movementAllowanceFt(c,[c],'stride');};
 assert.equal(speed(['feats:TGFbFyv0AUi5gAGO']),35);
 assert.equal(speed(['feats:TGFbFyv0AUi5gAGO'],{wearingArmor:true,wornArmorCategory:'light'}),25);
 assert.equal(speed(['feats:0Gao1ez4dGH6dIZ2'],{wearingArmor:true,wornArmorCategory:'light'}),35);
 assert.equal(speed(['feats:0Gao1ez4dGH6dIZ2'],{wearingArmor:true,wornArmorCategory:'medium'}),25);
 assert.equal(speed(['feats:dwL0Y0P2x4pn2cft','feats:Wo0HNBh6CCgPN3Co']),35);
 assert.equal(speed(['feats:Wo0HNBh6CCgPN3Co'],{nativeArchetypeSpeedBaseline:undefined}),25);
}
const attack=(name:string,over:Partial<WeaponAttack>={})=>({id:'w',name,group:'brawling',weaponCategory:'unarmed',traits:['Unarmed'],damageType:'slashing',damageDie:6,damageDice:1,damageBonus:0,attackBonus:30,isRanged:false,reachFt:5,reload:0,propertyRunes:[],potency:0,striking:0,damageSourceInventory:{materials:[],propertyRunesKnown:true},...over}) as WeaponAttack;
const sword=attack('Longsword',{group:'sword',weaponCategory:'martial',traits:['Versatile P']});
// what a Strike counts as.
{
 const facts=(id:string,w:WeaponAttack,targetTraits:string[]=[],over={})=>strikeDamageSource(pc([id],over),w,{targetTraits});
 assert.deepEqual([facts('feats:MOAThpfl92zO5p08',sword)?.ghostTouch,facts('feats:MOAThpfl92zO5p08',attack('Fist'))?.ghostTouch],[true,false],'weapons only');
 assert.deepEqual([facts('feats:r1um0cn7MRIMLqcq',sword,['incorporeal'])?.ghostTouch,facts('feats:r1um0cn7MRIMLqcq',sword)?.ghostTouch,facts('feats:r1um0cn7MRIMLqcq',sword)?.magical],[true,false,true]);
 assert.equal(facts('feats:6dlwZBjBnKtuq9HD',sword)?.sanctification,'holy');
 assert.deepEqual([['unholy'],[]].map(traits=>facts('feats:UChWjUmCHLTny5QA',attack('Fist'),[],{traits})?.sanctification),['unholy',undefined]);
 const monk=pc([],{className:'Monk'});
 assert.deepEqual([...strikeDamageSource(monk,attack('Fist'))!.materials!].sort(),['adamantine','cold-iron','silver']);
 assert.deepEqual(strikeDamageSource({...monk,level:8},attack('Fist'))!.materials,[]);
}
// critical hits: named attacks only, once, and never doubled.
{
 const rolled=(ids:string[],w:WeaponAttack,crit:boolean,over={})=>planStrikeDamage(pc(ids,over),foe(),w,[],1,crit,false,false,undefined,()=>1);
 const bleed=(ids:string[],w:WeaponAttack,crit=true)=>rolled(ids,w,crit).persistentOnHit.map(p=>p.formula+' '+p.type);
 assert.deepEqual(bleed(['feats:IZupJre7o5We2VrK'],attack('Fangs')),['3d6 bleed']);
 assert.deepEqual([bleed(['feats:IZupJre7o5We2VrK'],attack('Fangs'),false),bleed(['feats:IZupJre7o5We2VrK'],attack('Claw')),bleed(['feats:G6rCbMrHacYWNu1K'],attack('Claws'))],[[],[],['1d4 poison']]);
 assert.deepEqual(bleed(['feats:oNHmfpe8ezZ3eKDD'],sword),['2d6 bleed']);
 assert.deepEqual(bleed(['feats:oNHmfpe8ezZ3eKDD'],attack('Longbow',{group:'bow',weaponCategory:'martial',traits:[],isRanged:true})),[]);
 const hurt={conditions:[{name:'Doomed',value:1},{name:'Wounded',value:2}]};
 assert.equal(rolled(['feats:W0JwZEe2uJnSGZRN'],sword,false,hurt).baseDmg-rolled([],sword,false,hurt).baseDmg,3);
 assert.equal(rolled(['feats:Ih85PWZSVTwU0xkI'],sword,false,hurt).baseDmg-rolled([],sword,false,hurt).baseDmg,6);
 assert.equal(rolled(['feats:Ih85PWZSVTwU0xkI'],sword,false).baseDmg,rolled([],sword,false).baseDmg);
}
{
 const caster=(ids:string[],playerAncestry='Anadi')=>pc(ids,{className:'Wizard',playerAncestry});
 const bow=attack('Longbow',{group:'bow',weaponCategory:'martial',traits:[],isRanged:true});
 assert.deepEqual([criticalSpecializationActive(caster(['feats:m2C99WJ3ms0d7ZQr']),bow),criticalSpecializationActive(caster(['feats:m2C99WJ3ms0d7ZQr']),sword),criticalSpecializationActive(caster([]),bow)],[true,false,false]);
 assert.deepEqual([criticalSpecializationActive(caster(['feats:PWKFdaNghx1YMKlA']),attack('Fangs')),criticalSpecializationActive(caster(['feats:PWKFdaNghx1YMKlA'],'Human'),attack('Fangs'))],[true,false]);
}
console.log('Owned body and Strike rules passed.');
