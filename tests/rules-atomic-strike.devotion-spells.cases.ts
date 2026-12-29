import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
const live=(c:Combatant,sel:string)=>liveCompiledModifiers(c,sel).reduce((n,m)=>n+m.value,0);

// Champion devotion spells run as native touch programs with the champion's devotion DC.
const champion=(spell:string,level=1):Combatant=>{
 const entry=resolveSpellEntry(spell,Math.ceil(level/2),'focus',level,true);
 return {...spellHero,className:'Champion',level,heroPoints:0,tempHp:0,currentHp:5,saves:{fortitude:5,reflex:3,will:4},focusPointsCurrent:1,focusPointsMax:1,focusSpells:[entry],spellcasters:[],playerAttributes:{...(spellHero.playerAttributes??{}),cha:2} as Combatant['playerAttributes']};
};
const cast=(caster:Combatant,targetId:string,others:Combatant[],rng:()=>number,id:string,devotionFeat?:import('../src/lib/rules/core/contracts').Json)=>{
 const initial=initialCombatantSnapshot([caster,...others]),option=buildCastOptions(caster).find(o=>o.spell.isFocus)!;
 assert.ok(option,'devotion cast option');
 assert.ok(option.spell.name==='Shields of the Spirit'||primitiveSpellRow(option.spell,caster,1),'native devotion row');
 const base=compiledEffectSpellRequest(id,{actorId:caster.id,optionKey:option.key,rank:option.spell.rank,actionCost:1},targetId);
 const request=devotionFeat===undefined?base:{...base,choices:{...base.choices,devotionFeat}};
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,id+JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:rng});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing devotion receipt');
 return result.snapshot.state;
};
// Lay on Hands: an ally heals 6 and gains +2 status AC; yourself heals without the AC.
{
 const caster=champion('Lay on Hands');
 const ally={...saveEnemy,id:'loh-ally',side:'pc' as const,x:caster.x+1,y:caster.y,currentHp:1,maxHp:20,tempHp:0,traits:['humanoid'],conditions:[]};
 const [after,healed]=cast(caster,ally.id,[ally],()=>{throw Error('Fixed healing rolled');},'loh-ally');
 assert.equal(healed.currentHp,7);assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,2);
 assert.equal(live(healed,'ac'),2);
 const [self]=cast(caster,caster.id,[],()=>{throw Error('Fixed healing rolled');},'loh-self');
 assert.equal(self.currentHp,11);assert.equal(live(self,'ac'),0);
}
// Lay on Hands vs undead: 1d6 vitality with a basic Fortitude save; failure adds -2 status AC.
{
 const caster=champion('Lay on Hands');
 const zombie={...saveEnemy,id:'loh-zombie',x:caster.x+1,y:caster.y,currentHp:30,maxHp:30,tempHp:0,traits:['undead','mindless'],voidHealing:true,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const state=cast(caster,zombie.id,[zombie],()=>.01,'loh-undead');
 const foe=state.find(c=>c.id===zombie.id)!;
 assert.ok(foe.currentHp<30);assert.equal(live(foe,'ac'),-2);
}
// Touch of the Void: a living foe takes void damage; yourself (undead) gains +2 status damage.
{
 const caster=champion('Touch of the Void');
 const foe={...saveEnemy,id:'tov-foe',x:caster.x+1,y:caster.y,currentHp:30,maxHp:30,tempHp:0,traits:['humanoid'],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const state=cast(caster,foe.id,[foe],()=>.01,'tov-living');
 const hit=state.find(c=>c.id===foe.id)!;
 assert.ok(hit.currentHp<30);assert.equal(live(hit,'ac'),-2);
}
{
 const caster={...champion('Touch of the Void'),traits:['undead'],voidHealing:true};
 const [self]=cast(caster,caster.id,[],()=>{throw Error('Fixed healing rolled');},'tov-self');
 assert.equal(self.currentHp,11);assert.equal(live(self,'damage'),2);assert.equal(live(self,'ac'),0);
}
// Cruelty: a 2-action Touch of the Void also enfeebles a living foe that fails (2 on a critical failure).
const feat=(name:string,extra?:string)=>({id:'feat-'+name+(extra??''),name,category:'Class',level:4,ruleStatus:'automated',...(extra?{extra}:{})}) as unknown as NonNullable<Combatant['feats']>[number];
{
 const caster={...champion('Touch of the Void',4),feats:[feat('Cruelty')]};
 const foe={...saveEnemy,id:'cruelty-foe',x:caster.x+1,y:caster.y,currentHp:40,maxHp:40,tempHp:0,traits:['humanoid'],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const state=cast(caster,foe.id,[foe],()=>.01,'cruelty',{kind:'cruelty'});
 const [after,hit]=[state.find(c=>c.id===caster.id)!,state.find(c=>c.id===foe.id)!];
 assert.equal(after.actionsRemaining,1);assert.equal(after.focusPointsCurrent,0);
 assert.equal(hit.conditions.find(c=>c.name==='Enfeebled')?.value,2);
 const initial=initialCombatantSnapshot([{...caster,feats:[]},foe]),option=buildCastOptions(caster).find(o=>o.spell.isFocus)!;
 const base=compiledEffectSpellRequest('cruelty-unowned',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:1},foe.id);
 assert.equal(previewCompiledEffectSpell(initial,{...base,choices:{...base.choices,devotionFeat:{kind:'cruelty'}}},spellGeometry).allowed,false);
}
// Mercy: a 2-action Lay on Hands also counteracts one chosen condition from the owned mercies.
{
 const caster={...champion('Lay on Hands',4),feats:[feat('Mercy','Mercy of the Mind')]};
 const ally={...saveEnemy,id:'mercy-ally',side:'pc' as const,x:caster.x+1,y:caster.y,currentHp:1,maxHp:30,tempHp:0,traits:['humanoid'],
  conditions:[{name:'Frightened' as const,value:2,sourceId:'scare',applicationId:'s1',counteractTarget:{kind:'spell' as const,rank:1,dc:12}}]};
 const state=cast(caster,ally.id,[ally],()=>.95,'mercy',{kind:'mercy',condition:'Frightened'});
 const healed=state.find(c=>c.id===ally.id)!;
 assert.equal(healed.currentHp,13);assert.equal(healed.conditions.some(c=>c.name==='Frightened'),false);
 assert.equal(state.find(c=>c.id===caster.id)!.actionsRemaining,1);
 const initial=initialCombatantSnapshot([caster,ally]),option=buildCastOptions(caster).find(o=>o.spell.isFocus)!;
 const base=compiledEffectSpellRequest('mercy-body',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:1},ally.id);
 assert.equal(previewCompiledEffectSpell(initial,{...base,choices:{...base.choices,devotionFeat:{kind:'mercy',condition:'Sickened'}}},spellGeometry).allowed,false);
}
// Greater devotion choices use the same cast, save, and counteract owners.
{
 const caster={...champion('Touch of the Void',8),feats:[feat('Cruelty'),{...feat('Greater Cruelty'),id:'feats:u2rvvAqZBugZgcYg',level:8}]};
 const foe={...saveEnemy,id:'greater-cruelty-foe',x:caster.x+1,y:caster.y,currentHp:100,maxHp:100,tempHp:0,traits:['humanoid'],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const state=cast(caster,foe.id,[foe],()=>.01,'greater-cruelty',{kind:'cruelty',condition:'Stupefied'});
 assert.equal(state.find(c=>c.id===foe.id)!.conditions.find(c=>c.name==='Stupefied')?.value,2);
 assert.equal(state.find(c=>c.id===foe.id)!.conditions.some(c=>c.name==='Enfeebled'),false);
 const {mercyConditions,devotionFeatIssue}=await import('../src/lib/rules/integration/devotionFeats');
 assert.ok(devotionFeatIssue([{...caster,feats:[feat('Cruelty')]},foe],caster.id,'spells:jFmWSIpJGGebim6y',[foe.id],{kind:'cruelty',condition:'Clumsy'},1));
 const healer={...champion('Lay on Hands',8),feats:[feat('Mercy','Mercy of the Mind'),{...feat('Greater Mercy'),id:'feats:kZdcoaTD849QalR9',level:8}]};
 assert.ok(mercyConditions(healer).includes('Slowed'));
 assert.ok(mercyConditions(healer).includes('Confused'));
 assert.ok(!mercyConditions(healer).includes('Drained'));
 const ally={...foe,id:'greater-mercy-ally',side:'pc' as const,conditions:[{name:'Slowed' as const,value:1,sourceId:'slow',applicationId:'slow-1',counteractTarget:{kind:'spell' as const,rank:1,dc:12}}]};
 const healed=cast(healer,ally.id,[ally],()=>.95,'greater-mercy',{kind:'mercy',condition:'Slowed'}).find(c=>c.id===ally.id)!;
 assert.equal(healed.conditions.some(c=>c.name==='Slowed'),false);
}
{
 const caster={...champion('Lay on Hands',8),feats:[{...feat('Heal Mount'),id:'feats:LnSMRHjMArCkE4w1',level:8}]};
 const mount={...saveEnemy,id:'healing-mount',side:'pc' as const,x:caster.x+1,y:caster.y,traits:['animal'],isMount:true,masterCombatantId:caster.id,currentHp:1,maxHp:100,tempHp:0,conditions:[]};
 assert.equal(cast(caster,mount.id,[mount],()=>.95,'heal-own-mount').find(c=>c.id===mount.id)!.currentHp,41);
 const other={...mount,masterCombatantId:'other-owner'};
 assert.equal(cast(caster,other.id,[other],()=>.95,'heal-other-mount').find(c=>c.id===other.id)!.currentHp,25);
}
// Mercy against creature abilities: a creature effect's level and DC, and a creature's hold (its Escape DC).
{
 const caster={...champion('Lay on Hands',4),feats:[feat('Mercy','Mercy of the Body'),feat('Mercy','Mercy of Grace'),feat('Mercy','Mercy of the Mind')]};
 const holder={...saveEnemy,id:'mercy-holder',level:2,skills:{athletics:6},x:caster.x+2,y:caster.y,currentHp:30,maxHp:30,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const blinded={...saveEnemy,id:'mercy-blind',side:'pc' as const,x:caster.x+1,y:caster.y,currentHp:20,maxHp:30,tempHp:0,traits:['humanoid'],
  conditions:[{name:'Blinded' as const,sourceId:holder.id,applicationId:'gaze-1',counteractTarget:{kind:'nonspell' as const,level:2,dc:18}}]};
 const seen=cast(caster,blinded.id,[blinded,holder],()=>.95,'mercy-blind',{kind:'mercy',condition:'Blinded'}).find(c=>c.id===blinded.id)!;
 assert.equal(seen.conditions.some(c=>c.name==='Blinded'),false);
 const grabbed={...blinded,id:'mercy-grab',conditions:[{name:'Grabbed' as const,sourceId:holder.id,combatGrabHold:true,endsOutsideSourceHandReach:true,durationRounds:2,expiresOnId:holder.id,expiresAt:'end' as const}]};
 const freed=cast(caster,grabbed.id,[grabbed,holder],()=>.95,'mercy-grab',{kind:'mercy',condition:'Grabbed'}).find(c=>c.id===grabbed.id)!;
 assert.equal(freed.conditions.some(c=>c.name==='Grabbed'),false);
 // A critical failure against the hold's Escape DC leaves it in place.
 const held=cast(caster,grabbed.id,[grabbed,holder],()=>0,'mercy-grab-fail',{kind:'mercy',condition:'Grabbed'}).find(c=>c.id===grabbed.id)!;
 assert.equal(held.conditions.some(c=>c.name==='Grabbed'),true);
 // A Strike rider records no DC: the creature's level and the level-based DC (16 at level 2).
 const scared={...blinded,id:'mercy-scared',conditions:[{name:'Frightened' as const,value:1,sourceId:holder.id},{name:'Off-Guard' as const,sourceId:holder.id,durationRounds:1}]};
 const calm=cast(caster,scared.id,[scared,holder],()=>.95,'mercy-rider',{kind:'mercy',condition:'Frightened'}).find(c=>c.id===scared.id)!;
 assert.equal(calm.conditions.some(c=>c.name==='Frightened'),false);assert.equal(calm.conditions.some(c=>c.name==='Off-Guard'),true);
 const {planConditionCounteract}=await import('../src/lib/rules/integration/conditionCounteractDose');
 const mind={rank:2,modifier:0,conditions:['Frightened'] as const,chosen:true as const} as unknown as import('../src/lib/rules/integration/conditionCounteractDose').DoseRow;
 assert.deepEqual(planConditionCounteract(mind,scared,'Frightened',[scared,holder]).groups?.[0].target,{kind:'nonspell',level:2,dc:16});
 // A self-inflicted condition is not another creature's effect.
 assert.ok(planConditionCounteract(mind,{...scared,conditions:[{name:'Frightened',value:1,sourceId:scared.id}]},'Frightened',[scared,holder]).issue);
 // Without a live holder there is no effect to counteract.
 const initial=initialCombatantSnapshot([caster,grabbed]),option=buildCastOptions(caster).find(o=>o.spell.isFocus)!;
 const base=compiledEffectSpellRequest('mercy-no-holder',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:1},grabbed.id);
 assert.equal(previewCompiledEffectSpell(initial,{...base,choices:{...base.choices,devotionFeat:{kind:'mercy',condition:'Grabbed'}}},spellGeometry).allowed,false);
}
// Shields of the Spirit: raises the shield; allies in the aura get +1 status AC and their attackers take spirit damage.
{
 const {dispatchCombatAction,strikeRequest}=await import('../src/lib/rules/integration/basicCombatActions');
 const {SeededRandom}=await import('../src/lib/rules/core/transactionSupport');
 const {getEffectiveAC}=await import('../src/lib/rules/combat/armorClass');
 const {geometry}=await import('./rules-atomic-strike.core-reactions-checkpoints.cases');
 const shield={name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20};
 const caster={...champion('Shields of the Spirit',4),feats:[feat('Security')],shield,shieldHeld:true,hasChampionsReaction:true,championCause:'justice'} as Combatant;
 const ally={...saveEnemy,id:'sots-ally',side:'pc' as const,x:caster.x+2,y:caster.y,currentHp:30,maxHp:30,tempHp:0,traits:['humanoid'],conditions:[]};
 const far={...ally,id:'sots-far',x:caster.x+6};
 const foe={...saveEnemy,id:'sots-foe',x:ally.x+1,y:ally.y,currentHp:40,maxHp:40,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const state=cast(caster,caster.id,[ally,far,foe],()=>{throw Error('Marker cast rolled');},'sots');
 const after=state.find(c=>c.id===caster.id)!;
 assert.ok(after.conditions.some(c=>c.name==='Shield Raised'));assert.equal(after.conditions.find(c=>c.name==='Shields of the Spirit')?.value,1);
 const ac=(id:string,s:Combatant[])=>getEffectiveAC(s.find(c=>c.id===id)!,null,s,new Map()).ac;
 assert.equal(ac(ally.id,state)-ac(ally.id,[caster,ally,far,foe]),1);assert.equal(ac(far.id,state),ac(far.id,[caster,ally,far,foe]));
 // The champion is not their own ally: the raised shield only.
 assert.equal(ac(caster.id,state)-ac(caster.id,[{...caster,conditions:[{name:'Shield Raised'}]},ally,far,foe]),0);
 const swing=dispatchCombatAction(initialCombatantSnapshot(state.map(c=>c.id===foe.id?{...c,weapons:[{...spellHero.weapons[0],attackBonus:-20}]}:c.id===caster.id?{...c,reactionAvailable:false}:c)),strikeRequest('sots-swing',foe.id,ally.id,spellHero.weapons[0].id),0,{...geometry,strike:{...geometry.strike,turnOwnerId:foe.id}} as never,new SeededRandom(3));
 const swingResult=(swing as {route?:{result?:{status:string;snapshot:{state:Combatant[]};issues?:unknown}}}).route?.result;
 assert.equal(swingResult?.status,'completed',JSON.stringify(swingResult?.issues));
 if(swingResult?.status==='completed'){const hurt=swingResult.snapshot.state.find(c=>c.id===foe.id)!;assert.ok(hurt.currentHp<40&&hurt.currentHp>=36,'spirit damage on a miss: '+hurt.currentHp);}
 // Spell attacks and other attack rolls (bombs, blasts) trigger the shield too.
 {
  const ignition=resolveSpellEntry('Ignition',0,'arcane',1);
  // Native primitive spells are PC-cast, so the champion's party is the enemy side here.
  const mage:Combatant={...spellHero,id:'sots-mage',side:'pc',x:ally.x+1,y:ally.y,currentHp:40,maxHp:40,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],spellcasters:[{...spellHero.spellcasters![0],attackBonus:-20,spells:[ignition]}],reactionAvailable:false} as Combatant;
  const board:Combatant[]=[...state.filter(c=>c.id!==foe.id).map((c):Combatant=>({...c,side:'enemy' as const,...(c.id===caster.id?{reactionAvailable:false}:{})})),mage];
  const option=buildCastOptions(mage).find(o=>o.usable&&o.spell.name==='Ignition')!;
  const request=compiledEffectSpellRequest('sots-ignition',{actorId:mage.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2,programChoice:'melee'},ally.id);
  const spellGeom={...spellGeometry,turnOwnerId:mage.id};
  const done=executeCompiledEffectSpell(initialCombatantSnapshot(board),request,0,spellGeom as never,new SeededRandom(5));
  assert.equal(done.status,'completed',JSON.stringify((done as {issues?:unknown}).issues??done).slice(0,900));
  const hp=done.snapshot.state.find(c=>c.id===mage.id)!.currentHp;assert.ok(hp<40&&hp>=36,'spirit damage on a spell attack: '+hp);
  // Without the spell's marker the attacker is unharmed.
  const unshielded=executeCompiledEffectSpell(initialCombatantSnapshot(board.map(c=>c.id===caster.id?{...c,conditions:c.conditions.filter(x=>x.name!=='Shields of the Spirit')}:c)),request,0,spellGeom as never,new SeededRandom(5));
  assert.equal(unshielded.status,'completed');assert.equal(unshielded.snapshot.state.find(c=>c.id===mage.id)!.currentHp,40);
  const {routeNativePlannedAttack}=await import('../src/lib/rules/integration/nativePlannedAttack');
  const bomber={...foe,id:'sots-bomber'};
  const bombBoard=state.filter(c=>c.id!==foe.id).map(c=>c.id===caster.id?{...c,reactionAvailable:false}:c).concat(bomber);
  const binding={source:{id:'fixture:bomb',kind:'basic' as const,name:'Fixture bomb'},cost:1 as const,traits:['attack'],issue:()=>undefined,
   plan:(actors:readonly Combatant[])=>({state:[...actors],label:'Fixture bomb',check:{natural:2,total:2,ac:20,degree:'criticalFailure' as const},damage:[]})};
  const thrown=routeNativePlannedAttack(initialCombatantSnapshot(bombBoard),{id:'sots-bomb',actorId:bomber.id,targetIds:[ally.id],actionId:'fixture:bomb'},{...geometry.strike,turnOwnerId:bomber.id} as never,binding,new SeededRandom(7));
  assert.ok(thrown.kind==='native'&&thrown.result.status==='completed',JSON.stringify(thrown).slice(0,400));
  if(thrown.kind==='native'&&thrown.result.status==='completed'){const b=thrown.result.snapshot.state.find(c=>c.id===bomber.id)!.currentHp;assert.ok(b<40&&b>=36,'spirit damage on a planned attack: '+b);}
 }
 // Security: a 2-action cast gives an ally a companion shield that works outside the aura.
 const two=cast(caster,caster.id,[ally,far,foe],()=>{throw Error('Marker cast rolled');},'security',{kind:'security',allyId:ally.id});
 assert.equal(two.find(c=>c.id===caster.id)!.actionsRemaining,1);
 const moved=two.map(c=>c.id===ally.id?{...c,x:caster.x+7}:c.id===caster.id?{...c,conditions:c.conditions.filter(x=>x.name!=='Shield Raised')}:c);
 assert.equal(ac(ally.id,moved)-ac(ally.id,[caster,{...ally,x:caster.x+7},far,foe]),1);
 const initial=initialCombatantSnapshot([caster,ally,far,foe]),option=buildCastOptions(caster).find(o=>o.spell.isFocus)!;
 const base=compiledEffectSpellRequest('security-far',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:1},caster.id);
 assert.equal(previewCompiledEffectSpell(initial,{...base,choices:{...base.choices,devotionFeat:{kind:'security',allyId:far.id}}},spellGeometry).allowed,false);
}
console.log('Champion devotion spells: Lay on Hands, Touch of the Void, Shields of the Spirit, Cruelty, Mercy and Security run natively.');
