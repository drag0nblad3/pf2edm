import {buildCastOptions} from "../src/lib/spellcasting";
import {resolveSpellEntry} from "../src/lib/pf2eCompendium";
import {deliveryPlacementChoices} from "../src/lib/rules/integration/weaponDeliveredSave";
import {projectHandwraps} from "../src/lib/rules/integration/handwrapsRunes";
import {nextAttackHelp,nextAttackModifiers,spendNextAttackHelp} from '../src/lib/rules/combat/nextAttack';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {classStanceRequest} from '../src/lib/rules/integration/classStanceActions';
import {equipmentWeaponRange,equipmentWeaponReload,lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import type {ActionRequest} from '../src/lib/rules/core/contracts';
import {scopedEffectId} from '../src/lib/rules/effects/sourceScopedEffects';
import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariantRequest,strikeVariantsOf} from '../src/lib/rules/integration/strikeVariants';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {BLUNT_SHOT,MEGATON_STRIKE,WUKONG_EXTENSION,projectWeaponInnovation,weaponModificationChoices} from '../src/lib/rules/integration/inventorInnovation';
import {pairedActivityRequest,rechargingFlurryRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {maneuverDefenseDC,resolveAthleticsDefenseDC} from '../src/lib/rules/combat/statistics';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {feintAttackOffGuard,shotIgnoresReactions} from '../src/lib/rules/integration/feintAttackEffects';
import {bespellRow,bespellStrikeDamage,bespellStrikesRequest} from '../src/lib/rules/integration/bespellStrikes';
import {feintRequest} from '../src/lib/rules/integration/ordinaryTacticalActions';
import {MORTAL_VOW} from '../src/lib/rules/integration/bespellStrikes';
import {PURSUIT_PROFILES} from '../src/lib/rules/integration/noEscape';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {fighterShieldGripRequest} from '../src/lib/rules/integration/basicCombatActions';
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
/** In a battle form, as far as its follow-up feats look. */
const shifted={battleForm:{applicationId:'form',before:{}} as never,conditions:[{name:'Battle Form',applicationId:'form'}]} as Partial<Combatant>;

// Shoulder Check: only its chosen attacker and melee attacks receive the opening.
{
 const fist={...blade,id:'fist',name:'Fist',weaponCategory:'unarmed' as const,group:'brawling' as const,traits:['unarmed'],damageType:'bludgeoning' as const,damageDie:4 as const};
 const g=base('Guardian',['Shoulder Check'],{wornArmorCategory:'medium',weapons:[fist,blade],heldWeaponHands:{[blade.id]:1},shieldHeld:true});
 const t={...foe,ac:25},ally={...hero,id:'other',x:0,y:4};
 const id=idOf('Shoulder Check');
 assert.ok(allowed([g,t],id,fist.id));
 assert.ok(!allowed([g,t],id,blade.id));
 assert.ok(!allowed([{...g,wornArmorCategory:'light'},t],id,fist.id));
 assert.ok(!allowed([{...g,feats:[]},t],id,fist.id));
 for(const [name,source] of [['Gauntlet','equipment:Ix2vicchE79d6Cl3'],['Spiked Gauntlet','equipment:YFfG2fMyaIAXkmtr']] as const){
  const glove:WeaponAttack={...blade,id:source,name,equipmentSourceId:source,weaponCategory:'simple',traits:['agile','free-hand'],isRanged:false,handsRequired:0};
  const wielded={...g,weapons:[glove,blade],shieldHeld:false,carriedItems:[{id:'glove',name,hands:1 as const,drawAllowed:false,wornFreeHandWeaponId:glove.id}]};
  assert.ok(allowed([wielded,t],id,glove.id),'source-owned worn gauntlet with a free hand');
  assert.ok(!allowed([{...wielded,carriedItems:[]},t],id,glove.id),'unworn gauntlet');
 }

 const hit=play([g,t,ally],id,fist.id,.35);
 assert.equal(hit.me.actionsRemaining,2);
 assert.equal(hit.me.attacksThisTurn,1);
 assert.ok(nextAttackHelp(hit.foe,hit.me,hit.snapshot.state,true).some(c=>c.name==='Shoulder Check'));
 assert.ok(!getEffectiveAC(hit.foe,hit.me,hit.snapshot.state,geometry.tileMap,{ranged:true}).isOffGuard);
 assert.ok(getEffectiveAC(hit.foe,hit.me,hit.snapshot.state,geometry.tileMap,{ranged:false}).isOffGuard);
 assert.equal(nextAttackHelp(hit.foe,ally,hit.snapshot.state,true).length,0);
 assert.equal(nextAttackHelp(spendNextAttackHelp(hit.foe,hit.me,hit.snapshot.state,false),hit.me,hit.snapshot.state,true).length,1);
 const next=dispatchCombatAction(hit.snapshot,strikeRequest('shoulder-followup','hero','e1',fist.id),hit.snapshot.revision,geometry,{next:()=>.35}).snapshot;
 assert.equal(next.state.find(c=>c.id==='e1')!.conditions.some(c=>c.name==='Shoulder Check'),false);
 const critical=play([g,t],id,fist.id,.99);
 assert.equal(spendNextAttackHelp(critical.foe,critical.me,critical.snapshot.state,true).conditions.some(c=>c.name==='Shoulder Check'),true);
 const later=tickConditionDurations(critical.snapshot.state,['hero'],'end').combatants;
 assert.ok(later.find(c=>c.id==='e1')!.conditions.some(c=>c.name==='Shoulder Check'));
 assert.ok(!tickConditionDurations(later,['hero'],'end').combatants.find(c=>c.id==='e1')!.conditions.some(c=>c.name==='Shoulder Check'));
 const backfire=play([{...g,weapons:[{...fist,attackBonus:0},blade]},t],id,fist.id,0);
 assert.ok(nextAttackHelp(backfire.me,backfire.foe,backfire.snapshot.state,true).some(c=>c.name==='Shoulder Check'));
 assert.equal(nextAttackHelp(backfire.me,ally,backfire.snapshot.state,true).length,0);
 console.log('Shoulder Check: native Strike, armor/weapon admission, scoped melee opening, one-use/expiry and critical failure');
}
// Set-Up Strike, Guiding Shot: the next attack by someone else is helped, and spends the help.
{
 const ally={...hero,id:'ally',name:'Ally',x:1,y:1,feats:[],actionsRemaining:3,attacksThisTurn:0} as Combatant;
 const commander=base('Commander',['Set-Up Strike','Unsteadying Strike']);
 assert.ok(!allowed([commander,{...foe,side:'pc'}],idOf('Set-Up Strike'),blade.id));
 assert.ok(!allowed([commander,{...foe,side:'pc'}],idOf('Unsteadying Strike'),blade.id));
 const {me,foe:hit}=play([commander,ally,foe],idOf('Set-Up Strike'),blade.id);
 assert.ok(me.flourishUsed);
 const ac=(a:Combatant)=>getEffectiveAC(hit,a,[me,ally,hit],new Map(),{ranged:true});
 assert.equal(ac(ally).isOffGuard,true,'an ally finds the foe off-guard');
 assert.equal(ac(me).isOffGuard,false,'the commander does not');
 assert.equal(nextAttackHelp(hit,{...ally,side:'enemy'},[me,ally,hit]).length,0);
 assert.equal(tickConditionDurations([me,ally,hit],['hero'],'start').combatants.find(c=>c.id==='e1')!.conditions.some(c=>c.nextAttack),false);
 const allyTurn={...geometry,strike:{...geometry.strike!,turnOwnerId:'ally'}};
 const followed=dispatchCombatAction(initialCombatantSnapshot([me,ally,hit]),strikeRequest('f','ally','e1',blade.id),0,allyTurn,{next:()=>.01});
 assert.ok(followed.route.route==='resolver'&&followed.route.result.status==='completed',JSON.stringify(followed.route).slice(0,400));
 assert.ok(!followed.snapshot.state.find(c=>c.id==='e1')!.conditions.some(c=>c.nextAttack),'even a miss spends it');
 // Unsteadying Strike lowers four DCs and leaves Trip alone.
 const steady=play([commander,foe],idOf('Unsteadying Strike'),blade.id).foe;
 for(const [action,save] of [['shove','fortitude'],['reposition','fortitude'],['disarm','reflex']] as const)assert.equal(maneuverDefenseDC(steady,save,action),maneuverDefenseDC(foe,save,action)-2,action);
 assert.equal(resolveAthleticsDefenseDC(steady,'fortitude','grapple'),resolveAthleticsDefenseDC(foe,'fortitude','grapple')-2);
 assert.equal(maneuverDefenseDC(steady,'reflex','trip'),maneuverDefenseDC(foe,'reflex','trip'));
 assert.equal(tickConditionDurations([commander,steady],['hero'],'start').combatants[1].conditions.some(c=>c.maneuverPenalties),false);
 assert.equal(play([commander,{...foe,ac:100}],idOf('Unsteadying Strike'),blade.id,0).foe.conditions.some(c=>c.maneuverPenalties),false);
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
 const druid=base('Druid',['Brutal Crush'],{weapons:[claw],...shifted});
 const id=idOf('Brutal Crush');
 assert.ok(!allowed([druid,foe],id,'claw'),'nothing to follow');
 const after={...druid,attacksThisTurn:1,lastActionStrike:{targetId:'e1',weaponId:'claw',hit:true}} as Combatant;
 assert.deepEqual([.99,.3].map(roll=>play([after,foe],id,'claw',roll).foe.conditions.find(c=>c.name==='Stupefied')?.value),[3,2],'a critical hit stupefies more');
 assert.ok(!allowed([{...after,battleForm:undefined,conditions:[]},foe],id,'claw'),'needs the form');
 assert.ok(!allowed([{...after,lastActionStrike:{...after.lastActionStrike!,hit:false}},foe],id,'claw'),'needs a hit');
 const first=dispatchCombatAction(initialCombatantSnapshot([{...druid,battleForm:undefined,conditions:[]},foe]),strikeRequest('s','hero','e1','claw'),0,geometry,{next:()=>.8}).snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual(first.lastActionStrike,{targetId:'e1',weaponId:'claw',hit:true});
 const opened=dispatchCombatAction(initialCombatantSnapshot([druid,foe]),strikeRequest('s','hero','e1','claw'),0,geometry,{next:()=>.8}).snapshot.state;
 assert.ok(play(opened,id,'claw').foe.conditions.some(c=>c.name==='Stupefied'),'one Strike, then the follow-up');
 console.log('Brutal Crush');
}

// Sword and Pistol: each weapon's hit helps the other's next attack against that foe.
{
 const pistol={...blade,id:'pistol',name:'Pistol',group:'firearm',isRanged:true,rangeIncrementFt:40,reload:1,loaded:true,handsRequired:1,attackHands:1,traits:[]} as WeaponAttack,sword={...blade,handsRequired:1,attackHands:1} as WeaponAttack;
 const slinger=base('Gunslinger',['Sword and Pistol'],{weapons:[pistol,sword]});
 const near={...foe,x:0,y:3} as Combatant;
 const hit=(state:Combatant[],weapon:string,roll=.8)=>{const d=dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest('sp'+weapon,'hero','e1',weapon),0,geometry,{next:()=>roll});assert.ok(d.route.route==='resolver'&&d.route.result.status==='completed',JSON.stringify(d.route).slice(0,400));return d.snapshot.state;};
 const shot=hit([slinger,near],'pistol'),after=shot.find(c=>c.id==='hero')!,open=(a:Combatant,melee:boolean)=>feintAttackOffGuard(near,a,melee);
 assert.deepEqual([open(after,true),open(after,false)],[true,false],'off-guard to the next melee attack');
 const cut=hit(shot,sword.id).find(c=>c.id==='hero')!;
 assert.equal(open(cut,true),false,'one attack spends it');
 assert.deepEqual([shotIgnoresReactions(cut,'e1',pistol),shotIgnoresReactions(cut,'other',pistol),shotIgnoresReactions(slinger,'e1',pistol)],[true,false,false]);
 assert.equal(open(hit([slinger,{...near,y:6}],'pistol').find(c=>c.id==='hero')!,true),false,'the foe must be within reach');
 console.log('Sword and Pistol');
}
// Vow of Mortal Defiance: 1d6 spirit on the first hit each round.
{
 const vowScope={ownerId:'hero',targetId:'e1',sourceId:MORTAL_VOW,option:'vow'};
 const sworn=base('Exemplar',['Vow of Mortal Defiance'],{sourceScopedEffects:[{...vowScope,id:scopedEffectId(vowScope),duration:{kind:'until-removed'}}]});
 const strike=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a,foe]),strikeRequest('vow','hero','e1',blade.id),0,geometry,{next:()=>.8}).snapshot.state;
 const first=strike(sworn),me=first.find(c=>c.id==='hero')!,left=(s:Combatant[])=>s.find(c=>c.id==='e1')!.currentHp;
 assert.ok(me.turnSourceUses?.includes(MORTAL_VOW));
 assert.equal(left(strike({...sworn,turnSourceUses:[MORTAL_VOW]}))-left(first),10,'the die shows 5, doubled on a critical hit');
 console.log('Vow of Mortal Defiance');
}
// Apparition's Enhancement: Bespell Strikes with spirit damage.
{
 const row=bespellRow("Apparition's Enhancement")!;
 const animist=base('Animist',["Apparition's Enhancement"],{mostRecentAction:{kind:'spell-cast',spellRank:2,casterIndex:0,cantrip:false,grantedSelfBloodMagic:false,damageTypes:['fire']}});
 const done=dispatchCombatAction(initialCombatantSnapshot([animist,foe]),bespellStrikesRequest('ae','hero',blade.id,'spirit',row),0,geometry,{next:()=>.5}).snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([done.actionsRemaining,bespellStrikeDamage(done,blade)?.extraSpellDamage],[animist.actionsRemaining,{formula:'1d6',type:'spirit',label:"Apparition's Enhancement"}]);
 console.log("Apparition's Enhancement");
}
// Devrin's Dazzling Diversion: a successful Feint also dazzles.
{
 const rogue=base('Rogue',["Devrin's Dazzling Diversion"],{skills:{deception:20},skillRanks:{deception:4}} as Partial<Combatant>);
 const near={...foe,x:0,y:3,perception:5} as Combatant;
 const feint=(roll:number)=>dispatchCombatAction(initialCombatantSnapshot([rogue,near]),feintRequest('ft','hero','e1'),0,geometry,{next:()=>roll}).snapshot.state.find(c=>c.id==='e1')!.conditions.find(c=>c.name==='Dazzled');
 assert.equal(feint(.95)?.expiresAt,'start','a critical success lasts until your next turn');
 assert.equal(feint(.01)?.expiresAt,undefined);
 console.log("Devrin's Dazzling Diversion");
}
// Relentless Stalker: only for the hunted prey.
{
 const prey={...foe,x:0,y:3} as Combatant,gone={...prey,x:0,y:6} as Combatant;
 const ranger=base('Ranger',['Relentless Stalker'],{huntedPreyId:'e1'});
 const profile=PURSUIT_PROFILES.find(p=>p.source.name==='Relentless Stalker')!;
 assert.equal(profile.source.id,idOf('Relentless Stalker'));
 assert.deepEqual([profile.owns(ranger),profile.against!(ranger,gone),profile.against!({...ranger,huntedPreyId:undefined},gone)],[true,true,false]);
}
// Unstable Strikes and Wukong Extension with a real weapon innovation.
{
 const draft=createRecommendedDraft('Inventor',1),mod=weaponModificationChoices.find(m=>m.id===BLUNT_SHOT)!.label;
 const pc=buildCharacterSheetFromDraft({...draft,primaryWeaponId:'shortbow',secondaryWeaponId:'mace',taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:mod}:c)});
 const weaponInnovation=projectWeaponInnovation(pc)!,made=base('Inventor',['Megaton Strike']);
 const inventor={...made,feats:[...pc.feats,...made.feats!],weapons:pc.weapons,weaponInnovation,heldWeaponHands:{[weaponInnovation.weaponId]:2}} as Combatant;
 const swing=(id:string)=>play([inventor,{...foe,x:4}],id,weaponInnovation.weaponId,.6),plain=swing(MEGATON_STRIKE),wild=swing(MEGATON_STRIKE+':unstable');
 assert.ok(wild.foe.currentHp<plain.foe.currentHp,'one more die when unstable');
 assert.deepEqual([plain,wild].map(s=>s.me.daily?.unstableInnovationItemId),[undefined,weaponInnovation.itemId],'a 13 fails the DC 15 flat check');
 console.log('Megaton Strike, unstable');
}
// Wukong Extension and Oil Fire: the weapon innovation, then the unstable flat check.
{
 const draft=createRecommendedDraft('Inventor',1),melee=weaponModificationChoices.find(m=>m.name==='Entangling Form')!.label;
 const pc=buildCharacterSheetFromDraft({...draft,primaryWeaponId:'mace',taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:melee}:c)});
 const weaponInnovation=projectWeaponInnovation(pc)!,made=base('Inventor',['Wukong Extension','Oil Fire']);
 const inventor={...made,feats:[...pc.feats,...made.feats!],weapons:pc.weapons,weaponInnovation,classDC:20,heldWeaponHands:{[weaponInnovation.weaponId]:1}} as Combatant;
 const away={...foe,x:6} as Combatant,far={...foe,x:7} as Combatant,weapon=weaponInnovation.weaponId;
 assert.ok(!dispatchCombatAction(initialCombatantSnapshot([inventor,away]),strikeRequest('far','hero','e1',weapon),0,geometry,{next:()=>.8}).snapshot.state.some(c=>c.currentHp<200&&c.id==='e1'),'an ordinary Strike falls short');
 const long=play([inventor,away],WUKONG_EXTENSION,weapon,.6);
 assert.ok(long.foe.currentHp<200,'hits 30 feet away');
 assert.equal(long.me.daily?.unstableInnovationItemId,weaponInnovation.itemId);
 assert.ok(!allowed([inventor,far],WUKONG_EXTENSION,weapon),'not 35 feet');
 assert.ok(!allowed([long.me,away],WUKONG_EXTENSION,weapon),'the innovation is spent');
 const held={...foe,x:0,y:3,conditions:[{name:'Grabbed',sourceId:'hero'}]} as Combatant,oil=idOf('Oil Fire');
 const burn=(target:Combatant,roll:number)=>dispatchCombatAction(initialCombatantSnapshot([inventor,target]),l4ClassFeatRequest('of','hero',oil,['e1']),0,geometry,{next:()=>roll}).snapshot.state;
 const flames=(s:Combatant[])=>s[1].conditions.find(c=>c.name==='Persistent Damage')?.damageFormula,grabbed=(s:Combatant[])=>s[1].conditions.some(c=>c.name==='Grabbed');
 const [worst,poor,good]=[.01,.4,.7].map(roll=>burn(held,roll));
 assert.deepEqual([worst,poor,good].map(flames),['4','2','1']);
 assert.deepEqual([worst,poor,good].map(grabbed),[true,true,false],'a success escapes');
 assert.equal(worst[0].daily?.unstableInnovationItemId,weaponInnovation.itemId);
 assert.equal(flames(burn({...held,conditions:[]},.01)),undefined,'the foe must be grabbed');
 console.log('Wukong Extension and Oil Fire');
}
// Everstand Strike: a press with the two-handed shield that raises it on a hit.
{
 const boss={...blade,id:'boss',name:'Shield Boss',traits:[],damageDie:6} as WeaponAttack;
 const fighter=base('Fighter',['Everstand Stance','Everstand Strike'],{heldWeaponHands:{},shieldHeld:true,shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},weapons:[boss],attacksThisTurn:1} as Partial<Combatant>);
 const id=idOf('Everstand Strike');
 assert.ok(!allowed([fighter,foe],id,'boss'),'needs the stance');
 const braced=dispatchCombatAction(initialCombatantSnapshot([fighter,foe]),fighterShieldGripRequest('es','hero',true),0,geometry,{next:()=>.5}).snapshot.state.find(c=>c.id==='hero')!;
 assert.ok(!allowed([{...braced,attacksThisTurn:0},foe],id,'boss'),'a press follows another attack');
 const raised=(roll?:number)=>play([braced,foe],id,'boss',roll).me.conditions.some(c=>c.name==='Shield Raised');
 assert.equal(raised(),true);
 assert.equal(raised(.01),false,'not on a miss');
 console.log('Everstand Strike');
}
// Rip and Tear: bleeding after a cutting Strike in a battle form.
{
 const claw={...blade,id:'claw',name:'Claw',weaponCategory:'unarmed',damageType:'slashing',traits:['Unarmed']} as WeaponAttack;
 const druid=base('Druid',['Rip and Tear'],{weapons:[claw],...shifted,attacksThisTurn:1,lastActionStrike:{targetId:'e1',weaponId:'claw',hit:true}});
 const id=idOf('Rip and Tear'),bleed=(a:Combatant,roll=.8)=>play([a,foe],id,'claw',roll).foe.conditions.find(c=>c.damageType==='bleed')?.damageFormula;
 assert.deepEqual([bleed(druid),bleed({...druid,level:12}),bleed(druid,.01)],['1d6','2d6',undefined]);
 assert.ok(!allowed([{...druid,weapons:[{...claw,damageType:'bludgeoning'}]},foe],id,'claw'));
 console.log('Rip and Tear');
}
// Guiding Shot: +1 (critical: +2) to the next attack by someone else.
{
 const bow={...blade,id:'bow',name:'Shortbow',group:'bow',isRanged:true,rangeIncrementFt:60,reload:0,traits:[]} as WeaponAttack;
 const commander=base('Commander',['Guiding Shot'],{weapons:[bow]});
 const ally={...hero,id:'guided-ally',x:3,y:2,feats:[],attacksThisTurn:0,actionsRemaining:3} as Combatant;
 for(const [roll,bonus] of [[.5,1],[.99,2]] as const){
  const {me,foe:hit}=play([commander,ally,{...foe,x:4,ac:bow.attackBonus+10}],idOf('Guiding Shot'),'bow',roll);
  assert.equal(me.flourishUsed,true);
  assert.equal(me.actionsRemaining,2);
  assert.equal(nextAttackModifiers(hit,me,[me,ally,hit]).length,0);
  assert.equal(nextAttackModifiers(hit,ally,[me,ally,hit])[0]?.value,bonus);
  assert.equal(nextAttackModifiers(hit,{...ally,side:'enemy'})[0]?.value,bonus,'any creature other than the shooter qualifies');
  const used=spendNextAttackHelp(hit,ally,[me,ally,hit]);
  assert.equal(nextAttackModifiers(used,ally).length,0);
  assert.equal(tickConditionDurations([me,ally,hit],['hero'],'start').combatants.find(c=>c.id==='e1')!.conditions.some(c=>c.nextAttack),false);
 }
 assert.equal(play([commander,{...foe,x:4,ac:100}],idOf('Guiding Shot'),'bow',0).foe.conditions.some(c=>c.nextAttack),false);
 console.log('Guiding Shot');
}
// Paired Shots: both at the same penalty, one lot of damage, two attacks spent.
// Recharging Flurry: one Strike each, a gentler second at a fresh foe, Spellstrike ready.
{
 const arm=(name:string,id:string)=>{const item=lookupEquipmentByName(name)!;return {...blade,id,name,equipmentSourceId:item.id,group:item.group,weaponCategory:item.category,isRanged:true,rangeIncrementFt:equipmentWeaponRange(item),reload:equipmentWeaponReload(item),loaded:true,handsRequired:1,attackHands:1,traits:[],damageType:'piercing'} as WeaponAttack;};
 const guns=[arm('Hand Crossbow','left'),arm('Hand Crossbow','right')];
 const slinger=base('Gunslinger',['Paired Shots'],{weapons:guns,heldWeaponHands:{left:1,right:1}});
 const run=(state:Combatant[],r:ActionRequest,roll=.6)=>{const d=dispatchCombatAction(initialCombatantSnapshot(state),r,0,geometry,{next:()=>roll});return {route:d.route,me:d.snapshot.state.find(c=>c.id==='hero')!,events:d.route.route==='resolver'&&d.route.result.status==='completed'?d.route.result.receipt.events:[]};};
 const shots=run([slinger,{...foe,x:4}],pairedActivityRequest('ps','paired-shots','hero','e1',['left','right']));
 assert.ok(shots.events.length,JSON.stringify(shots.route).slice(-500));
 assert.deepEqual(shots.events.filter(e=>e.type==='check.after').map(e=>e.data.total),[33,33]);
 assert.equal(shots.events.filter(e=>e.type==='damage.after').length,1,'damage is combined');
 assert.deepEqual([shots.me.actionsRemaining,shots.me.attacksThisTurn,shots.me.weapons.map(w=>w.loaded)],[1,2,[false,false]]);
 assert.equal(run([{...slinger,weapons:[guns[0],{...guns[1],loaded:false}]},{...foe,x:4}],pairedActivityRequest('ps','paired-shots','hero','e1',['left','right'])).events.length,0,'both must be loaded');
 const swords=['one','two'].map(id=>({...blade,id,traits:[],handsRequired:1,attackHands:1}) as WeaponAttack);
 const magus=base('Magus',['Recharging Flurry'],{weapons:swords,heldWeaponHands:{one:1,two:1},spellstrikeSpent:true}),second={...foe,id:'e2',x:1,y:1} as Combatant;
 const attacks=(targets:string[],a:Combatant)=>{const r=run([a,foe,second],rechargingFlurryRequest('rf','hero',targets,['one','two']),.1);assert.ok(r.events.length,JSON.stringify(r.route).slice(-500));return {me:r.me,totals:r.events.filter(e=>e.type==='check.after').map(e=>Number(e.data.total))};};
 const same=attacks(['e1'],magus),split=attacks(['e1','e2'],magus),third=attacks(['e1','e2'],{...magus,attacksThisTurn:1});
 assert.deepEqual([same.me.spellstrikeSpent,same.me.actionsRemaining,same.me.attacksThisTurn],[false,1,2],'recharged though both missed');
 assert.deepEqual([same,split,third].map(r=>r.totals[1]-same.totals[0]),[-5,-4,-8]);
 console.log('Paired Shots and Recharging Flurry');
}
// Burning Cascade: entering Arcane Cascade burns adjacent foes, once a minute each.
{
 const cascade={...feat('Burning Cascade',1),id:'cascade',name:'Arcane Cascade',publishedFeatSourceId:undefined,sourceLink:undefined},magus={...base('Magus',[]),feats:[cascade,feat('Burning Cascade')]} as Combatant,ally={...hero,id:'ally',x:0,y:1} as Combatant,far={...foe,id:'e2',x:5} as Combatant;
 const cast=(state:Combatant[],id:string)=>{const d=dispatchCombatAction(initialCombatantSnapshot(state),classStanceRequest(id,'hero','Arcane Cascade'),0,geometry,{next:()=>.5});assert.ok(d.route.route==='resolver'&&d.route.result.status==='completed',JSON.stringify(d.route).slice(-400));return d.snapshot.state;};
 const lost=(before:Combatant[],after:Combatant[])=>before.map((c,i)=>c.currentHp-after[i].currentHp);
 const first=[magus,ally,foe,far],burned=cast(first,'bc');
 assert.deepEqual(lost(first,burned),[0,0,1,0]);
 const again=burned.map(c=>c.id==='hero'?{...c,stanceState:undefined,stanceTurnSequence:9}:c);
 assert.deepEqual(lost(again,cast(again,'bc2')),[0,0,0,0],'immune for a minute');
 const plain=[{...magus,feats:[cascade]} as Combatant,foe];assert.deepEqual(lost(plain,cast(plain,'bc3')),[0,0]);
 console.log('Burning Cascade');
}
// Divine Weapon (L6 Cleric): 1d4 spirit damage (2d4 vs opposing sanctification) after casting a non-cantrip spell.
{
 const row=bespellRow('Divine Weapon')!;
 const cleric=base('Cleric',['Divine Weapon'],{level:6,traits:['human','humanoid','holy'],feats:[feat('Divine Weapon',6)],mostRecentAction:{kind:'spell-cast',spellRank:3,casterIndex:0,cantrip:false,grantedSelfBloodMagic:false,damageTypes:['vitality']}});
 const done=dispatchCombatAction(initialCombatantSnapshot([cleric,foe]),bespellStrikesRequest('dw','hero',blade.id,'spirit',row),0,geometry,{next:()=>.5}).snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([done.actionsRemaining,bespellStrikeDamage(done,blade,foe)?.extraSpellDamage],[cleric.actionsRemaining,{formula:'1d4',type:'spirit',label:'Divine Weapon'}]);
 const unholyFoe={...foe,traits:['fiend','unholy']} as Combatant;
 assert.deepEqual(bespellStrikeDamage(done,blade,unholyFoe)?.extraSpellDamage,{formula:'2d4',type:'spirit',label:'Divine Weapon'},'2d4 spirit against opposing sanctification');
 console.log('Divine Weapon');
}
// Sense Allies (L5 Human): hidden/undetected allies within 60 ft have flat check DC 5 instead of 11.
{
 const {getTargetVisibilityState}=await import('../src/lib/rules/combat/visibility');
 const human={...hero,level:5,x:0,y:2,feats:[{id:'feats:m5JYglEObpWC3dhP',publishedFeatSourceId:'feats:m5JYglEObpWC3dhP',name:'Sense Allies',category:'Ancestry' as const,level:5,summary:'',ruleStatus:'resolved' as const}]} as Combatant;
 const hiddenAlly={...hero,id:'ally-h',side:'pc' as const,x:4,y:2,conditions:[{name:'Hidden' as const}]} as Combatant;
 const farAlly={...hiddenAlly,id:'ally-far',x:15,y:2} as Combatant;
 const hiddenFoe={...foe,x:4,y:2,conditions:[{name:'Hidden' as const}]} as Combatant;
 assert.equal(getTargetVisibilityState(human,hiddenAlly,geometry.encounter,geometry.tileMap,[],[]).flatCheckDC,5,'DC 5 for hidden ally within 60 ft');
 assert.equal(getTargetVisibilityState(human,farAlly,geometry.encounter,geometry.tileMap,[],[]).flatCheckDC,11,'DC 11 beyond 60 ft');
 assert.equal(getTargetVisibilityState(human,hiddenFoe,geometry.encounter,geometry.tileMap,[],[]).flatCheckDC,11,'enemies still DC 11');
 assert.equal(getTargetVisibilityState({...human,feats:[]},hiddenAlly,geometry.encounter,geometry.tileMap,[],[]).flatCheckDC,11,'requires Sense Allies');
 console.log('Sense Allies');
}
// Clinch Strike (L6 Wrestler reaction): when a Grabbed foe successfully Escapes, grappler makes an unarmed melee reaction Strike.
{
 const {enemyEscapeRequest}=await import('../src/lib/rules/integration/enemyEscape');
 const fist={...blade,id:'fist',name:'Fist',traits:['unarmed','agile'],attackBonus:16};
 const wrestler={...hero,level:6,x:0,y:2,reactionAvailable:true,weapons:[fist],feats:[{id:'feats:74PGpEAVNS5xUDA3',publishedFeatSourceId:'feats:74PGpEAVNS5xUDA3',name:'Clinch Strike',category:'Archetype' as const,level:6,summary:'',ruleStatus:'resolved' as const}]} as Combatant;
 const heldFoe={...foe,id:'e1',x:1,y:2,currentHp:40,maxHp:40,ac:14,actionsRemaining:3,skills:{acrobatics:18,athletics:18},conditions:[{name:'Grabbed' as const,sourceId:wrestler.id,spellDC:15}]} as Combatant;
 const escGeo={...geometry,strike:{...geometry.strike!,turnOwnerId:'e1'}};
 const escaped=dispatchCombatAction(initialCombatantSnapshot([wrestler,heldFoe]),enemyEscapeRequest('esc','e1',false),0,escGeo,{next:()=>.75});
 assert.ok(escaped.route.route==='resolver'&&escaped.route.result.status==='completed',JSON.stringify(escaped.route).slice(0,400));
 const afterW=escaped.snapshot.state.find(c=>c.id===wrestler.id)!,afterF=escaped.snapshot.state.find(c=>c.id==='e1')!;
 assert.equal(afterW.reactionAvailable,false,'Clinch Strike spends reaction');
 assert.ok(afterF.currentHp<40,'Clinch Strike damages escaping foe');
 // Without reaction available, no Clinch Strike fires.
 const noReact=dispatchCombatAction(initialCombatantSnapshot([{...wrestler,reactionAvailable:false},heldFoe]),enemyEscapeRequest('esc2','e1',false),0,escGeo,{next:()=>.75});
 assert.equal(noReact.snapshot.state.find(c=>c.id==='e1')!.currentHp,40,'no Clinch Strike without reaction');
 console.log('Clinch Strike');
}
// Back to Back (L8 Marshal Dedication): adjacent ally and marshal cannot be flanked unless both are flanked.
{
 const {isFlankedBy}=await import('../src/lib/rules/combat/defensiveGeometry');
 const marshal={...hero,id:'marshal',level:8,x:2,y:2,feats:[{id:'feats:E7eceezD3NDmBVBb',publishedFeatSourceId:'feats:E7eceezD3NDmBVBb',name:'Back to Back',category:'Archetype' as const,level:8,summary:'',ruleStatus:'resolved' as const}]} as Combatant;
 const buddy={...hero,id:'buddy',level:8,x:3,y:2,feats:[]} as Combatant;
 const f1={...foe,id:'f1',x:2,y:1,weapons:[blade]} as Combatant;
 const f2={...foe,id:'f2',x:2,y:3,weapons:[blade]} as Combatant;
 // Marshal is between f1 and f2, but adjacent buddy is NOT flanked -> marshal is protected.
 assert.equal(isFlankedBy(marshal,f1,[marshal,buddy,f1,f2]),false,'marshal protected while adjacent ally is not flanked');
 // Buddy is between f3 and f4, marshal is NOT flanked -> buddy is protected.
 const f3={...foe,id:'f3',x:3,y:1,weapons:[blade]} as Combatant;
 const f4={...foe,id:'f4',x:3,y:3,weapons:[blade]} as Combatant;
 assert.equal(isFlankedBy(buddy,f3,[marshal,buddy,f3,f4]),false,'adjacent ally protected while marshal is not flanked');
 // Both marshal and buddy are flanked -> neither is protected.
 assert.equal(isFlankedBy(marshal,f1,[marshal,buddy,f1,f2,f3,f4]),true,'flanked when adjacent ally is also flanked');
 assert.equal(isFlankedBy(buddy,f3,[marshal,buddy,f1,f2,f3,f4]),true,'ally flanked when marshal is also flanked');
 // Without adjacent ally, marshal can be flanked normally.
 assert.equal(isFlankedBy(marshal,f1,[marshal,f1,f2]),true,'no adjacent ally -> flanked normally');
 // A wall between them ends it: nobody stands back to back with someone on the far side.
 {
  const {onBoard}=await import('../src/lib/rules/combat/visibility');
  const {isNear,withinCreatureReach}=await import('../src/lib/rules/combat/gridGeometry');
  type Tiles=Parameters<typeof onBoard>[0];
  const crowd=[marshal,buddy,f1,f2],flanked=(tiles:Tiles)=>onBoard(tiles,()=>isFlankedBy(marshal,f1,crowd));
  const raised:Tiles=new Map([['3,2',{x:3,y:2,terrain:'open',raised:{west:{ownerId:'k',sourceId:'wall',section:0,hp:40,maxHp:40}}} as never]]);
  assert.equal(flanked(new Map()),false,'open ground keeps them back to back');
  assert.equal(flanked(raised),true,'a raised wall between them ends Back to Back');
  // Two squares of a map's wall meeting at a corner close the diagonal; one alone leaves it open.
  const wall=(x:number,y:number,label='Stone Wall')=>[x+','+y,{x,y,terrain:'wall',label} as never] as const;
  const corner={...buddy,x:3,y:3} as Combatant,near=(tiles:Tiles,a:Combatant,b:Combatant,feet:number)=>onBoard(tiles,()=>isNear(a,b,feet));
  assert.deepEqual([near(new Map([wall(3,2)]),marshal,corner,5),near(new Map([wall(3,2),wall(2,3)]),marshal,corner,5)],[true,false],'only a closed corner parts them');
  // An aura stops at a map's wall, and passes a fence.
  const far={...buddy,x:4,y:2} as Combatant,row=(label:string)=>new Map([1,2,3].map(y=>wall(3,y,label)));
  assert.deepEqual([near(new Map(),marshal,far,15),near(row('Stone Wall'),marshal,far,15),near(row('Wrought-Iron Estate Fence'),marshal,far,15)],[true,false,true],'an aura through a wall and through a fence');
  // Nobody threatens, and so nobody flanks, with a long weapon through a map's wall.
  assert.deepEqual([onBoard(new Map(),()=>withinCreatureReach(marshal,far,10)),onBoard(row('Stone Wall'),()=>withinCreatureReach(marshal,far,10))],[true,false],'reach stops at a wall');
  const pike={...blade,reachFt:10,traits:['reach-10']},west={...foe,id:'west',x:1,y:2,weapons:[blade]} as Combatant,east={...foe,id:'east',x:4,y:2,weapons:[pike]} as Combatant,lone=[marshal,west,east];
  assert.deepEqual([onBoard(new Map(),()=>isFlankedBy(marshal,west,lone)),onBoard(row('Stone Wall'),()=>isFlankedBy(marshal,west,lone))],[true,false],'no flanking through a wall');
  assert.equal(isNear(marshal,far,15),true,'the board is gone once the action is done');
 }
 console.log('Back to Back');
}
// Blind-Fight (L8 Ranger): DC 0 concealed, DC 5 hidden, not off-guard to hidden foes, adjacent undetected <= level is hidden.
{
 const {getTargetVisibilityState}=await import('../src/lib/rules/combat/visibility');
 const {isOffGuardAgainst}=await import('../src/lib/rules/combat/defensiveGeometry');
 const ranger={...hero,level:8,x:2,y:2,feats:[{id:'feats:y2XeMe1F18lIyo59',publishedFeatSourceId:'feats:y2XeMe1F18lIyo59',name:'Blind-Fight',category:'Class' as const,level:8,summary:'',ruleStatus:'resolved' as const}]} as Combatant;
 const concealed={...foe,x:4,y:2,level:8,conditions:[{name:'Concealed' as const}]} as Combatant;
 const hidden={...foe,x:4,y:2,level:8,conditions:[{name:'Hidden' as const}]} as Combatant;
 const adjUndetected={...foe,x:3,y:2,level:8,conditions:[{name:'Undetected' as const}]} as Combatant;
 const highUndetected={...foe,x:3,y:2,level:10,conditions:[{name:'Undetected' as const}]} as Combatant;
 assert.equal(getTargetVisibilityState(ranger,concealed,geometry.encounter,geometry.tileMap,[],[]).flatCheckDC,0,'no flat check vs concealed');
 assert.equal(getTargetVisibilityState(ranger,hidden,geometry.encounter,geometry.tileMap,[],[]).flatCheckDC,5,'DC 5 vs hidden');
 assert.equal(isOffGuardAgainst(ranger,hidden,[ranger,hidden],true).offGuard,false,'not off-guard to hidden foe');
 assert.equal(isOffGuardAgainst(ranger,adjUndetected,[ranger,adjUndetected],true).offGuard,false,'adjacent undetected foe <= level treated as hidden');
 assert.equal(isOffGuardAgainst(ranger,highUndetected,[ranger,highUndetected],true).offGuard,true,'higher-level undetected foe still makes ranger off-guard');
 assert.equal(isOffGuardAgainst({...ranger,feats:[]},hidden,[{...ranger,feats:[]},hidden],true).offGuard,true,'requires Blind-Fight');
 console.log('Blind-Fight');
}

