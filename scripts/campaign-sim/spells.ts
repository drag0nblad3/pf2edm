import type {Combatant} from '../../src/types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../../src/lib/rules/core/contracts';
import type {CombatantSnapshot} from '../../src/lib/rules/integration/basicCombatActions';
import type {StrikeGeometry} from '../../src/lib/rules/integration/atomicStrike';
import {buildCastOptions} from '../../src/lib/spellcasting';
import {planCastExecution} from '../../src/lib/rules/integration/spellCastResources';
import {availableCastCosts} from '../../src/lib/rules/integration/spellCastVariants';
import {areaSaveSpellRequest,directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell,resumeDirectSaveSpell} from '../../src/lib/rules/integration/atomicSpellSave';

export type SpellChoice={request:ActionRequest;name:string;rank:number;kind:string};
/** Owned, currently usable offensive save spells. Target plans and resource
 * admission belong to the production resolver, not this policy. */
export function chooseOffensiveSpell(s:CombatantSnapshot,a:Combatant,g:StrikeGeometry,id:string):SpellChoice|undefined{
 if(a.actionsRemaining<1)return;
 const enemies=s.state.filter(t=>t.side==='enemy'&&!t.defeated&&t.currentHp>0);
 if(!enemies.length)return;
 const options=buildCastOptions(a).filter(o=>o.usable&&o.spell.saveType&&!o.spell.isSpellAttack&&!o.spell.manualOnly&&(o.spell.damageFormula||o.spell.damageComponents?.length)&&!['item','scroll'].includes(o.kind));
 // Prefer higher rank damage spells, then repeatable cantrips. Do not mint
 // new preparation, spend an unavailable slot or bypass an owned choice.
 const choices:SpellChoice[]=[];
 for(const o of options){
  const ranks=o.ranks.filter(r=>r.free>0).map(r=>r.rank).sort((x,y)=>y-x);
  if(!ranks.length)ranks.push(o.defaultRank??o.spell.rank);
  for(const rank of ranks){
   for(const cost of availableCastCosts(o.spell,a.level).filter(c=>c<=a.actionsRemaining).sort((x,y)=>y-x)){
    const selection={actorId:a.id,optionKey:o.key,rank,actionCost:cost};
    const plan=planCastExecution(a,selection);
    if(!plan.ok)continue;
    const spell=plan.spell;
    const requests:ActionRequest[]=[];
    if(spell.targetType==='singleEnemy'||spell.targetType==='multiEnemy'){
     for(const t of enemies)requests.push(directSaveSpellRequest(id,selection,t.id));
     if(spell.targetType==='multiEnemy')for(let i=0;i<enemies.length;i++)for(let j=i+1;j<enemies.length;j++)requests.push(directSaveSpellRequest(id,selection,[enemies[i].id,enemies[j].id]));
    }else if(['aoeBurst','aoeCone','aoeLine','emanation'].includes(spell.targetType)){
     for(const aim of spell.targetType==='emanation'?[undefined]:enemies.map(t=>({x:t.x,y:t.y}))){
      const req=areaSaveSpellRequest(id,selection,aim,s.state,spell,g);
      if(req&&req.targetIds.length&&req.targetIds.every(t=>enemies.some(e=>e.id===t)))requests.push(req);
     }
    }
    const req=requests.sort((x,y)=>y.targetIds.length-x.targetIds.length).find(r=>previewDirectSaveSpell(s,r,g).allowed);
    if(req)choices.push({request:req,name:spell.name,rank,kind:o.kind});
   }
  }
 }
 return choices.sort((x,y)=>y.request.targetIds.length-x.request.targetIds.length||y.rank-x.rank||Number(x.kind==='cantrip')-Number(y.kind==='cantrip'))[0];
}
export function executeOffensiveSpell(s:CombatantSnapshot,choice:SpellChoice,g:StrikeGeometry,rng:RandomSource){
 let result=executeDirectSaveSpell(s,choice.request,s.revision,g,rng);
 for(let n=0;result.snapshot.pending&&n<12;n++){
  const p=result.snapshot.pending;
  const decision:ReactionDecision={id:choice.request.id+':decline:'+n,transactionId:p.request.id,windowId:p.windowId,choiceId:null};
  result=resumeDirectSaveSpell(result.snapshot,choice.request,decision,g,rng);
 }
 return result;
}
