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
import {aimAreaAbility,routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {ancestryBreath,ancestryBreathModes,dragonbloodBreathSpec} from '../src/lib/rules/integration/dragonbloodBreath';
import {allowedExemplars} from '../src/lib/versatileHeritageChoices';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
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
// Powers that make an area save, aimed and rolled as the board does.
{
 const g=(actor:Combatant,now=1000,round=1)=>({...geo(actor.id,now,round).strike}) as never;
 const use=(actor:Combatant,foes:readonly Combatant[],sourceId:string,mode:string|undefined,roll:number,now=1000,round=1)=>{
  const state=[actor,...foes],aimed=aimAreaAbility(state,actor,{kind:'ancestry-breath',sourceId,...(mode?{mode}:{})},{aim:{x:4,y:3}},g(actor,now,round));
  if(!aimed?.choice)return;
  const run=routePlayerSaveAbility(initialCombatantSnapshot(state),'power',actor.id,aimed.choice,g(actor,now,round),dice([roll]));
  assert.ok(run.kind==='native'&&run.result.status==='completed',JSON.stringify(run).slice(0,500));
  const after=run.result.snapshot.state as Combatant[];
  return {aimed,me:of(after,actor.id),foe:of(after,brute.id),state:after};
 };
 const ready=(a:Combatant):Combatant=>({...a,actionsRemaining:3});
 const LOW=.01,MID=.3,id=(name:string)=>lookupCompendiumFeat(name)!.sourceId!;
 const given=(r:ReturnType<typeof use>)=>r!.foe.conditions.map(c=>c.name+(c.value??'')).sort();
 const oni=hero9('Human','Hungerseed',['Storming Gaze']),gaze=use(oni,[brute],id('Storming Gaze'),'sonic',MID)!;
 assert.ok(hurt(gaze)>0&&gaze.me.actionsRemaining===1);
 assert.equal(use(ready(gaze.me),[brute],id('Storming Gaze'),'sonic',MID,1006,2),undefined,'recharging');
 assert.ok(use(ready(gaze.me),[brute],id('Storming Gaze'),'sonic',MID,1030,6));
 const shisk=hero9('Shisk','Quillcoat Shisk',['Quill Spray']),spray=use(shisk,[brute],id('Quill Spray'),undefined,LOW)!;
 assert.deepEqual(spray.foe.conditions.map(c=>[c.name,c.damageFormula,c.damageType]),[['Persistent Damage','5','bleed']]);
 assert.equal(use(ready(spray.me),[brute],id('Quill Spray'),undefined,LOW,80000,9),undefined,'once a day');
 const bot=hero9('Automaton','Sharpshooter Automaton',['Rain of Bolts']),pal={...hero('Human','Versatile Human',[]),id:'comb-pc-b',sourceCharacterId:'b',x:2,y:3} as Combatant;
 const bolts=use(bot,[brute,pal],id('Rain of Bolts'),'emanation',MID)!;
 assert.deepEqual([...bolts.aimed.targetIds],[brute.id],'only foes');
 assert.ok(use(bot,[brute],id('Rain of Bolts'),'cone',MID));
 for(const [who,name] of [[hero9('Leshy','Root Leshy',['Spore Cloud']),'Spore Cloud'],[hero9('Ghoran','Ancient Ash',['Perfume Cloud']),'Perfume Cloud']] as const){
  assert.deepEqual([given(use(who,[brute],id(name),undefined,LOW)),given(use(who,[brute],id(name),undefined,.5))],[['Blinded'],['Dazzled']],name);
  assert.deepEqual(use(who,[{...brute,traits:['plant']},pal],id(name),undefined,LOW)!.aimed.targetIds,[pal.id],'plants are immune, allies are not');
  const once=use(who,[brute],id(name),undefined,LOW)!;
  assert.ok(!use(ready(once.me),[brute],id(name),undefined,LOW,1060,11)&&use(ready(once.me),[brute],id(name),undefined,LOW,4600,601),'once an hour');
 }
 const fly=hero9('Sprite','Luminous Sprite',['Darklands Light','Luminous Flash']);
 assert.deepEqual(given(use(fly,[brute],id('Luminous Flash'),undefined,LOW)),['Blinded','Dazzled']);
 const gem=hero9('Sarangay','Vrishabha Sarangay',['Paralyzing Jewel']);
 assert.deepEqual([given(use(gem,[{...brute,level:9}],id('Paralyzing Jewel'),undefined,LOW)),given(use(gem,[{...brute,level:12}],id('Paralyzing Jewel'),undefined,.3))],[['Paralyzed'],['Stunned1']]);
 assert.deepEqual(given(use(hero9('Merfolk','Abyssal Merfolk',['Tears of Pearl']),[brute],id('Tears of Pearl'),undefined,LOW)),['Slowed2']);
 const siren=hero9('Merfolk','Abyssal Merfolk',['Siren Song'],{skills:{performance:18},skillRanks:{performance:4}} as never);
 assert.deepEqual(given(use(siren,[brute],id('Siren Song'),undefined,LOW)),['Fascinated','Stupefied2']);
 assert.equal(use({...siren,skillRanks:{}} as Combatant,[brute],id('Siren Song'),undefined,LOW),undefined,'expert in Performance');

 // Breath upgrades.
 const benefactor={koboldBreathBenefactor:{damageType:'fire',shape:'cone',save:'reflex',tradition:'arcane'}},kobold=hero9('Kobold','Dragonscaled Kobold',['Kobold Breath','Breath Unleashed'],{versatileChoices:benefactor} as never);
 const wide=use(kobold,[{...brute,x:8}],id('Kobold Breath'),'unleashed',MID)!;
 assert.deepEqual([wide.aimed.targetIds.length,use(kobold,[{...brute,x:8}],id('Kobold Breath'),'plain',MID)!.aimed.targetIds.length],[1,0],'30 feet, not 15');
 assert.equal(use(ready(wide.me),[brute],id('Kobold Breath'),'plain',MID,1060,11),undefined,'none for an hour');
 assert.deepEqual([ancestryBreathModes(kobold,id('Kobold Breath'))?.length,ancestryBreathModes({...kobold,feats:kobold.feats!.slice(0,1)},id('Kobold Breath'))],[2,undefined]);
 const drake=hero9('Dragonet','Homing Drake',['Dragonet Breath','Inhale, Exhale!']),clock={encounterId:'field',round:1,nowSeconds:1000},deep=ancestryBreath(drake,id('Inhale, Exhale!'),clock),shallow=ancestryBreath(drake,id('Dragonet Breath'),clock);
 assert.ok(typeof deep==='object'&&typeof shallow==='object');
 assert.deepEqual([deep,shallow].map(b=>[b.actions,b.target.rangeFt,b.damage[0].formula]),[[3,35,'6d4'],[2,30,'5d4']]);
 const blood=hero9('Human','Dragonblood',['Breath of the Dragon (Dragonblood)','Formidable Breath'],{versatileChoices:{exemplar:'Cinder (Red)'}} as never),exemplar=allowedExemplars(blood.feats??[]).find(e=>e.shape==='cone')!;
 const spec=dragonbloodBreathSpec({...blood,versatileChoices:{exemplar:exemplar.dragon}} as Combatant);
 assert.deepEqual([spec?.range,spec?.die],[30,6]);
}
console.log('Level 9 ancestry feats passed');
