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
