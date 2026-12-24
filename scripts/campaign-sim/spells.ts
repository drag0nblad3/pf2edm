import {defaultHeadlessDecision} from '../../src/lib/rules/core/actionDecision';
import type {Combatant} from '../../src/types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../../src/lib/rules/core/contracts';
import type {CombatantSnapshot} from '../../src/lib/rules/integration/basicCombatActions';
import type {StrikeGeometry} from '../../src/lib/rules/integration/atomicStrike';
import {buildCastOptions} from '../../src/lib/spellcasting';
import {planCastExecution} from '../../src/lib/rules/integration/spellCastResources';
import {availableCastCosts} from '../../src/lib/rules/integration/spellCastVariants';
import {anyBonusType,compiledEffectSpellRequest,compiledAllocatedSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell,resumeCompiledEffectSpell,isCompiledEffectSpellAction} from '../../src/lib/rules/integration/atomicSpellEffect';
import {requiresPrimitiveCasterWeaponChoice,requiresPrimitiveDirectionChoice} from '../../src/lib/compendium/primitiveSpellDisplay';
import {DEFAULT_FORCED_DIRECTION} from '../../src/lib/compendium/primitiveDirectionChoice';
import {weaponStrikeChoices} from '../../src/lib/rules/integration/weaponStrikeProgram';
import {forceBarrageProjectiles} from '../../src/lib/rules/integration/spellAllocation';
import {areaSaveSpellRequest,directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell,resumeDirectSaveSpell} from '../../src/lib/rules/integration/atomicSpellSave';

export type SpellChoice={request:ActionRequest;name:string;rank:number;kind:string;priority:number};
/** Owned, currently usable offensive save spells. Target plans and resource
 * admission belong to the production resolver, not this policy. */
export function chooseOffensiveSpell(s:CombatantSnapshot,a:Combatant,g:StrikeGeometry,id:string):SpellChoice|undefined{
 if(a.actionsRemaining<1)return;
 const enemies=s.state.filter(t=>t.side==='enemy'&&!t.defeated&&t.currentHp>0);
 if(!enemies.length)return;
 const options=buildCastOptions(a).filter(o=>o.usable&&!o.spell.manualOnly&&!['item','scroll'].includes(o.kind));
 const injured=s.state.filter(t=>t.side==='pc'&&!t.defeated&&!t.voidHealing&&t.currentHp<t.maxHp*.65).sort((x,y)=>x.currentHp/x.maxHp-y.currentHp/y.maxHp);
 // Prefer higher rank damage spells, then repeatable cantrips. Do not mint
 // new preparation, spend an unavailable slot or bypass an owned choice.
 const choices:SpellChoice[]=[];
 for(const o of options){
  const ranks=o.ranks.filter(r=>r.free>0).map(r=>r.rank).sort((x,y)=>y-x);
  if(!ranks.length)ranks.push(o.defaultRank??o.spell.rank);
  for(const rank of ranks){
   for(const cost of availableCastCosts(o.spell,a.level).filter(c=>c<=a.actionsRemaining).sort((x,y)=>y-x)){
    // A hurled-weapon spell's cast choice is the caster's first eligible held weapon.
    const hurled=requiresPrimitiveCasterWeaponChoice(o.spell)?weaponStrikeChoices(a)[0]?.key:undefined;
    // A chosen push direction defaults to the ordinary radial push away from the caster.
    const pushed=requiresPrimitiveDirectionChoice(o.spell)?DEFAULT_FORCED_DIRECTION:undefined;
    const selection={actorId:a.id,optionKey:o.key,rank,actionCost:cost,...(hurled?{programChoice:hurled}:pushed?{programChoice:pushed}:{})};
    const plan=planCastExecution(a,selection);
    if(!plan.ok)continue;
    const spell=plan.spell;
    const requests:ActionRequest[]=[];
    const compiled:ActionRequest[]=[];
    const projectile=forceBarrageProjectiles(spell,a.level,cost);
    const healing=!!spell.healFormula&&['singleAlly','self'].includes(spell.targetType);
    if(healing){for(const t of injured.filter(t=>spell.targetType!=='self'||t.id===a.id))compiled.push(compiledEffectSpellRequest(id,selection,t.id));}
    if(projectile){for(const t of enemies)compiled.push(compiledAllocatedSpellRequest(id,selection,Array.from({length:projectile.count},()=>t.id)));}
    if(!healing&&!projectile&&(spell.isSpellAttack||spell.damageFormula||spell.damageComponents?.length)&&['singleEnemy','multiEnemy'].includes(spell.targetType))for(const t of enemies)compiled.push(compiledEffectSpellRequest(id,selection,t.id));
    if(spell.saveType&&!spell.isSpellAttack&&!healing&&(spell.damageFormula||spell.damageComponents?.length)&&(spell.targetType==='singleEnemy'||spell.targetType==='multiEnemy')){
     for(const t of enemies)requests.push(directSaveSpellRequest(id,selection,t.id));
     if(spell.targetType==='multiEnemy')for(let i=0;i<enemies.length;i++)for(let j=i+1;j<enemies.length;j++)requests.push(directSaveSpellRequest(id,selection,[enemies[i].id,enemies[j].id]));
    }else if(spell.saveType&&!spell.isSpellAttack&&(spell.damageFormula||spell.damageComponents?.length)&&['aoeBurst','aoeCone','aoeLine','emanation'].includes(spell.targetType)){
     for(const aim of spell.targetType==='emanation'?[undefined]:enemies.map(t=>({x:t.x,y:t.y}))){
      const req=areaSaveSpellRequest(id,selection,aim,s.state,spell,g);
      if(req&&req.targetIds.length&&req.targetIds.every(t=>enemies.some(e=>e.id===t)))requests.push(req);
     }
    }
    const req=requests.sort((x,y)=>y.targetIds.length-x.targetIds.length).find(r=>previewDirectSaveSpell(s,r,g).allowed);
    if(req)choices.push({request:req,name:spell.name,rank,kind:o.kind,priority:0});
    const compiledReq=compiled.map(r=>anyBonusType(s.state,r,g,spell)).find(r=>previewCompiledEffectSpell(s,r,g,spell).allowed);
    if(compiledReq)choices.push({request:compiledReq,name:spell.name,rank,kind:o.kind,priority:healing?1:0});
   }
  }
 }
 return choices.sort((x,y)=>y.priority-x.priority||y.request.targetIds.length-x.request.targetIds.length||y.rank-x.rank||Number(x.kind==='cantrip')-Number(y.kind==='cantrip'))[0];
}
export function executeOffensiveSpell(s:CombatantSnapshot,choice:SpellChoice,g:StrikeGeometry,rng:RandomSource){
 const compiled=isCompiledEffectSpellAction(choice.request.actionId);
 let result=compiled?executeCompiledEffectSpell(s,choice.request,s.revision,g,rng):executeDirectSaveSpell(s,choice.request,s.revision,g,rng);
 for(let n=0;result.snapshot.pending&&n<12;n++){
  const p=result.snapshot.pending;
  const decision:ReactionDecision=defaultHeadlessDecision(p,n);
  result=compiled?resumeCompiledEffectSpell(result.snapshot,decision,result.snapshot.revision,g,rng):resumeDirectSaveSpell(result.snapshot,choice.request,decision,g,rng);
 }
 return result;
}
