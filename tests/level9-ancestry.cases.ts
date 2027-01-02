import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {blastResistance} from '../src/lib/ancestryCombatPassives';
import {reviewedAncestrySaveModifiers} from '../src/lib/ancestrySaveRules';
import {ancestryFeatBonusGrants} from '../src/lib/ancestryFeatEffects';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {ancestrySwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {characterAquaticPhysiology} from '../src/lib/rules/combat/aquaticPhysiology';
import {nativeBuilderSpeedBonus} from '../src/lib/rules/integration/reviewedDerivedSpeed';
import {brute,dice,geo,hero,of,strike} from './level5-ancestry.cases';

/** Level 9 ancestry feats (and the last of level 5) played through the same engine as the level 5 cases. */
export const hero9=(ancestry:string,heritage:string,feats:readonly string[],patch:Partial<Combatant>={}):Combatant=>hero(ancestry,heritage,feats,{level:9,...patch});
/** The hero Strikes the brute with its own weapon; no prompt is answered. */
export function smite(pc:Combatant,rolls:readonly number[]=[.5],foe:Partial<Combatant>={},others:readonly Combatant[]=[]){
 const g=geo(pc.id),random=dice(rolls);
 let run=dispatchCombatAction(initialCombatantSnapshot([pc,{...brute,...foe},...others]),strikeRequest('s',pc.id,brute.id,pc.weapons[0].id),0,g,random);
 while(run.snapshot.pending)run=resumeCombatAction(run.snapshot,combatPromptDecision(pendingCombatPrompt(run.snapshot)!,null),run.snapshot.revision,g,random) as typeof run;
 assert.ok(run.snapshot.revision>0,JSON.stringify(run.route).slice(0,400));
 return {pc:of(run.snapshot.state,pc.id),foe:of(run.snapshot.state,brute.id),state:run.snapshot.state};
}
const CRIT=[.99,.5],HIT=[.1,.5];
const names=(c:Combatant)=>c.conditions.map(k=>k.name);
const hurt=(r:{foe:Combatant})=>300-r.foe.currentHp;
const armed=(name:string,patch:Partial<WeaponAttack>):Partial<Combatant>=>({weapons:[{...brute.weapons[0],id:'own',name,attackBonus:15,damageDice:1,damageDie:6,damageType:'piercing',damageBonus:4,...patch} as WeaponAttack]});

// What a critical hit leaves behind.
{
 const giant=hero9('Yaksha','Weeping Yaksha',['Fiend-Trampling Stature']);
 const prone={conditions:[{name:'Prone' as const}]};
 const no=smite(giant,CRIT,prone).foe.conditions.find(c=>c.name==='No Reactions');
 assert.deepEqual([no?.expiresOnId,no?.expiresAt],[giant.id,'start']);
 assert.ok(!names(smite(giant,CRIT).foe).includes('No Reactions')&&!names(smite(giant,[.1,.5],prone).foe).includes('No Reactions'));
 const warden=hero9('Dwarf','Death Warden Dwarf',["Tomb-Watcher's Glare"]),undead={traits:['undead']};
 assert.ok(names(smite(warden,CRIT,undead).foe).includes('Enfeebled'));
 assert.ok(!names(smite(warden,CRIT).foe).includes('Enfeebled')&&!names(smite(warden,[.1,.5],undead).foe).includes('Enfeebled'));
 const rat=hero9('Ratfolk','Deep Rat',['Cornered Fury'],{size:'Small'} as never);
 const big=strike([rat],undefined,[.99,.5],{foe:{size:'Large'} as never}).foe.conditions.find(c=>c.name==='Off-Guard');
 assert.deepEqual([big?.vsId,big?.expiresOnId],[rat.id,rat.id]);
 assert.ok(!names(strike([rat],undefined,[.99,.5],{foe:{size:'Small'} as never}).foe).includes('Off-Guard'));
}
// Extra damage.
{
 const dusk=(feats:string[],potency=0)=>hero9('Human','Duskwalker',feats,armed('Spear',{potency}));
 assert.equal(hurt(smite(dusk(['Quietus Strikes']),HIT))-hurt(smite(dusk([]),HIT)),1);
 assert.equal(hurt(smite(dusk(['Quietus Strikes'],3),HIT))-hurt(smite(dusk([],3),HIT)),2);
 assert.equal(hurt(smite(dusk(['Quietus Strikes']),HIT,{traits:['undead']}))-hurt(smite(dusk([]),HIT,{traits:['undead']})),1);
 assert.equal(hurt(smite(dusk(['Quietus Strikes']),HIT,{traits:['construct']}))-hurt(smite(dusk([]),HIT,{traits:['construct']})),0,'neither living nor undead');
 const quills=armed('Quills',{traits:['unarmed'],group:'brawling'} as never),shisk=hero9('Shisk','Quillcoat Shisk',['Piercing Quills'],quills);
 const bleeds=(c:Combatant)=>c.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='bleed');
 assert.ok(bleeds(smite(shisk,CRIT).foe)&&!bleeds(smite(shisk,HIT).foe));
 assert.ok(!bleeds(smite({...shisk,...armed('Spear',{})},CRIT).foe),'quills only');
 const jaws=armed('Jaws',{traits:['unarmed'],group:'brawling'} as never),goblin=hero9('Goblin','Razortooth Goblin',['Fang Sharpener','Hungry Goblin'],{weapons:[{...jaws.weapons![0],id:'ancestry-heritage-razortooth-jaws'}]});
 const fed=smite(goblin,CRIT);
 assert.ok(bleeds(fed.foe),'Fang Sharpener makes the wound bleed');
 assert.equal(fed.pc.tempHp,4);
 assert.ok(!smite(goblin,HIT).pc.tempHp);
}
// Two allies within reach.
for(const [ancestry,heritage,feat] of [['Athamaru','Coral Athamaru','Sea Swarmer'],['Hobgoblin','Elfbane Hobgoblin','Squad Tactics'],['Human','Beastkin','Pack Tactics']] as const){
 const pc=hero9(ancestry,heritage,[feat]),pal=(n:number,x:number,y:number)=>({...hero('Human','Versatile Human',[]),id:'comb-pc-'+n,sourceCharacterId:'p'+n,x,y}) as Combatant;
 const near=[pal(1,3,2),pal(2,3,4)],far=[pal(1,3,2),pal(2,0,0)];
 const off=(who:Combatant,party:Combatant[])=>isFlankedBy(brute,who,[who,...party,brute]);
 assert.deepEqual([off(pc,near),off(pc,far),off({...pc,feats:[]},near),off(near[0],[pc,near[1]])],[true,false,false,false],feat);
}
// Resistances, saves and Armor Class.
{
 const sheet=(level:number)=>({...hero9('Sarangay','Vrishabha Sarangay',['Warding Jewel']),ancestry:'Sarangay',heritage:'Vrishabha Sarangay',level}) as never;
 const jewel=(level:number)=>blastResistance(sheet(level)).map(r=>[r.type,r.value]);
 assert.deepEqual([jewel(5),jewel(9)],[[['piercing',2],['slashing',1]],[['piercing',3],['slashing',2]]]);
 const orc=hero9('Orc','Battle-Ready Orc',['Pervasive Superstition']),value=(a:Combatant,traits:string[],inflicts?:string[])=>reviewedAncestrySaveModifiers(a,'will',traits,undefined,inflicts).map(m=>[m.type,m.value]);
 assert.deepEqual([value(orc,['magical']),value(orc,['poison'])],[[['circumstance',1]],[]]);
 const drake=hero9('Human','Dragonblood',['Arcane Dragonblood','Traditional Resistances']);
 assert.deepEqual([value(drake,['arcane']),value(drake,['arcane','sleep']),value(drake,['arcane'],['Paralyzed']),value(drake,['divine'])],[[['status',1]],[['status',2]],[['status',2]],[]]);
 const ac=(traits:string[])=>getEffectiveAC(drake,brute,[drake,brute],new Map(),{effectTraits:traits} as never);
 assert.equal(ac(['arcane']).ac-ac(['divine']).ac,1);
}
// Senses, Speeds and bonus feats.
{
 const sense=(a:Combatant)=>impreciseArchetypeSense(a,{...brute,traits:['construct']},new Map());
 assert.equal(sense(hero9('Human','Oread',['Earthsense'])),'tremorsense');
 assert.equal(sense(hero9('Fleshwarp','Mutated Fleshwarp',['Uncanny Awareness'])),'motion sense');
 assert.equal(sense(hero9('Human','Oread',[])),undefined);
 const aqua=['Aqueous Dragonblood','Home in the Deep'],diver=hero9('Human','Dragonblood',aqua);
 assert.equal((ancestrySwimSpeed(diver)??0)-(ancestrySwimSpeed({...diver,feats:diver.feats!.slice(0,1)})??0),15);
 assert.equal(characterAquaticPhysiology({ancestry:'Human',heritage:'Dragonblood',feats:diver.feats,level:9} as never),'amphibious');
 const muse=hero9('Human','Nephilim',['Call of Elysium']).feats!,elf=hero9('Elf','Cavern Elf',['Nimble Elf']).feats!;
 assert.deepEqual([nativeBuilderSpeedBonus(muse),nativeBuilderSpeedBonus([...elf,...muse])],[5,5]);
 const granted=(ancestry:string,heritage:string,name:string)=>ancestryFeatBonusGrants(hero9(ancestry,heritage,[name]).feats!).map(g=>g.name);
 assert.deepEqual([granted('Human','Nephilim',"Hero's Wings"),granted('Human','Versatile Human','I Will Return')],[['Glad-Hand'],['Diehard']]);
}
console.log('Level 9 ancestry passives passed');