// Shared fixed-range Strike and source-owned post-hit damage conversion.
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
{
 const wave=classifyImportedFeat('Sword-Light Wave','Archetype',6),palm=classifyImportedFeat("Gods' Palm",'Archetype',8);
 const fist={...blade,id:'fist',name:'Fist',weaponCategory:'unarmed' as const,group:'brawling' as const,traits:['unarmed','agile'],damageType:'bludgeoning' as const,damageDie:4 as const,propertyRunes:[{name:'Flaming',damageFormula:'1d6',damageType:'fire'}]};
 const actor={...hero,level:8,x:0,y:2,feats:[wave,palm],weapons:[fist],className:'Inventor'};
 const target={...foe,x:12,ac:25};
 const encounter={...geometry.encounter,gridWidth:20},g={...geometry,encounter,strike:{...geometry.strike,encounter,outcomeWindows:true}};
 const request=(key:string,source:string)=>strikeVariantRequest(key,actor.id,source,target.id,fist.id);
 const w=request('wave',wave.publishedFeatSourceId!);
 const preview=(x:number)=>previewBasicAction(initialCombatantSnapshot([actor,{...target,x}]),w,g);
 const near=preview(12),far=preview(13);
 assert.ok(near.route==='resolver'&&near.result.allowed,JSON.stringify(near));
 assert.ok(far.route==='resolver'&&!far.result.allowed);
 const done=dispatchCombatAction(initialCombatantSnapshot([actor,target]),w,0,g,{next:()=>.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].actionsRemaining,1);
 assert.equal(done.snapshot.state[0].weapons[0].isRanged,false);
 assert.equal(done.snapshot.state[0].attacksThisTurn,1);
 const damage=done.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='strike.damage');
 assert.ok(damage,JSON.stringify(done.snapshot.receipts.at(-1)));
 assert.ok(JSON.stringify(damage.data).includes('spirit'));
 assert.ok(!JSON.stringify(damage.data).includes('"type":"fire"'));
 for(const protect of [false,true]){
  const r=request('palm-'+protect,palm.publishedFeatSourceId!);
  const pending=dispatchCombatAction(initialCombatantSnapshot([actor,{...target,x:1}]),r,0,g,{next:()=>.4});
  assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
  const prompt=pendingCombatPrompt(pending.snapshot)!;
  const selection=prompt.choices.find(c=>c.label.includes(protect?'temporary HP':'spirit'))!;
  assert.ok(selection);
  const settled=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,selection.id),prompt.revision,g,{next:()=>.4});
  assert.equal(settled.snapshot.state[0].actionsRemaining,2);
  assert.equal(settled.snapshot.state[0].attacksThisTurn,1);
  assert.equal(settled.snapshot.state[0].tempHp,protect?4:0);
  assert.equal(advanceCombatTemporaryHp(settled.snapshot.state[0],new Set([actor.id]),'start').tempHp,0);
 }
}

