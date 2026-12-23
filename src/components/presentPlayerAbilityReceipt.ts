import type {Combatant,CombatLogEntry,DegreeOfSuccess,FloatingText} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import {degreeLabel} from '../lib/pf2eRules';
type Receipt=RuleSnapshot<Combatant[]>['receipts'][number];
export function presentPlayerAbilityReceipt(receipt:Receipt,actor:Combatant,state:Combatant[],pushLog:(entry:Omit<CombatLogEntry,'id'|'round'>)=>void,spawnFloat:(x:number,y:number,text:string,tone:FloatingText['tone'])=>void):boolean{
 if(!receipt.changes.some(c=>c.type==='ability.debit'))return false;
 {
        const source=receipt.changes.find(c=>c.type==='ability.debit')!.source;
        const saves=receipt.events.filter(e=>e.type==='check.degree'&&e.actionId===receipt.request.actionId);
        for(const save of saves){
          const target=state.find(c=>c.id===save.targetIds[0]);
          const damage=receipt.events.find(e=>e.type==='damage.after'&&e.actionId===receipt.request.actionId&&e.targetIds[0]===save.targetIds[0]);
          if(!target)continue;
          const amount=Number(damage?.data.amount??0);
          spawnFloat(target.x,target.y,'-'+amount,amount?'hit':'miss');
          pushLog({actorName:actor.name,side:actor.side,actorId:actor.id,targetIds:[target.id],saves:{[target.id]:save.data.degree as DegreeOfSuccess},action:source.name,detail:target.name+' '+degreeLabel(save.data.degree as DegreeOfSuccess)+' · '+(damage?amount+' '+String(damage.data.damageType??'')+' damage.':'no damage.')});
        }
        for(const skipped of receipt.events.filter(e=>e.type==='check.after'&&e.data.reason)){
          const target=state.find(c=>c.id===skipped.targetIds[0]);
          if(target)pushLog({actorName:actor.name,side:actor.side,action:source.name,detail:target.name+': '+String(skipped.data.reason)});
        }
        if(!saves.length&&!receipt.events.some(e=>e.data.reason))pushLog({actorName:actor.name,side:actor.side,action:source.name,detail:receipt.status==='disrupted'?'Action disrupted.':'No creatures affected.'});
        return true;
      }

}
