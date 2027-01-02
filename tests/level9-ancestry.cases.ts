import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {blastResistance} from '../src/lib/ancestryCombatPassives';
import {reviewedAncestrySaveModifiers} from '../src/lib/ancestrySaveRules';
import {ancestryFeatBonusGrants} from '../src/lib/ancestryFeatEffects';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {getTargetVisibilityState,impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {ancestrySwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {characterAquaticPhysiology} from '../src/lib/rules/combat/aquaticPhysiology';
import {nativeBuilderSpeedBonus} from '../src/lib/rules/integration/reviewedDerivedSpeed';
import {aimAreaAbility,routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {ancestryBreath,ancestryBreathModes,dragonbloodBreathSpec} from '../src/lib/rules/integration/dragonbloodBreath';
import {allowedExemplars} from '../src/lib/versatileHeritageChoices';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {movementAllowanceFt,reviewedFlySpeed} from '../src/lib/rules/combat/reachability';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {applyNativeSaveResponses,resolveNativeSaveResponses,saveResponseData,type SaveResponseContext} from '../src/lib/rules/integration/nativeSaveResponses';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {ancestrySocialModifiers} from '../src/lib/ancestrySocialPassives';
import {characterBulkProjection} from '../src/lib/inventoryEncumbrance';
import {saocAstrologyRequest} from '../src/lib/rules/integration/ancestryActionsBatch';
import {shieldBlockHardness} from '../src/lib/playerEquipmentRules';
import {aidValue,planSkillAid,saveAiders} from '../src/lib/rules/integration/preparedAid';
import {grantedActionCards} from '../src/components/buildTacticalActionList';
import {emitDefensiveOdorRequest} from '../src/lib/rules/integration/ancestryActions';
import {ownedVitality} from '../src/lib/rules/imports/ownedVitalityRuntime';
import {ancestryWeaknesses} from '../src/lib/ancestryCombatPassives';
import {applyUnexpectedShift} from '../src/lib/ancestryReactions';
import {chosenNaturalStrikes} from '../src/lib/ancestryAcquisition';
import {skillActionContributions} from '../src/lib/rules/combat/skillActionContributions';
import {blast,brute,field,dice,geo,hero,lost,of,offers,strike} from './level5-ancestry.cases';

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
// Actions: a benefit for a while, healing, venom, and effects on a foe.
{
 const id=(name:string)=>lookupCompendiumFeat(name)!.sourceId!;
 const act=(name:string,party:readonly Combatant[],o:{target?:string;mode?:string;rolls?:readonly number[];now?:number;round?:number;ambientLight?:string}={})=>{
  const pc=party[0],g=geo(pc.id,o.now,o.round),random=dice(o.rolls??[.5]);
  const at=o.ambientLight?{...g,encounter:{...g.encounter,ambientLight:o.ambientLight},strike:{...g.strike,encounter:{...g.encounter,ambientLight:o.ambientLight}}} as never:g;
  let run=dispatchCombatAction(initialCombatantSnapshot([...party]),l4ClassFeatRequest('a',pc.id,id(name),o.target?[o.target]:[],o.mode?{mode:o.mode}:{}),0,at,random);
  while(run.snapshot.pending)run=resumeCombatAction(run.snapshot,combatPromptDecision(pendingCombatPrompt(run.snapshot)!,null),run.snapshot.revision,at,random) as typeof run;
  const state=run.snapshot.state as Combatant[],foe=state.find(c=>c.id===brute.id)!;
  return {ok:run.snapshot.revision>0,why:JSON.stringify(run.route,(k,v)=>k==='snapshot'?undefined:v).slice(0,400),state,pc:of(state,pc.id),foe};
 };
 const acOf=(c:Combatant)=>getEffectiveAC(c,null,[c],new Map()).ac;
 const did=(...a:Parameters<typeof act>)=>{const r=act(...a);assert.ok(r.ok,a[0]+': '+r.why);return r;};
 const fresh=(c:Combatant)=>({...c,actionsRemaining:3}) as Combatant;
 // Every one is owned: without the feat it is refused.
 const ac=(name:string,ancestry:string,heritage:string,more:string[]=[])=>{const a=hero9(ancestry,heritage,[name,...more]),r=did(name,[a,brute]);assert.ok(!act(name,[{...a,feats:[]},brute]).ok,name);return acOf(r.pc)-acOf(a);};
 assert.deepEqual([ac('Bristle','Shisk','Quillcoat Shisk'),ac('Sheltering Wing','Human','Dragonblood',["Dragon's Flight"])],[1,2]);
 const quilled=hero9('Shisk','Quillcoat Shisk',['Bristle'],armed('Quills',{traits:['unarmed'],group:'brawling'} as never)),bristled=fresh(did('Bristle',[quilled,brute]).pc);
 assert.equal(hurt(smite(bristled,HIT))-hurt(smite(quilled,HIT)),1);
 const winged=did('Sheltering Wing',[hero9('Human','Dragonblood',['Sheltering Wing',"Dragon's Flight"]),brute]).pc,save=(spell:boolean)=>resolveRolledEffectSave(winged,'will',10,20,['mental'],[],[],spell?{spellOrigin:{id:brute.id,side:'enemy'}}:{}).rollTotal;
 assert.equal(save(true)-save(false),2,'against spells only');
 const dwarf=hero9('Dwarf','Rock Dwarf',['Echoes in Stone']),sense=(c:Combatant,x:number)=>impreciseArchetypeSense(c,{...brute,x},new Map());
 const echo=did('Echoes in Stone',[dwarf,brute]).pc;
 assert.deepEqual([sense(dwarf,6),sense(echo,6),sense(echo,9),act('Echoes in Stone',[{...dwarf,zFt:20} as Combatant,brute]).ok],[undefined,'tremorsense',undefined,false]);
 for(const [name,ancestry,heritage] of [['Shadow Sight','Fetchling','Deep Fetchling'],["Dissolution's Sight",'Wayang','Moth Wayang']] as const)assert.ok(did(name,[hero9(ancestry,heritage,[name]),brute]).pc.compiledEffects?.groups.length,name);
 for(const [name,ancestry,heritage] of [['Nanite Shroud','Android','Artisan Android'],['Extraplanar Haze','Human','Nephilim'],['Veil of the First World','Elf','Cavern Elf'],['Plane Step','Jotunborn','Warder Jotunborn']] as const)
  assert.equal(getTargetVisibilityState(brute,did(name,[hero9(ancestry,heritage,[name]),brute]).pc,field,new Map(),[],[]).state,'concealed',name);
 for(const [name,ancestry,heritage] of [['Divine Wings','Human','Nephilim'],['Wings of Air','Human','Sylph'],['Arcane Propulsion','Automaton','Hunter Automaton']] as const){
  const r=did(name,[hero9(ancestry,heritage,[name]),brute]);
  assert.equal(reviewedFlySpeed(r.pc,1000),25,name);
  assert.ok(!act(name,[fresh(r.pc),brute],{now:40000,round:2}).ok,name+' is once per day');
 }
 const bot=hero9('Android','Artisan Android',['Repair Module','Nanite Shroud']),mending=did('Repair Module',[bot,brute]);
 assert.deepEqual([mending.pc.compiledEffects?.groups.length,act('Nanite Shroud',[fresh(mending.pc),brute]).ok],[1,false],'nanites are busy');

 const hob=did('Cantorian Rejuvenation',[hero9('Hobgoblin','Elfbane Hobgoblin',['Cantorian Rejuvenation'],{currentHp:50}),brute]);
 assert.deepEqual([hob.pc.currentHp>=54&&hob.pc.currentHp<=74,hob.pc.tempHp,act('Cantorian Rejuvenation',[fresh(hob.pc),brute],{now:2000}).ok],[true,10,false]);
 const wound=(value:number)=>({conditions:[{name:'Wounded' as const,value}],actionsRemaining:3});
 const yao=hero9('Yaoguai','Born of Item',['Quick Recovery'],wound(2)),better=did('Quick Recovery',[yao,brute]);
 assert.deepEqual([better.pc.conditions.find(c=>c.name==='Wounded')?.value,better.pc.actionsRemaining,act('Quick Recovery',[{...yao,conditions:[]},brute]).ok],[1,3,false]);
 const sam=hero9('Human','Samsaran',["Life's Blood"]),ally={...hero('Human','Versatile Human',[]),id:'comb-pc-b',sourceCharacterId:'b',x:3,y:4,currentHp:100} as Combatant;
 const blood=did("Life's Blood",[sam,ally,brute],{target:ally.id});
 assert.equal(200-blood.pc.currentHp,of(blood.state,ally.id).currentHp-100);assert.ok(blood.pc.currentHp<200);
 assert.ok(!act("Life's Blood",[fresh(blood.pc),of(blood.state,ally.id),brute],{target:ally.id}).ok&&!act("Life's Blood",[sam,{...ally,traits:['undead']} as Combatant,brute],{target:ally.id}).ok);
 const pool={focusPointsMax:2,focusPointsCurrent:0},kash=did('Well of Potential',[hero9('Kashrishi','Xyloshi Kashrishi',['Well of Potential'],pool),brute]);
 assert.deepEqual([kash.pc.focusPointsCurrent,act('Well of Potential',[fresh(kash.pc),brute]).ok],[1,false]);
 const way=hero9('Wayang','Moth Wayang',["Dissolution's Clarity"],pool);
 assert.ok(!act("Dissolution's Clarity",[way,brute]).ok);
 assert.equal(did("Dissolution's Clarity",[way,brute],{ambientLight:'dark'}).pc.focusPointsCurrent,1);

 // Venom lasts until the weapon next hits.
 const claws=(name:string,traits:string[]=['unarmed'])=>armed(name,{traits,group:'brawling'} as never),hurtBy=(c:Combatant)=>c.conditions.filter(k=>k.name==='Persistent Damage').map(k=>k.damageFormula+' '+k.damageType);
 for(const [name,ancestry,heritage,gear,what] of [['Hone Claws','Lizardfolk','Cliffscale Lizardfolk',claws('Claw'),'1d6 bleed'],['Envenom Fangs','Lizardfolk','Cliffscale Lizardfolk',claws('Fangs'),'1d6 poison'],['Left-Hand Blood','Kholo','Ant Kholo',claws('Spear',[]),'1d4 poison']] as const){
  const a=hero9(ancestry,heritage,[name],gear),r=did(name,[a,brute],{mode:'own'});
  assert.equal(200-r.pc.currentHp,name==='Left-Hand Blood'?1:0,name);
  const first=smite(fresh(r.pc),HIT);
  assert.deepEqual(hurtBy(first.foe),[what],name);
  assert.deepEqual(hurtBy(smite(fresh(first.pc),HIT).foe),[],name+' is used up');
  assert.ok(smite(fresh(r.pc),[.0]).pc.conditions.some(c=>c.name==='Weapon Venom'),name+' stays after a miss');
  assert.ok(!act(name,[fresh(r.pc),brute],{mode:'own',now:2000}).ok,name+' is once per hour');
 }

 // Effects on foes.
 const second={...brute,id:'second',x:2,y:3} as Combatant,wary=hero9('Goloma','Farsight Goloma',['Defensive Instincts']);
 assert.ok(!act('Defensive Instincts',[wary,brute],{mode:'3,4'}).ok);
 const stepped=did('Defensive Instincts',[wary,brute,second],{mode:'3,4'});
 assert.deepEqual([stepped.pc.x,stepped.pc.y,acOf(stepped.pc)-acOf(wary)],[3,4,1]);
 const caster={classDC:30},speed=(c:Combatant)=>movementAllowanceFt(c,[c],'stride',undefined,5,1000),fey=(roll:number)=>did('Fey Snare',[hero9('Elf','Cavern Elf',['Fey Snare'],caster),brute],{target:brute.id,rolls:[roll]}).foe;
 assert.deepEqual([.99,.94,.01].map(r=>[speed(brute)-speed(fey(r)),names(fey(r)).sort().join()]),[[5,''],[10,'Off-Guard'],[0,'Immobilized,Off-Guard']]);
 const twist=hero9('Human','Morph-Risen',['Warp Likeness'],{...caster,...claws('Fist')}),after=smite(twist,HIT);
 assert.ok(!act('Warp Likeness',[twist,brute],{target:brute.id}).ok);
 const warped=did('Warp Likeness',[after.pc,after.foe],{target:brute.id,rolls:[.01]});
 assert.deepEqual(warped.foe.conditions.map(c=>c.name+c.value).sort(),['Clumsy1','Sickened2']);
 const singer=(bonus:number,name:string)=>hero9('Sprite','Luminous Sprite',[name],{skills:{performance:bonus},skillRanks:{performance:2}} as never);
 const tune=(bonus:number)=>did('Catchy Tune',[singer(bonus,'Catchy Tune'),{...brute,x:6},{...ally}]);
 assert.deepEqual([speed(brute)-speed(tune(60).foe),names(tune(60).foe),names(of(tune(60).state,ally.id))],[10,['Off-Guard'],[]]);
 const bored=tune(-40);
 assert.deepEqual([speed(brute)-speed(bored.foe),act('Catchy Tune',[fresh(bored.pc),bored.foe]).ok],[0,false],'immune for an hour');
 const dance=did('Alluring Performance',[{...singer(60,'Alluring Performance'),level:20},brute]);
 assert.deepEqual([names(dance.foe).sort(),act('Alluring Performance',[fresh(dance.pc),brute]).ok],[['Dazzled','Fascinated'],false]);

 // Lasting damage, fear and a stronger shield.
 const burns=(type:string)=>({name:'Persistent Damage' as const,damageType:type,damageFormula:'1d6'}),bath=(roll:number)=>did('Moisture Bath',[hero9('Tripkee','Riverside Tripkee',['Moisture Bath'],{conditions:[burns('fire'),burns('acid')]}),brute],{rolls:[roll]}).pc;
 assert.deepEqual([hurtBy(bath(.9)),hurtBy(bath(.1))],[['1d6 acid'],['1d6 fire','1d6 acid']]);
 assert.equal(200-applyCombatDamage([bath(.9),brute],{targetId:'comb-pc-a',rawDamage:10,damageType:'cold',isCrit:false,extra:{attackerId:brute.id}},brute.id,()=>1).state[0].currentHp,6);
 assert.deepEqual(hurtBy(did('Skin Split',[hero9('Nagaji','Hooded Nagaji',['Skin Split'],{conditions:[burns('fire'),burns('bleed')]}),brute]).pc),['1d6 bleed']);
 const scared={conditions:[{name:'Frightened' as const,value:2}]},faun=hero9('Human','Faun',['Dance Against Fear'],scared),joy=did('Dance Against Fear',[faun,{...ally,...scared} as Combatant,{...brute,...scared}]);
 assert.deepEqual([joy.pc,of(joy.state,ally.id),joy.foe].map(c=>c.conditions.find(k=>k.name==='Frightened')?.value),[1,1,2]);
 const shield={shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},shieldHeld:true} as never,oread=hero9('Human','Oread',['Fortify Shield'],shield),walled=did('Fortify Shield',[oread,brute]).pc;
 assert.deepEqual([shieldBlockHardness(oread,{}),shieldBlockHardness(walled,{}),names(walled)],[5,14,['Shield Raised']]);
 assert.ok(!act('Fortify Shield',[{...oread,shield:undefined} as Combatant,brute]).ok);
 // Athletics against one or two foes.
 const strong=(bonus:number,rank=6)=>({skills:{athletics:bonus},skillRanks:{athletics:rank}}) as never,snow=(bonus:number,rank?:number)=>hero9('Goblin','Snow Goblin',['Freeze It!'],strong(bonus,rank)),clumsy=(c:Combatant)=>c.conditions.find(k=>k.name==='Clumsy')?.value;
 const iced=did('Freeze It!',[snow(60),brute,second],{target:brute.id,mode:'second'});
 assert.deepEqual([clumsy(iced.foe),clumsy(of(iced.state,'second'))],[2,2]);
 assert.ok(!act('Freeze It!',[snow(60,4),brute,second],{target:brute.id,mode:'second'}).ok,'two foes need a master');
 const thawed=did('Freeze It!',[snow(-40),brute],{target:brute.id,mode:'one'});
 assert.ok(!act('Freeze It!',[fresh(thawed.pc),thawed.foe],{target:brute.id,mode:'one'}).ok,'immune for a minute');
 const wings=(bonus:number,mode='second')=>did('Wing Buffet',[hero9('Human','Dragonblood',['Wing Buffet'],strong(bonus)),brute,second],{target:brute.id,mode}),gust=wings(60);
 assert.deepEqual([300-gust.foe.currentHp,300-of(gust.state,'second').currentHp,gust.pc.attacksThisTurn,gust.foe.x-brute.x],[18,18,2,2]);
 assert.deepEqual([names(wings(-40).pc),300-of(wings(60,'one').state,'second').currentHp],[['Prone'],0]);
 const vampire=hero9('Human','Dhampir',['Taste Blood','Svetocher'],{...caster,...claws('Fangs')}),prey={...brute,traits:['humanoid']} as Combatant,bitten=smite(vampire,HIT,prey);
 const drunk=did('Taste Blood',[bitten.pc,bitten.foe],{target:brute.id,rolls:[.01]});
 assert.deepEqual([drunk.pc.tempHp,drunk.foe.conditions.find(k=>k.name==='Drained')?.value],[brute.level,1]);
 assert.ok(!act('Taste Blood',[vampire,prey],{target:brute.id}).ok&&!act('Taste Blood',[{...bitten.pc,sourceScopedEffects:drunk.pc.sourceScopedEffects} as Combatant,bitten.foe],{target:brute.id}).ok);
 const motes=(n:number)=>{const a=hero9('Human','Nephilim',['Extraplanar Haze',...Array(n).fill('Ancillary Motes')]),again=(c:Combatant,round:number)=>act('Extraplanar Haze',[fresh(c),brute],{now:1000+round*60,round});let c:Combatant=a,uses=0;for(let round=1;round<5;round++){const r=again(c,round);if(!r.ok)break;uses++;c=r.pc;}return uses;};
 assert.deepEqual([motes(0),motes(1)],[1,2]);
 // Encouragement readies Aid for one kind of save.
 const empath={...hero9('Shoony','Rite of Invocation',['Loyal Empath'],{skills:{diplomacy:40},skillRanks:{diplomacy:4}} as never)},heart=did('Loyal Empath',[empath,ally,brute],{target:ally.id});
 assert.deepEqual(['will','reflex'].map(save=>saveAiders(heart.state,of(heart.state,ally.id),save).length),[1,0]);
 assert.ok(grantedActionCards(empath).some(c=>c.name==='Loyal Empath'),'it has a button');
 const stink=(feats:string[])=>{const a=hero9('Athamaru','Deep Athamaru',['Emit Defensive Odor',...feats],caster),run=dispatchCombatAction(initialCombatantSnapshot([a,brute]),emitDefensiveOdorRequest('o',a.id,brute.id),0,geo(a.id),dice([.5,.5,.5,.5,.5,.5,.01]));assert.ok(run.snapshot.revision>0,JSON.stringify(run.route).slice(0,300));return of(run.snapshot.state,brute.id);};
 assert.deepEqual([names(stink([])),stink(['Noxious Odor','Persistent Odor']).conditions.map(k=>k.name+(k.value??k.damageFormula))],[[],['Sickened2','Persistent Damage1d6']]);
}
// What is always on, second pass.
{
 const seen=(eye:Combatant,target:Combatant,smoke:boolean,dust=false)=>getTargetVisibilityState(eye,target,field,new Map(),[],[{id:'z',x:target.x,y:target.y,radiusFt:0,level:'dim',concealCells:[target.x+','+target.y],...(smoke?{smoke:true}:{}),...(dust?{dust:true}:{})}] as never).flatCheckDC;
 const eyes=(ancestry:string,heritage:string,feat:string)=>{const a=hero9(ancestry,heritage,[feat]);return [seen(a,brute,true),seen(a,brute,false),seen(a,brute,false,true)];};
 assert.deepEqual([eyes('Human','Naari','Firesight'),eyes('Dwarf','Rock Dwarf','Smoke Sight'),eyes('Human','Sylph','Cloud Gazer'),eyes('Human','Versatile Human','Toughness')],[[0,5,5],[0,5,5],[5,0,0].map((n,i)=>i===2?5:n),[5,5,5]]);
 const veiled=(a:Combatant,name:'Concealed'|'Hidden')=>getTargetVisibilityState(brute,{...a,conditions:[{name}]} as Combatant,field,new Map(),[],[]).flatCheckDC,mist=hero9('Human','Changeling',['Mist Child']);
 assert.deepEqual([veiled(mist,'Concealed'),veiled(mist,'Hidden'),veiled({...mist,feats:[]},'Concealed'),seen(brute,hero9('Dwarf','Rock Dwarf',['Smoke Sight']),true)],[6,12,5,6]);
 const goloma=hero9('Goloma','Farsight Goloma',['Constant Gaze']),round=(a:Combatant,level:number)=>{const l={...brute,x:3,y:4,level},r={...l,id:'r',x:5};const c={...a,x:4,y:4} as Combatant;return isFlankedBy(c,l,[c,l,r]);};
 assert.deepEqual([round(goloma,9),round(goloma,10),round({...goloma,feats:[]},9)],[false,true,true]);
 const rank=hero9('Hobgoblin','Elfbane Hobgoblin',['Formation Training'],{traits:['hobgoblin'],x:4,y:4}),mate=(n:number)=>({...rank,id:'m'+n,feats:[],x:4,y:4+n}) as Combatant,ac=(all:Combatant[])=>getEffectiveAC(rank,brute,all,new Map()).ac;
 assert.equal(ac([rank,mate(1),mate(-1)])-ac([rank,mate(1)]),1);
 const reflex=(all:Combatant[],area?:'Medium')=>resolveRolledEffectSave(rank,'reflex',10,20,[],[],[],{allCombatants:all,...(area?{areaOriginSize:area}:{})}).rollTotal;
 assert.deepEqual([reflex([rank,mate(1),mate(-1)])-reflex([rank]),reflex([rank,mate(1),mate(-1)],'Medium')-reflex([rank])],[1,2]);
 const gremlin=hero9('Gremlin','Pugwampi Gremlin',['Gremlin Hide']),hide=ownedVitality(gremlin);
 assert.deepEqual([hide.hp,hide.recoveryReduction,ancestryWeaknesses({...gremlin,ancestry:'Gremlin',heritage:'Pugwampi Gremlin'} as never)],[9,1,[{type:'cold iron',value:4}]]);
 const gnome=(feats:string[])=>applyUnexpectedShift(hero9('Gnome','Umbral Gnome',['Unexpected Shift',...feats]),10,12);
 assert.deepEqual([gnome([]).succeeded,gnome(['Fortuitous Shift']).succeeded,names(gnome(['Fortuitous Shift']).actor)],[false,true,[]]);
 const aider=(ancestry:string,heritage:string,feats:string[],rank:number)=>hero9(ancestry,heritage,feats,{skills:{athletics:5},skillRanks:{athletics:rank}} as never),aid=(a:Combatant,natural:number)=>planSkillAid([a,brute],a,{...goloma,id:'helped'},'athletics',()=>natural);
 const halfling=(rank:number)=>aider('Halfling','Gutsy Halfling',['Helpful Halfling'],rank),friend=(rank:number)=>aider('Human','Versatile Human',['Cooperative Soul'],rank);
 assert.deepEqual([aid(halfling(4),1).value,aid({...halfling(4),feats:[]},1).value,aid(friend(4),1).degree,aid(friend(2),1).degree],[0,-1,'success','criticalFailure']);
 assert.deepEqual([aidValue(halfling(4),'criticalSuccess',4),aidValue(halfling(6),'criticalSuccess',6),aidValue(friend(4),'criticalSuccess',4)],[3,4,2]);
 const conrasu=(pick:string)=>chosenNaturalStrikes(hero9('Conrasu','Rite of Passage',['Ceremony of the Evened Hand','Ceremony of Strengthened Hand']).feats!,9,'conrasu',{ceremonyOfTheEvenedHand:pick})[0].strike.traits;
 assert.ok(conrasu('Claw').includes('deadly d8')&&conrasu('Branch').includes('shove')&&conrasu('Branch').includes('trip'));
 assert.ok(ancestryFeatBonusGrants(hero9('Kholo','Ant Kholo',['Laughing Kholo']).feats!).some(g=>g.name==='Battle Cry'));
 assert.equal(skillActionContributions(hero9('Kholo','Ant Kholo',['Laughing Kholo'],{skillRanks:{intimidation:6}} as never),{action:'demoralize',skill:'intimidation',physicalMenace:false,targetLevel:5}).ignoreLanguagePenalty,true);
}
// Reactions to damage, in the prompt the board shows.
{
 const bark=hero9('Human','Ardande',['Pollinate']),dusted=strike([bark],'Pollinate');
 assert.deepEqual(dusted.pc.conditions.map(c=>[c.name,c.durationRounds,c.expiresAt]),[['Concealed',1,'start']]);
 assert.ok(!offers(strike([{...bark,feats:[]}],undefined),'Pollinate')&&!offers(blast(0,[bark],undefined,[.5]),'Pollinate'),'bludgeoning only');
 const shaped=hero9('Human','Nephilim',['Preemptive Reconfiguration']),bare=strike([shaped],undefined),braced=strike([shaped],'Preemptive');
 assert.equal(lost(bare)-lost(braced),9);
 assert.ok(!offers(strike([{...braced.pc,reactionAvailable:true}],undefined,[.7],{now:5000,round:9}),'Preemptive'),'once per day');
 assert.ok(!offers(blast(0,[shaped],undefined,[.5]),'Preemptive'));
 for(const [ancestry,heritage,name] of [['Dwarf','Rock Dwarf','Stone Bones'],['Jotunborn','Keeper Jotunborn',"Iivlar's Deflection"]] as const){
  const tough=hero9(ancestry,heritage,[name]),crit=(flat:number,pick:string|undefined)=>strike([tough],pick,[.99,flat]);
  assert.ok(lost(crit(.9,name))*2<=lost(crit(.9,undefined))+1,name);
  assert.equal(lost(crit(.5,name)),lost(crit(.5,undefined)),name+' needs a 17');
  assert.ok(!offers(strike([{...tough,ac:30}],undefined,[.3]),name),'critical hits only');
 }
 const drake=hero9('Dragonet','Homing Drake',['Ferocious Will'],{saves:{fortitude:10,reflex:10,will:30}} as never);
 const mind=(pc:Combatant,c:Partial<SaveResponseContext>={})=>{
  const context:SaveResponseContext={save:'will',traits:['mental'],magical:true,spell:true,originId:brute.id,turnOwnerId:brute.id,nowSeconds:1000,...c},state=[pc,brute],asked:string[]=[];
  const windows={chooseSaveBeforeRoll:()=>null,chooseSaveFortuneBeforeRoll:()=>false,chooseSaveAfterRoll:()=>null,chooseSaveReroll:(_r:Combatant,_t:Combatant,_c:unknown,id:string)=>{asked.push(id);return true;}} as unknown as Parameters<typeof resolveNativeSaveResponses>[4];
  const result=resolveNativeSaveResponses(pc,context,(actor,natural,extra)=>({...resolveRolledEffectSave(actor,'will',natural,30,[],extra),natural,dc:30}),sides=>sides===20?2:3,windows,true,state);
  const after=applyNativeSaveResponses(state,pc.id,context,saveResponseData(result),true);
  return {asked:asked.length,pc:of(after,pc.id),foe:of(after,brute.id)};
 };
 const back=mind(drake);
 assert.deepEqual([300-back.foe.currentHp,names(back.foe),back.pc.reactionAvailable],[30,['Slowed'],false],'5d6 doubled by a critical failure');
 assert.deepEqual([mind({...back.pc,reactionAvailable:true}),mind(drake,{traits:['fire']}),mind(drake,{magical:false,spell:false}),mind({...drake,saves:{fortitude:10,reflex:10,will:0}}as Combatant)].map(r=>r.asked),[0,0,0,0],'once per hour, magical mental effects, successes');
}
// Answers to your own deeds.
{
 const act=(state:readonly Combatant[],request:Parameters<typeof dispatchCombatAction>[1],rolls:readonly number[],turn='comb-pc-a')=>{
  const run=dispatchCombatAction(initialCombatantSnapshot([...state]),request,0,geo(turn),dice(rolls));
  assert.ok(run.snapshot.revision>0&&!run.snapshot.pending,JSON.stringify(run.route,(k,v)=>k==='snapshot'?undefined:v).slice(0,400));
  return run.snapshot.state as Combatant[];
 };
 const open=(s:readonly Combatant[])=>openConditionResponses(s,{encounterId:'field',round:1,nowSeconds:1000});
 const answer=(s:readonly Combatant[],mode='use')=>{const [o]=open(s);assert.ok(o,'something to answer');return act(s,l4ClassFeatRequest('a',o.actorId,o.actionId,[],{mode}),[.5]);};
 const frail={...brute,currentHp:3},fell=(party:readonly Combatant[],foe:Combatant=frail)=>act([...party,foe],strikeRequest('h',party[0].id,brute.id,'own'),HIT);
 const orc=hero9('Orc','Badlands Orc',['Victorious Vigor']);
 assert.equal(of(answer(fell([orc])),orc.id).tempHp,2);
 assert.deepEqual([of(answer(fell([orc]),'skip'),orc.id).tempHp,open(fell([orc],brute)).length],[0,0]);
 const victor=hero9('Human','Versatile Human',[]),herald=(x:number)=>({...hero9('Hobgoblin','Elfbane Hobgoblin',['Pride in Arms']),id:'comb-pc-b',sourceCharacterId:'b',x}) as Combatant;
 const cheered=answer(fell([victor,herald(1)]));
 assert.deepEqual([of(cheered,victor.id).tempHp,of(cheered,'comb-pc-b').reactionAvailable,open(fell([victor,herald(11)])).length],[2,false,0]);
 const scare=(a:Combatant,foe=brute as Combatant,n=.6)=>act([a,foe],{id:'d',actorId:a.id,actionId:'basic:demoralize',targetIds:[brute.id]},[n]);
 const masked=hero9('Orc','Badlands Orc',['Orc Warmask','Mask of Pain']),pained=answer(scare(masked));
 assert.ok(of(pained,brute.id).currentHp<300);
 assert.equal(open(scare({...of(pained,masked.id),reactionAvailable:true,demoralizedTargetIds:[]} as Combatant,of(pained,brute.id))).length,0,'immune for a day');
 const ghoul=hero9('Human','Dhampir',['Feed on Pain']),hurtMind=applyCombatDamage([ghoul,brute],{targetId:brute.id,rawDamage:15,damageType:'mental',isCrit:false,extra:{attackerId:ghoul.id}},ghoul.id,()=>1).state;
 assert.equal(of(answer(hurtMind),ghoul.id).tempHp,7);
 assert.equal(open(applyCombatDamage([ghoul,brute],{targetId:brute.id,rawDamage:15,damageType:'fire',isCrit:false,extra:{attackerId:ghoul.id}},ghoul.id,()=>1).state).length,0);
 // Unrelenting Terror: immune for a round after a success, for 10 minutes after a failure.
 const bug=hero9('Bugbear','Towering Bugbear',['Unrelenting Terror']),next=(s:Combatant[])=>of(settleTurnBoundary(s,brute.id,1,new Set([brute.id]),{}).state,bug.id).demoralizedTargetIds;
 assert.deepEqual([of(scare(bug),bug.id).demoralizedTargetIds,next(scare(bug)),next(scare(bug,brute,.01)),next(scare({...bug,feats:[]}))],[[brute.id],[],[brute.id],[brute.id]]);
 // Undying Ferocity rides on Orc Ferocity.
 const doomed=(feats:string[])=>strike([hero9('Orc','Badlands Orc',feats,{currentHp:5})],'Ferocity',[.6]).pc;
 assert.deepEqual([['Orc Ferocity'],['Orc Ferocity','Undying Ferocity']].map(f=>[doomed(f).currentHp,doomed(f).tempHp]),[[1,0],[1,9]]);
}
console.log('Level 9 ancestry feats passed');
// Small upgrades to earlier feats, on the sheet and in checks.
{
 const sheet=(ancestry:string,heritage:string,feats:string[])=>({...hero9(ancestry,heritage,feats),ancestry,heritage,className:'Fighter',attributes:{str:2},inventory:[],equipment:[],persistentConditions:[]}) as never;
 const sense=(feats:string[])=>ancestrySocialModifiers(sheet('Elf','Cavern Elf',feats),'perception','sense-motive',['elf']).map(m=>m.value);
 assert.deepEqual([Math.max(...sense(['Political Acumen'])),Math.max(...sense(['Political Acumen','Political Virtuoso']))],[2,4]);
 assert.equal(characterBulkProjection(sheet('Human','Versatile Human',['Hardy Traveler'])).capacityBonus,1);
 const star=(feats:string[],roll:number)=>{const a=hero9('Human','Versatile Human',['Saoc Astrology',...feats]),run=dispatchCombatAction(initialCombatantSnapshot([a]),saocAstrologyRequest('s',a.id),0,geo(a.id),dice([roll]));assert.ok(run.snapshot.revision>0,JSON.stringify(run.route).slice(0,300));return of(run.snapshot.state,a.id).conditions.find(c=>c.name==='Saoc Astrology')?.value;};
 assert.deepEqual([star([],.99),star(['Heir of the Saoc'],.99),star(['Heir of the Saoc'],0)],[2,4,-1]);
}
// Answers to an enemy's blow.
{
 const open=(s:readonly Combatant[])=>openConditionResponses(s,{encounterId:'field',round:1,nowSeconds:1000}),answer=(s:readonly Combatant[],turn:string)=>{
  const [o]=open(s);assert.ok(o,'something to answer');
  const run=dispatchCombatAction(initialCombatantSnapshot([...s]),l4ClassFeatRequest('a',o.actorId,o.actionId,[],{mode:'use'}),0,geo(turn),dice([.5]));
  assert.ok(run.snapshot.revision>0,JSON.stringify(run.route).slice(0,300));return run.snapshot.state as Combatant[];};
 const blow=(party:Combatant[],victim:string,isCrit:boolean,foe=brute as Combatant)=>applyCombatDamage([...party,foe],{targetId:victim,rawDamage:10,damageType:'slashing',isCrit,extra:{attackerId:foe.id,strike:true}},foe.id,()=>1).state;
 const bot=hero9('Automaton','Hunter Automaton',['Inscribed Blast']),zapped=answer(blow([bot],bot.id,false),brute.id);
 assert.deepEqual([of(zapped,brute.id).currentHp,of(zapped,bot.id).reactionAvailable],[294,false],'2d4 force');
 assert.equal(open(blow([bot],bot.id,false,{...brute,x:12} as Combatant)).length,0,'adjacent only');
 const strix=hero9('Strix','Shoreline Strix',['Strix Vengeance'],{...armed('Spear',{}),traits:['strix']}),kin={...strix,id:'kin',sourceCharacterId:'kin',feats:[],x:3} as Combatant;
 assert.deepEqual([open(blow([strix],strix.id,false)).length,open(blow([strix,{...kin,traits:['human']} as Combatant],'kin',true)).length],[0,0]);
 const sworn=answer(blow([strix,kin],'kin',true),brute.id),angry={...of(sworn,strix.id),actionsRemaining:3} as Combatant;
 assert.equal(hurt(smite(angry,HIT))-hurt(smite({...angry,sourceScopedEffects:[]} as Combatant,HIT)),4,'1d6 precision');
}