// Restricted start-of-turn Quickened actions use the existing unstable ledger.
import {nativeArmorCheckProfile} from '../src/lib/armorCheckRules';
import {withTurnStartTriggers} from '../src/lib/rules/integration/turnStartTriggers';
import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {CLOCKWORK_CELERITY} from '../src/lib/rules/integration/inventorInnovation';
{
 const draft=createRecommendedDraft('Inventor',6);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:'Armor Innovation — Power Suit (Harmonic Oscillator; replaces starting armor)'}:c)});
 const actor:Combatant={...hero,level:6,className:'Inventor',feats:[...sheet.feats,classifyImportedFeat('Clockwork Celerity','Class',6),classifyImportedFeat('Diving Armor','Class',4)],armorCheck:nativeArmorCheckProfile(sheet),daily:{}};
 const state=[withTurnStartTriggers(actor,1,[actor,foe]),foe];
 const r=l4ClassFeatRequest('celerity-armor',actor.id,CLOCKWORK_CELERITY);
 const preview=previewBasicAction(initialCombatantSnapshot([actor,foe]),r,geometry);
 assert.ok(preview.route==='resolver'&&!preview.result.allowed);
 for(const random of [.9,.1]){
  const done=dispatchCombatAction(initialCombatantSnapshot(state),r,0,geometry,{next:()=>random});
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
  const a=done.snapshot.state[0];
  assert.equal(a.actionsRemaining,3);assert.equal(a.quickenedAction,true);
  assert.equal(!!a.daily?.unstableInnovationItemId,random===.1);
  const pay=planCombatActionDebit(done.snapshot.state,a.id,1,0,'basic:step')!;
  assert.ok(pay.useQuickened);
  assert.equal(planCombatActionDebit(done.snapshot.state,a.id,1,0,'basic:strike',a.weapons[0].id)?.useQuickened,false);
  assert.equal(planCombatActionDebit(done.snapshot.state,a.id,1,0,'basic:swim')?.useQuickened,true);
  assert.equal(applyCombatActionDebit(done.snapshot.state,pay)[0].quickenedAction,false);
  const retry=previewBasicAction(done.snapshot,r,geometry);
  assert.ok(retry.route==='resolver'&&!retry.result.allowed);
 }
}

