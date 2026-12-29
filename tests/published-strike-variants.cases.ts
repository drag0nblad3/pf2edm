import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {animistApparitions} from '../src/lib/animistApparitions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {PUBLISHED_STRIKE_VARIANTS} from '../src/lib/rules/integration/publishedStrikeVariants';
import {strikeVariantRequest,variantFlatCheckDC,withVariantDamage} from '../src/lib/rules/integration/strikeVariants';
import {classStanceRequest} from '../src/lib/rules/integration/classStanceActions';
import {criticalShoveFt} from '../src/lib/earlyClassFeatures';
import {geometry,hero,enemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';

for(const v of PUBLISHED_STRIKE_VARIANTS){
 const feat=lookupCompendiumFeat(v.source.name)!;
 assert.deepEqual([feat.sourceId,Number(feat.a),['attack',...feat.t.filter(t=>t!=='unstable')]],[v.id.replace(':unstable',''),v.cost,v.traits.filter(t=>t!=='unstable')],v.source.name);
 assert.equal(v.traits.includes('unstable'),!!v.unstable,'only the version that says so is unstable');
 assert.equal(classifyImportedFeat(feat.n,'Class',feat.l).combatActionKey,v.boardKey??'custom_active','the board offers '+feat.n);
}
const variant=(name:string)=>PUBLISHED_STRIKE_VARIANTS.find(v=>v.source.name===name)!;
const w=(patch:Partial<WeaponAttack>)=>({id:'w',name:'Weapon',attackBonus:20,damageDice:1,damageDie:8,damageBonus:0,damageType:'piercing',isRanged:true,rangeIncrementFt:60,reachFt:5,reload:0,traits:[],propertyRunes:[],weaponCategory:'martial',...patch}) as WeaponAttack;
const bow=w({group:'bow'}),sword=w({group:'sword',isRanged:false,damageType:'slashing'}),gun=w({group:'firearm',damageDice:2});
const who=(name:string,className:string,level:number,category:'Class'|'Archetype',weapon:WeaponAttack,patch:Partial<Combatant>={}):Combatant=>
 ({...hero,className,level,weapons:[weapon],feats:[{...classifyImportedFeat(name,category,level),slot:'Test'}],...patch}) as Combatant;
const mods=(name:string,a:Combatant,t:Combatant,x:WeaponAttack)=>variant(name).attackModifiers!(a,t,x).map(m=>[m.type,m.value]);
const damage=(name:string,a:Combatant,t:Combatant,x:WeaponAttack)=>variant(name).damage!(a,x,t);

for(const [name,cls,level,cat] of [['Incredible Aim','Fighter',8,'Class'],["Sniper's Aim",'Gunslinger',6,'Class'],["Archer's Aim",'Fighter',8,'Archetype']] as const){
 const a=who(name,cls,level,cat,bow,name.startsWith('Sniper')?{playerSubclass:'Way of the Sniper'}:{});
 assert.equal(variant(name).issue(a,enemy,bow),undefined,name);
 assert.deepEqual(mods(name,a,enemy,bow),[['circumstance',2]],name);
 assert.ok(variant(name).issue(a,enemy,sword),name+' needs a ranged weapon');
 assert.ok(variant(name).issue({...a,feats:[]},enemy,bow),name+' must be owned');
 assert.deepEqual(damage(name,a,enemy,bow),{},name);
 assert.equal(variantFlatCheckDC(variant(name).id,'concealed',5),0);
 assert.equal(variantFlatCheckDC(variant(name).id,'hidden',11),name.startsWith('Archer')?5:11);
}
assert.equal(variantFlatCheckDC('basic:strike','concealed',5),5,'an ordinary Strike keeps its flat check');

{
 for(const [level,bonus] of [[8,4],[11,6],[15,8]]){
  const a=who('Deadly Aim','Ranger',level,'Class',bow,{huntedPreyId:enemy.id} as Partial<Combatant>);
  assert.equal(variant('Deadly Aim').issue(a,enemy,bow),undefined);
  assert.deepEqual(mods('Deadly Aim',a,enemy,bow),[['circumstance',-2]]);
  assert.deepEqual(damage('Deadly Aim',a,enemy,bow).damageModifiers?.map(m=>[m.type,m.value]),[['circumstance',bonus]]);
 }
 assert.ok(variant('Deadly Aim').issue(who('Deadly Aim','Ranger',8,'Class',bow),enemy,bow),'only against the hunted prey');
}
{
 const a=who('Enchanting Shot','Fighter',8,'Archetype',bow);
 assert.deepEqual([1,2,3,4].map(n=>damage('Enchanting Shot',a,enemy,{...bow,damageDice:n}).activatedDamage![0].formula),['2d6','2d6','3d6','4d6']);
 assert.equal(variant('Enchanting Shot').onHit!(a,false,a.id).length,0);
 assert.equal(variant('Enchanting Shot').onHit!(a,true,a.id)[0].name,'Stunned');
}
{
 const a=who('Blessed Sentinel','Fighter',6,'Archetype',sword),v=variant('Blessed Sentinel');
 assert.deepEqual(damage(v.source.name,a,enemy,sword).activatedDamage,[{category:'ordinary',damageType:'spirit',formula:'1d4'}]);
 assert.equal(damage(v.source.name,a,{...enemy,traits:['Fiend']},sword).activatedDamage![0].formula,'2d4');
 assert.ok(v.weapon!(sword).traits.includes('Holy')&&!sword.traits.includes('Holy'),'holy for this Strike only');
 assert.equal(v.attacks,2);
}
{
 const a=who('Hell-Lancer Shot','Fighter',10,'Archetype',gun),fiend={...enemy,traits:['Fiend']};
 assert.ok(variant('Hell-Lancer Shot').issue(a,enemy,gun),'fiends only');
 assert.equal(variant('Hell-Lancer Shot').issue(a,fiend,gun),undefined);
 assert.deepEqual(damage('Hell-Lancer Shot',a,fiend,gun).damageModifiers?.map(m=>[m.type,m.value]),[['circumstance',4]]);
}
{
 const witness=animistApparitions.find(x=>x.lores.includes('Heraldry Lore'))!,other=animistApparitions.find(x=>x.lores.includes('Ocean Lore'))!;
 const a=who('Grudge Strike','Animist',6,'Class',sword,{animistApparitions:[witness.id,other.id]});
 assert.equal(variant('Grudge Strike').issue(a,enemy,sword),undefined);
 assert.ok(variant('Grudge Strike').issue({...a,animistApparitions:[other.id]},enemy,sword));
 assert.equal(damage('Grudge Strike',a,enemy,sword).activatedDamage![0].damageType,'void');
 assert.deepEqual(damage('Grudge Strike',a,{...enemy,traits:['undead']},sword).activatedDamage,[{category:'ordinary',damageType:'vitality',formula:'2d6'}]);
 assert.deepEqual(mods('Grudge Strike',a,enemy,sword),[['circumstance',2]]);
}
// Extra damage from the action joins what the Strike already had.
assert.equal(withVariantDamage({activatedDamage:[{category:'ordinary',damageType:'fire',formula:'1d6'}]},{activatedDamage:[{category:'ordinary',damageType:'mental',formula:'2d6'}]})!.activatedDamage!.length,2);
// Through the ordinary Strike route: cost, attacks counted, damage dealt once.
{
 const id=variant('Blessed Sentinel').id,a=who('Blessed Sentinel','Fighter',6,'Archetype',sword);
 const run=dispatchCombatAction(initialCombatantSnapshot([a,enemy]),strikeVariantRequest('bs','hero',id,'enemy','w'),0,geometry,new SeededRandom(42));
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,600));
 const after=run.snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([after.actionsRemaining,after.attacksThisTurn,after.flourishUsed],[1,2,true]);
 const packets=JSON.stringify(run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.damage')?.data);
 assert.equal(packets.split('"type":"spirit"').length-1,1,packets);
 // The holy trait reaches a weakness to it, and an ordinary Strike does not.
 const hp=(actionId:string,weaknesses:{type:string;value:number}[])=>{
  const r=dispatchCombatAction(initialCombatantSnapshot([a,{...enemy,currentHp:200,maxHp:200,weaknesses}]),strikeVariantRequest('h','hero',actionId,'enemy','w'),0,geometry,new SeededRandom(42));
  return r.snapshot.state.find(c=>c.id==='enemy')!.currentHp;
 };
 assert.equal(hp(id,[])-hp(id,[{type:'holy',value:5}]),5);
 assert.equal(hp('basic:strike',[])-hp('basic:strike',[{type:'holy',value:5}]),0);
 const none=previewBasicAction(initialCombatantSnapshot([{...a,feats:[]},enemy]),strikeVariantRequest('bs2','hero',id,'enemy','w'),geometry);
 assert.ok(none.route==='resolver'&&!none.result.allowed,'feat required');
}
{
 const id=variant('Enchanting Shot').id,a=who('Enchanting Shot','Fighter',8,'Archetype',bow);
 const run=dispatchCombatAction(initialCombatantSnapshot([a,enemy]),strikeVariantRequest('es','hero',id,'enemy','w'),0,geometry,new SeededRandom(42));
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,600));
 assert.ok(JSON.stringify(run.snapshot.receipts.at(-1)!.changes).includes('"mental"'));
}
// Ivy Playhouse Strike: weaker, nonlethal, and the target is clumsy.
{
 const a=who('Ivy Playhouse Strike','Fighter',4,'Archetype',{...sword,damageDice:2}),v=variant('Ivy Playhouse Strike');
 assert.deepEqual(damage('Ivy Playhouse Strike',a,enemy,a.weapons[0]).damageModifiers?.map(m=>[m.type,m.value]),[['circumstance',-2]]);
 assert.ok(v.weapon!(sword).traits.includes('Nonlethal')&&v.issue(a,enemy,bow));
 assert.deepEqual(v.onHit!(a,true,a.id).map(c=>[c.name,c.value,c.durationRounds,c.expiresAt]),[['Clumsy',1,2,'end']]);
}
const strikeOnce=(a:Combatant,t:Combatant,id:string,d20:number,o:{slot?:string;die?:number}={})=>{
 let first=true;
 const run=dispatchCombatAction(initialCombatantSnapshot([a,t]),strikeVariantRequest('one'+id+d20,'hero',id,'enemy',a.weapons[0].id,undefined,o.slot),0,geometry,{next:()=>{if(first){first=false;return (d20-0.5)/20;}return o.die??0.5;}});
 return {status:run.route.route==='resolver'?run.route.result.status:run.route.route,issues:JSON.stringify(run.route).slice(0,500),me:run.snapshot.state.find(c=>c.id==='hero')!,foe:run.snapshot.state.find(c=>c.id==='enemy')!};
};
// Shield Wallop requires a wielded shield and applies Stupefied after actual damage.
{
 const {lookupEquipmentByName}=await import('../src/lib/equipmentCompendium');
 const boss=w({name:'Shield Boss',group:'shield',isRanged:false,damageType:'bludgeoning',equipmentSourceId:lookupEquipmentByName('Shield Boss')!.id});
 const shield={name:'Tower Shield',equipmentSourceId:lookupEquipmentByName('Tower Shield')!.id,acBonus:2,hardness:5,maxHp:20,currentHp:20};
 const a=who('Shield Wallop','Guardian',8,'Class',boss,{shieldHeld:true,shield,heldWeaponHands:{}});
 const v=variant('Shield Wallop'),foe={...enemy,currentHp:100,maxHp:100,ac:25,conditions:[],resistances:[],weaknesses:[]};
 assert.equal(v.issue(a,foe,boss),undefined);
 assert.ok(v.issue({...a,shieldHeld:false},foe,boss));
 assert.ok(v.issue(a,foe,sword));
 assert.equal(v.onDamage!(a,false)[0].value,2);
 assert.equal(v.onDamage!(a,true)[0].value,3);
 const steel={...a,shield:{...shield,name:'Steel Shield',equipmentSourceId:lookupEquipmentByName('Steel Shield')!.id}};
 assert.equal(v.onDamage!(steel,false)[0].value,1);
 const hit=strikeOnce(a,foe,v.id,10);
 assert.equal(hit.status,'completed',hit.issues);
 assert.equal(hit.foe.conditions.find(c=>c.name==='Stupefied')?.value,2);
 assert.equal(strikeOnce(a,foe,v.id,20).foe.conditions.find(c=>c.name==='Stupefied')?.value,3);
 assert.equal(strikeOnce(a,{...foe,resistances:[{type:'bludgeoning',value:100}]},v.id,10).foe.conditions.some(c=>c.name==='Stupefied'),false);
}
// Slayer's Strike: an extra weapon die of vitality damage, and more on every later hit with that weapon.
{
 const zombie={...enemy,traits:['undead'],currentHp:300,maxHp:300,ac:25,weaknesses:[],resistances:[]},a=who("Slayer's Strike",'Fighter',4,'Archetype',{...sword,damageDice:2}),id=variant("Slayer's Strike").id;
 assert.ok(variant("Slayer's Strike").issue(a,enemy,sword),'undead only');
 assert.deepEqual(damage("Slayer's Strike",{...a,level:10},zombie,a.weapons[0]).activatedDamage,[{category:'ordinary',damageType:'vitality',formula:'2d8'}]);
 const plain=strikeOnce(a,zombie,'basic:strike',10),slain=strikeOnce(a,zombie,id,10);
 assert.equal(slain.status,'completed',slain.issues);
 assert.equal(plain.foe.currentHp-slain.foe.currentHp,5,'one more d8');
 assert.deepEqual([slain.me.actionsRemaining,slain.me.attacksThisTurn,slain.me.flourishUsed],[1,2,true]);
 const again=strikeOnce(slain.me,slain.foe,'basic:strike',19),fresh=strikeOnce(slain.me,{...slain.foe,conditions:[]},'basic:strike',19);
 assert.equal(fresh.foe.currentHp-again.foe.currentHp,2,'then one per weapon die');
}
// Channel Smite: spends a font or prepared slot hit or miss, and the spell rides the Strike.
{
 const {buildCharacterSheetFromDraft,createRecommendedDraft}=await import('../src/lib/pf2eBuilderData');
 const {CHANNEL_SMITE,channelSmiteSlots}=await import('../src/lib/rules/integration/vitalityRiders');
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',4),selectedFeats:['Channel Smite']});
 assert.ok(sheet.feats.some(f=>f.publishedFeatSourceId===CHANNEL_SMITE&&f.combatActionKey==='custom_active'),'a cleric can take it');
 const mace={...sword,name:'Mace',damageType:'bludgeoning'},cleric=(feats:string[]=[]):Combatant=>({...hero,className:'Cleric',level:4,spellcasters:sheet.spellcasters,weapons:[mace],feats:[...sheet.feats,...feats.map(n=>({...classifyImportedFeat(n,'Class',1),slot:'Test'}))]}) as Combatant;
 const a=cleric(),slots=channelSmiteSlots(a),heal=slots.find(s=>s.spell==='heal')!;
 assert.ok(heal,'the font gives Heal: '+JSON.stringify(slots));
 const free=(c:Combatant)=>c.spellcasters!.flatMap(s=>Object.values(s.preparedSlots??{}).flat()).filter(s=>s&&!s.expended).length;
 const zombie={...enemy,traits:['undead'],immunities:[],currentHp:300,maxHp:300,ac:25,weaknesses:[],resistances:[]},living={...zombie,traits:['humanoid']};
 const plain=strikeOnce(a,zombie,'basic:strike',10),smite=strikeOnce(a,zombie,CHANNEL_SMITE,10,{slot:heal.key});
 assert.equal(smite.status,'completed',smite.issues);
 assert.equal(plain.foe.currentHp-smite.foe.currentHp,5*heal.rank,'a failed save against '+heal.rank+'d8');
 assert.deepEqual([smite.me.actionsRemaining,smite.me.attacksThisTurn,free(a)-free(smite.me)],[1,1,1]);
 const critPlain=strikeOnce(a,zombie,'basic:strike',20),crit=strikeOnce(a,zombie,CHANNEL_SMITE,20,{slot:heal.key});
 assert.equal(critPlain.foe.currentHp-crit.foe.currentHp,10*heal.rank,'a critical hit is a critically failed save');
 const miss=strikeOnce(a,zombie,CHANNEL_SMITE,1,{slot:heal.key});
 assert.deepEqual([miss.foe.currentHp,free(a)-free(miss.me)],[300,1],'spent on a miss');
 const wasted=strikeOnce(a,living,CHANNEL_SMITE,10,{slot:heal.key});
 assert.deepEqual([wasted.foe.currentHp,free(a)-free(wasted.me)],[strikeOnce(a,living,'basic:strike',10).foe.currentHp,1],'Heal does not hurt the living');
 assert.equal(new Set(slots.map(x=>x.spell+x.rank)).size,slots.length,'one line for each spell and rank');
 const robot=strikeOnce({...a},{...zombie,traits:['Construct']},CHANNEL_SMITE,10,{slot:heal.key});
 assert.equal(robot.foe.currentHp,plain.foe.currentHp,'a construct is neither living nor undead, however its trait is written');
 const hands=strikeOnce(cleric(['Healing Hands']),zombie,CHANNEL_SMITE,10,{slot:heal.key,die:0.99});
 assert.equal(strikeOnce(a,zombie,CHANNEL_SMITE,10,{slot:heal.key,die:0.99}).foe.currentHp-hands.foe.currentHp,2*heal.rank,'Healing Hands rolls d10s');
 for(const slot of [undefined,'9|nothing'])assert.equal(strikeOnce(a,zombie,CHANNEL_SMITE,10,{slot}).status,'rejected','a slot must be chosen');
 assert.equal(strikeOnce({...a,feats:a.feats!.filter(f=>f.publishedFeatSourceId!==CHANNEL_SMITE)},zombie,CHANNEL_SMITE,10,{slot:heal.key}).status,'rejected');
}
// Instructive Strike: a hit offers a free Recall Knowledge, a critical hit adds +2 to it.
{
 const id='feats:6TlBZSPr18Y8WiNk',blade={...sword,attackBonus:8},foe={...enemy,ac:15,currentHp:200,maxHp:200};
 const a=who('Instructive Strike','Thaumaturge',4,'Class',blade,{actionsRemaining:3,attacksThisTurn:0});
 const offer=(d20:number)=>{const r=strikeOnce(a,foe,id,d20);assert.equal(r.status,'completed');return r.me.combatAssessmentOffer&&[r.me.combatAssessmentOffer.targetId,r.me.combatAssessmentOffer.bonus];};
 assert.deepEqual([offer(10),offer(20),offer(2)],[[foe.id,0],[foe.id,2],undefined]);
 assert.equal(strikeOnce(a,foe,id,10).foe.currentHp,strikeOnce(a,foe,'basic:strike',10).foe.currentHp);
 assert.equal(strikeOnce({...a,feats:[]},foe,id,10).status,'rejected');
}
// Archetype stances, for any class and in armor.
{
 const enter=(a:Combatant,stance:'Golden Erinys Stance'|'Powder Punch Stance')=>dispatchCombatAction(initialCombatantSnapshot([a,enemy]),classStanceRequest('stance',a.id,stance),0,geometry,new SeededRandom(1));
 const hit=(state:Combatant[],weaponId:string,natural:number,id='hit')=>{
  const r=dispatchCombatAction(initialCombatantSnapshot(state),{id,actorId:hero.id,actionId:'basic:strike',targetIds:[enemy.id],choices:{weaponId}},0,geometry,{next:()=>(natural-.5)/20});
  assert.ok(r.snapshot.receipts[0]?.status==='completed',JSON.stringify(r.route).slice(0,500));return r.snapshot.state;
 };
 const foe={...enemy,ac:15,currentHp:200,maxHp:200},hurt=(s:Combatant[])=>200-s.find(c=>c.id===enemy.id)!.currentHp;
 const fang=w({id:'fang',name:"Fury's Fang",group:'brawling',isRanged:false,damageDie:6,weaponCategory:'unarmed',traits:['Agile','Backstabber','Finesse','Forceful','Nonlethal','Unarmed'],requiresStance:'Golden Erinys Stance'});
 const knight=who('Golden Erinys Stance','Fighter',4,'Archetype',fang,{weapons:[fang,sword],wearingArmor:true,classDC:19,actionsRemaining:3,attacksThisTurn:0});
 assert.equal(enter({...knight,feats:[]},'Golden Erinys Stance').snapshot.revision,0,'the feat is required');
 const inStance=enter(knight,'Golden Erinys Stance');
 assert.equal(inStance.snapshot.receipts[0]?.status,'completed',JSON.stringify(inStance.route).slice(0,400));
 const me=inStance.snapshot.state.find(c=>c.id===hero.id)!,sick=(s:Combatant[])=>s.find(c=>c.id===enemy.id)!.conditions.find(c=>c.name==='Sickened');
 assert.deepEqual([sick(hit([me,foe],'fang',20))?.value,sick(hit([me,foe],'fang',20))?.spellDC],[1,19]);
 assert.equal(sick(hit([{...me,weapons:[{...fang,attackBonus:8},sword]},foe],'fang',10)),undefined,'critical hits only');
 assert.equal(sick(hit([me,foe],'w',20)),undefined,'piercing damage only');
 const fist=w({id:'fist',name:'Fist',group:'brawling',isRanged:false,damageType:'bludgeoning',damageDie:4,attackBonus:8,traits:['Agile','Finesse','Unarmed']}),blade={...sword,attackBonus:8};
 const puncher=who('Powder Punch Stance','Fighter',4,'Archetype',fist,{weapons:[fist,blade],actionsRemaining:3,attacksThisTurn:0});
 const lit=enter(puncher,'Powder Punch Stance').snapshot.state.find(c=>c.id===hero.id)!;
 const plain=hurt(hit([puncher,foe],'fist',10)),first=hit([lit,foe],'fist',10);
 assert.equal(hurt(first)-plain,1,'1 fire damage');
 const next=hit(first.map(c=>c.id===hero.id?{...c,attacksThisTurn:0}:c),'fist',10,'again');
 assert.equal(hurt(next)-hurt(first),plain,'only the first Strike');
 assert.equal(hurt(hit([lit,foe],'w',10)),hurt(hit([puncher,foe],'w',10)),'not with a sword');
 const after=hit([lit,foe],'w',10).map(c=>c.id===hero.id?{...c,attacksThisTurn:0}:c);
 assert.equal(hurt(hit(after,'fist',10,'then'))-hurt(after),plain+1,'a sword Strike before it does not count');
 assert.deepEqual([criticalShoveFt(lit),criticalShoveFt(puncher)],[15,10]);
}
console.log('Published Strike variants: numbers, requirements, attacks counted and one payment passed');
