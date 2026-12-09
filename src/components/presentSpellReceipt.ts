import type {Combatant,CombatLogEntry,DegreeOfSuccess,FloatingText} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import {degreeLabel} from '../lib/pf2eRules';
import {playSfx} from '../lib/sfx';
import {cellsForCombatant,defenseOverlayItemsFromEventData,effectiveVfxDiceCount,type DefenseOverlayItem} from '../lib/rules/combat/attackVfx';
import {vfxColorForDamageType,type CombatVfxEvent,type CombatResultBanner} from './CombatVfxLayer';

interface SpellReceiptPorts {
 pushLog:(entry:Omit<CombatLogEntry,'id'|'round'>)=>void;
 spawnFloat:(x:number,y:number,text:string,tone:FloatingText['tone'])=>void;
 spawnVfx:(fx:Omit<CombatVfxEvent,'id'>,durationMs?:number)=>void;
 spawnSaveOverlay:(target:Combatant,degree:DegreeOfSuccess)=>void;
 spawnDefenseOverlay:(target:Combatant,items:DefenseOverlayItem[])=>void;
 spawnImmunityOverlay:(target:Combatant)=>void;
 focusActionAndReturn:(points:{x:number;y:number}[],durationMs:number)=>void;
 showResultBanner:(banner:Omit<CombatResultBanner,'id'>,durationMs?:number)=>void;
}
/** Presentation consumes committed receipts only. It never settles or pays for a cast. */
export function presentSpellReceipt(receipt:RuleSnapshot<Combatant[]>['receipts'][number],actor:Combatant,actors:Combatant[],ports:SpellReceiptPorts):boolean{
 const {pushLog,spawnFloat,spawnVfx,spawnSaveOverlay,spawnDefenseOverlay,spawnImmunityOverlay,focusActionAndReturn,showResultBanner}=ports;
      if(receipt.request.actionId.startsWith('spell:compiled-effect:')){
        const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
        const applied=receipt.changes.find(c=>c.type==='spell.compiled-effect');
        const target=actors.find(c=>c.id===receipt.request.targetIds[0]);
        const immune=receipt.events.some(e=>e.data.immune===true);
        const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':applied?(target?.name??'Target')+' gains '+String(applied.data.effectName)+' ('+String(applied.data.rounds)+' rounds).':immune?'Target immune.':'Targeting flat check failed.';
        if(applied&&target){
          spawnFloat(target.x,target.y,String(applied.data.effectName),'condition');
          spawnVfx({kind:'debuff_pulse',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
          focusActionAndReturn([actor,target],900);
        }else if(immune&&target){
          spawnImmunityOverlay(target);
          spawnFloat(target.x,target.y,'IMMUNE','miss');
          focusActionAndReturn([actor,target],900);
        }
        playSfx(applied?'hit':'miss');
        pushLog({actorName:actor.name,side:actor.side,action:name,detail});
        showResultBanner({actorName:actor.name,actionName:name,headline:applied?'Effect applied':receipt.status==='disrupted'?'Spell disrupted':immune?'Immune':'No effect',detail,tone:applied?'hit':'info'});
        return true;
      }
      if(receipt.request.actionId.startsWith('spell:direct-payload:')){
        const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
        const notes:string[]=[];
        let healed=false,hit=false;
        for(const id of receipt.request.targetIds){
          const target=actors.find(c=>c.id===id);
          if(!target||receipt.status==='disrupted')continue;
          const events=receipt.events.filter(e=>e.actionId===receipt.request.actionId&&e.targetIds.includes(id));
          const heal=events.find(e=>e.type==='effect.outcome'&&typeof e.data.healing==='number');
          const damage=events.find(e=>e.type==='damage.after');
          const check=events.find(e=>e.type==='check.degree'||e.type==='check.after'&&e.data.kind==='attack');
          const degree=check?.data.degree as DegreeOfSuccess|undefined;
          const immune=events.some(e=>e.data.immune===true);
          const conditions=events.filter(e=>e.type==='condition.apply').map(e=>String(e.data.condition)+(e.data.value===undefined?'':' '+e.data.value));
          if(immune){spawnImmunityOverlay(target);spawnFloat(target.x,target.y,'IMMUNE','miss');notes.push(target.name+' immune');continue;}
          if(heal){
            const amount=Number(heal.data.healing);
            spawnFloat(target.x,target.y,'+'+amount+' HP','heal');
            notes.push(target.name+' restored '+amount+' HP');healed=true;
          }
          if(damage){
            const amount=Number(damage.data.amount),type=String(damage.data.damageType??'force'),col=vfxColorForDamageType(type);
            const defenses=defenseOverlayItemsFromEventData(damage.data),blocked=defenses.some(d=>d.kind==='immunity')&&amount===0;
            const crit=degree==='criticalSuccess'&&check?.data.kind==='attack'||degree==='criticalFailure'&&check?.type==='check.degree';
            spawnFloat(target.x,target.y,blocked?'IMMUNE':'-'+amount,blocked?'miss':crit?'crit':'hit');
            spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType:type,affectedCells:cellsForCombatant(target),isCrit:crit,diceCount:effectiveVfxDiceCount(2,crit)},760);
            if(defenses.length)spawnDefenseOverlay(target,defenses);
            notes.push(target.name+' takes '+amount+' '+type+' damage');hit=hit||amount>0;
          }
          if(check?.type==='check.degree'&&degree)spawnSaveOverlay(target,degree);
          if(!heal&&!damage&&!conditions.length){spawnFloat(target.x,target.y,'MISS','miss');notes.push(target.name+': '+(degree?degreeLabel(degree):'targeting check failed'));}
          for(const condition of conditions){spawnFloat(target.x,target.y,condition,'condition');notes.push(target.name+' gains '+condition);}
        }
        const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':notes.join(' · ')||'No eligible targets.';
        if(receipt.request.targetIds.length)focusActionAndReturn([actor,...actors.filter(a=>receipt.request.targetIds.includes(a.id))],900);
        playSfx(healed?'heal':hit?'hit':'miss');
        pushLog({actorName:actor.name,side:actor.side,action:name,detail});
        showResultBanner({actorName:actor.name,actionName:name,headline:receipt.status==='disrupted'?'Spell disrupted':name+' resolved',detail,tone:healed?'heal':hit?'hit':'info'});
        return true;
      }
      if(receipt.request.actionId.startsWith('spell:direct-save:')){
        const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
        if(!receipt.request.targetIds.length){
          const disrupted=receipt.status==='disrupted';
          const detail=disrupted?'Casting disrupted; actions and resources spent.':'No creatures in the area; actions and resources spent.';
          pushLog({actorName:actor.name,side:actor.side,action:name,detail});
          showResultBanner({actorName:actor.name,actionName:name,headline:disrupted?'Spell disrupted':'Empty area',detail,tone:'info'});
          return true;
        }
        const recipientIds=receipt.status==='disrupted'?receipt.request.targetIds.slice(0,1):receipt.request.targetIds;
        for(const recipientId of recipientIds){
        const target=actors.find(c=>c.id===recipientId);
        const events=receipt.events.filter(e=>e.actionId===receipt.request.actionId&&e.targetIds.includes(recipientId));
        const save=events.find(e=>e.type==='check.degree');
        const damage=events.find(e=>e.type==='damage.after');
        const degree=save?.data.degree as DegreeOfSuccess|undefined;
        const amount=Number(damage?.data.amount??0);
        const conditions=events.filter(e=>e.type==='condition.apply').map(e=>String(e.data.condition)+(e.data.value===undefined?'':' '+e.data.value));
        const immune=events.some(e=>e.data.immune===true);
        const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':immune?(target?.name??'Target')+' immune.':degree
          ?(target?.name??'Target')+': '+degreeLabel(degree)+(damage?' · '+amount+' damage':'')+(conditions.length?' · '+conditions.join(', '):'')
          :'Targeting flat check failed.';
        if(target&&receipt.status==='completed'){
          if(damage){
            const saveDmgType=typeof damage.data.damageType==='string'?damage.data.damageType:'force';
            const saveCol=vfxColorForDamageType(saveDmgType);
            const saveDefenses=defenseOverlayItemsFromEventData(damage.data);
            const damageImmune=saveDefenses.some(d=>d.kind==='immunity')&&amount===0;
            spawnFloat(target.x,target.y,damageImmune?'IMMUNE!':'-'+amount,damageImmune?'miss':degree==='criticalFailure'?'crit':'hit');
            const saveDice=typeof damage.data.diceCount==='number'?damage.data.diceCount:effectiveVfxDiceCount(2,degree==='criticalFailure');
            spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:saveCol.primary,secondaryColor:saveCol.secondary,damageType:saveDmgType,affectedCells:cellsForCombatant(target),isCrit:degree==='criticalFailure',diceCount:saveDice},degree==='criticalFailure'?860:760);
            if(saveDefenses.length>0)spawnDefenseOverlay(target,saveDefenses);
          }else if(!immune){
            spawnVfx({kind:'debuff_pulse',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
          }
          if(degree&&!immune)spawnSaveOverlay(target,degree);
          if(immune)spawnImmunityOverlay(target);
          for(const condition of conditions)spawnFloat(target.x,target.y,condition,'condition');
          if(immune||!degree)spawnFloat(target.x,target.y,immune?'IMMUNE':'MISS','miss');
          focusActionAndReturn([actor,target],900);
        }
        playSfx(receipt.status==='disrupted'||immune||!degree?'miss':degree==='criticalFailure'?'crit':'hit');
        pushLog({actorName:actor.name,side:actor.side,action:name,detail,degree});
        showResultBanner({actorName:actor.name,actionName:name,headline:receipt.status==='disrupted'?'Spell disrupted':degree?degreeLabel(degree):immune?'Immune':'Missed',detail,tone:receipt.status==='disrupted'||immune||!degree?'info':'hit'});
        }
        return true;
      }

 return false;
}