// Source-bound equipment interference is scoped to the selected weapon or
// worn armor, lasts for its actual degree, and is removable by an Interact.
import {conditionInteractChoices,conditionInteractRequest} from '../src/lib/rules/integration/conditionInteractRecovery';
import {equipmentInterferenceModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
{
 const tamper=classifyImportedFeat('Tamper','Class',1);
 const actor:Combatant={...hero,className:'Inventor',level:8,x:0,y:2,skills:{crafting:15},feats:[tamper],heldWeaponHands:{},freeHands:2};
 const first={...blade,id:'tamper-first',name:'Sword',handsRequired:1 as const,attackHands:1 as const};
 const second={...blade,id:'tamper-second',name:'Dagger',handsRequired:1 as const,attackHands:1 as const};
 const target:Combatant={...foe,wearingArmor:true,wornArmorCategory:'medium',weapons:[first,second],heldWeaponHands:{[first.id]:1,[second.id]:1}};
 const playTamper=(mode:string,roll:number)=>{
  const r=l4ClassFeatRequest('tamper-'+mode+roll,actor.id,tamper.publishedFeatSourceId!,[target.id],{mode});
  const done=dispatchCombatAction(initialCombatantSnapshot([actor,target]),r,0,geometry,{next:()=>roll});
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
  return done.snapshot.state;
 };
 const weaponState=playTamper('weapon:'+first.id,.95),impaired=weaponState[1];
 assert.equal(getEffectiveAttackBonus(impaired,first,actor,0).bonus,getEffectiveAttackBonus(target,first,actor,0).bonus-2);
 assert.equal(getEffectiveAttackBonus(impaired,second,actor,0).bonus,getEffectiveAttackBonus(target,second,actor,0).bonus);
 assert.equal(equipmentInterferenceModifiers(impaired,first.id,'damage')[0]?.value,-2);
 assert.equal(equipmentInterferenceModifiers(impaired,second.id,'damage').length,0);
 const damage=(a:Combatant,w:WeaponAttack)=>planStrikeDamage(a,actor,w,[actor,a],1,false,false,false,undefined,()=>3).baseDmg;
 assert.equal(damage(impaired,first),damage(target,first)-2);
 assert.equal(damage(impaired,second),damage(target,second));
 const marker=conditionInteractChoices(impaired)[0];assert.ok(marker);
 const armorState=playTamper('armor',.95);
 const a=armorState[1];
 assert.equal(getEffectiveAC(a,actor,armorState,geometry.tileMap).ac,getEffectiveAC(target,actor,[actor,target],geometry.tileMap).ac-2);
 assert.equal(movementAllowanceFt(a,armorState,'stride'),movementAllowanceFt(target,[actor,target],'stride')-10);
 const recovery=conditionInteractChoices(a)[0];assert.ok(recovery);
 const enemyTurn={...geometry,strike:{...geometry.strike,turnOwnerId:a.id}};
 const recovered=dispatchCombatAction(initialCombatantSnapshot(armorState),conditionInteractRequest('repair-tampered',a.id,recovery.applicationId!),0,enemyTurn,{next:()=>.5});
 assert.ok(recovered.route.route==='resolver'&&recovered.route.result.status==='completed',JSON.stringify(recovered.route));
 assert.equal(recovered.snapshot.state[1].conditions.some(k=>k.equipmentInterference||k.name==='Off-Guard'),false);
 const expired=tickConditionDurations(playTamper('armor',.4),[actor.id],'start').combatants;
 assert.equal(expired[1].conditions.some(k=>k.equipmentInterference||k.name==='Off-Guard'),false);
 assert.equal(playTamper('weapon:'+first.id,0)[0].currentHp,actor.currentHp-actor.level);
}

// A selected handwrap mirror and alternating weapon openings use native Strikes.
{
 const fist:WeaponAttack={...blade,id:'wpn-b-fist',name:'Fist',weaponCategory:'unarmed',group:'brawling',traits:['unarmed','agile','finesse'],damageType:'bludgeoning',damageDie:4};
 const sword:WeaponAttack={...blade,id:'spirit-sword',traits:[],potency:0,striking:0,propertyRunes:[]};
 const owner:Combatant={...base('Inventor',[],{level:8}),feats:[classifyImportedFeat('Spirit Warrior Dedication','Archetype',2),classifyImportedFeat('Cutting Heaven, Crushing Earth','Archetype',6)],weapons:[sword,fist],heldWeaponHands:{[sword.id]:1},carriedItems:[{id:'wraps',name:'Handwraps of Mighty Blows',hands:1,drawAllowed:false,handwrapsRunes:{potency:1,striking:1,propertyRunes:[]}} as NonNullable<Combatant['carriedItems']>[number]]};
 const target={...foe,ac:10};
 const req=l4ClassFeatRequest('choose-spirit-mirror',owner.id,'feats:pe8a7WDz0MIY45uO',[],{mode:sword.id});
 const chosen=dispatchCombatAction(initialCombatantSnapshot([owner,target]),req,0,geometry,{next:()=>.5});
 assert.ok(chosen.route.route==='resolver'&&chosen.route.result.status==='completed',JSON.stringify(chosen.route).slice(0,700));
 assert.equal(chosen.snapshot.state[0].actionsRemaining,owner.actionsRemaining);
 const read=projectHandwraps(chosen.snapshot.state[0]);assert.equal(read.weapons[0].potency,1);assert.equal(read.weapons[0].damageDice,sword.damageDice+1);assert.equal(chosen.snapshot.state[0].weapons[0].potency,0);
 const first=dispatchCombatAction(chosen.snapshot,strikeRequest('mirror-hit',owner.id,target.id,sword.id),chosen.snapshot.revision,geometry,{next:()=>.8});
 assert.ok(first.route.route==='resolver'&&first.route.result.status==='completed',JSON.stringify(first.route).slice(0,700));
 const [a,t]=first.snapshot.state;
 assert.ok(nextAttackHelp(t,a,first.snapshot.state,true,fist).length);assert.equal(nextAttackHelp(t,a,first.snapshot.state,true,sword).length,0);
 assert.ok(getEffectiveAC(t,a,first.snapshot.state,geometry.strike!.tileMap,{ranged:false,strikeWeapon:fist}).isOffGuard);
 const second=dispatchCombatAction(first.snapshot,strikeRequest('fist-hit',owner.id,target.id,fist.id),first.snapshot.revision,geometry,{next:()=>.9});
 assert.ok(second.route.route==='resolver'&&second.route.result.status==='completed',JSON.stringify(second.route).slice(0,700));
 assert.ok(nextAttackHelp(second.snapshot.state[1],second.snapshot.state[0],second.snapshot.state,true,sword).length);
 assert.equal(nextAttackHelp(second.snapshot.state[1],second.snapshot.state[0],second.snapshot.state,true,fist).length,0);
 assert.equal(projectHandwraps({...a,heldWeaponHands:{}}).weapons[0].potency,0);
}

// Weapon-delivered spells share the action and spell ledger, and area geometry.
{
 const ignition=resolveSpellEntry('Ignition',0,'arcane',8),fireball=resolveSpellEntry('Fireball',3,'arcane',8);
 const magus:Combatant={...base('Magus',[],{level:8,x:2,y:2,ac:20,saves:{fortitude:12,reflex:12,will:12},currentHp:500,maxHp:500,heroPoints:0}),feats:[feat('Spell Swipe',8),feat('Expansive Spellstrike',2)],spellcasters:[{name:'Magus',tradition:'arcane',castingSource:'class',castingType:'prepared',ability:'int',attackBonus:18,spellDC:28,slotsMax:{3:2},slotsUsed:{},spells:[ignition,fireball],preparedSlots:{3:[{spellName:fireball.name,expended:false},{spellName:fireball.name,expended:false}]}}],spellstrikeSpent:false,weapons:[{...blade,attackBonus:25,traits:['sweep']} ]};
 const t1={...foe,id:'first',x:3,y:2,ac:18,currentHp:500,maxHp:500,reactionAvailable:false,heroPoints:0},t2={...t1,id:'second',x:3,y:3},ally={...t1,id:'ally',side:'pc' as const,x:4,y:3};
 const opts=buildCastOptions(magus),ign=opts.find(o=>o.spell.name==='Ignition')!,fire=opts.find(o=>o.spell.name==='Fireball')!;
 const swipe:ActionRequest={id:'spell-swipe',actorId:magus.id,actionId:'activity:spell-swipe',targetIds:[t1.id,t2.id],choices:{weaponIds:[blade.id,blade.id],optionKey:ign.key,rank:ign.defaultRank??ign.spell.rank,spellTarget:t2.id}};
 const s=initialCombatantSnapshot([magus,t1,t2]);
 assert.ok(previewBasicAction(s,swipe,geometry).route==='resolver');
 const swiped=dispatchCombatAction(s,swipe,0,geometry,{next:()=>.65});
 assert.ok(swiped.route.route==='resolver'&&swiped.route.result.status==='completed',JSON.stringify(swiped.route.route==='resolver'&&swiped.route.result.status==='rejected'?swiped.route.result.issues:swiped.route).slice(0,1500));
 assert.equal(swiped.snapshot.state[0].actionsRemaining,0);assert.equal(swiped.snapshot.state[0].attacksThisTurn,2);assert.equal(swiped.snapshot.state[0].spellstrikeSpent,true);
 assert.ok(t2.currentHp-swiped.snapshot.state[2].currentHp>t1.currentHp-swiped.snapshot.state[1].currentHp);
 const checks=swiped.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack');assert.equal(checks.length,2);
 const invalid=dispatchCombatAction(initialCombatantSnapshot([magus,t1,{...t2,x:1,y:2}]),swipe,0,geometry,{next:()=>.65});assert.ok(invalid.route.route!=='resolver'||invalid.route.result.status==='rejected');
 const initial=initialCombatantSnapshot([magus,t1,t2,ally]);const place=deliveryPlacementChoices(initial.state,magus,fire.spell,t1.id,geometry.strike)[0];assert.ok(place);
 const req:ActionRequest={id:'expanded-strike',actorId:magus.id,actionId:'activity:expanded-spellstrike',targetIds:[t1.id],choices:{weaponIds:[blade.id],optionKey:fire.key,rank:3,placement:{...place}}};
 const expanded=dispatchCombatAction(initial,req,0,geometry,{next:()=>.65});
 assert.ok(expanded.route.route==='resolver'&&expanded.route.result.status==='completed',JSON.stringify(expanded.route.route==='resolver'&&expanded.route.result.status==='rejected'?expanded.route.result.issues:expanded.route).slice(0,1500));
 assert.equal(expanded.snapshot.state[0].actionsRemaining,1);assert.equal(expanded.snapshot.state[0].attacksThisTurn,2);assert.equal(expanded.snapshot.state[0].spellstrikeSpent,true);assert.equal(expanded.snapshot.state[0].spellcasters![0].preparedSlots![3].filter(s=>s.expended).length,1);
 const combined=expanded.snapshot.receipts.at(-1)!.changes.filter(c=>c.type==='strike.damage'&&c.entityId===t1.id);assert.equal(combined.length,1);assert.ok((combined[0].data.packets as {type:string}[]).some(p=>p.type==='fire'));assert.ok((combined[0].data.packets as {type:string}[]).some(p=>p.type==='slashing'));
 assert.ok(expanded.snapshot.state.find(c=>c.id===ally.id)!.currentHp<ally.currentHp,'area catches allies');
 assert.ok(expanded.snapshot.state.find(c=>c.id===t2.id)!.currentHp<t2.currentHp,'area catches other enemies');
 const failed=dispatchCombatAction(initialCombatantSnapshot(initial.state.map(c=>c.id===t1.id?{...c,ac:30}:c)),req,0,geometry,{next:()=>0});assert.ok(failed.route.route==='resolver'&&failed.route.result.status==='completed');assert.equal(failed.snapshot.state.find(c=>c.id===ally.id)!.currentHp,ally.currentHp,'critical failure disrupts area');
 console.log('Spell Swipe and Expansive Spellstrike: native shared debit, two rolls, area recipients and critical miss');
}
