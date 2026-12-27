import {SELF_CONDITION_CHANGE} from '../lib/rules/integration/selfConditionSpell';
import {SPELLSHAPE_RIDER} from '../lib/rules/integration/spellshapeRiders';
import {NATIVE_MANEUVER_CHANGE} from '../lib/rules/integration/nativePrimitiveManeuver';
import {SEND_ITEM_CHANGE,FLANKING_ILLUSION_CHANGE,MAGIC_SENSE_CHANGE,COMMUNICATE_CHANGE} from '../lib/rules/integration/nativePsychicLeaves';
import type {Combatant,CombatLogEntry,DegreeOfSuccess,FloatingText} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import {degreeLabel} from '../lib/pf2eRules';
import {playSfx} from '../lib/sfx';
import {cellsForCombatant,defenseOverlayItemsFromEventData,effectiveVfxDiceCount,type DefenseOverlayItem} from '../lib/rules/combat/attackVfx';
import {wearingSpellWords} from './wearingSpellWords';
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
/** Combat rounds in the units players track them by. */
const roundsText=(rounds:number)=>rounds>=10&&rounds%10===0?rounds/10+(rounds===10?' minute':' minutes'):rounds+(rounds===1?' round':' rounds');
const MAGIC={spell:'an ongoing spell',item:'a magic item',hazard:'its own magic'} as Record<string,string>;
/** What a diversion, an illusion, a pulse of magic sense or a message did, in words. */
function psychicWords(receipt:RuleSnapshot<Combatant[]>['receipts'][number],actors:readonly Combatant[],target?:Combatant):string[]{
 const skill=receipt.events.find(e=>e.type==='check.after'&&e.data.kind==='skill'),placed=receipt.changes.some(c=>c.type===FLANKING_ILLUSION_CHANGE);
 const sense=receipt.changes.find(c=>c.type===MAGIC_SENSE_CHANGE),found=(sense?.data.found??[]) as {id:string;magic:string[]}[],bonus=Number(sense?.data.saveBonus??0);
 const missed=skill&&(skill.data.degree==='failure'||skill.data.degree==='criticalFailure');
 // What a maneuver left behind, on its target or in the caster's magical hand.
 const left=receipt.changes.filter(c=>c.type===NATIVE_MANEUVER_CHANGE).flatMap(c=>actors.flatMap(a=>a.conditions.filter(k=>k.applicationId===c.id.slice(0,-':maneuver'.length)).map(k=>a.id===c.entityId?k.name:k.note??k.name)));
 return [...left,...(placed?['an illusion ready to flank for one melee attack']:[]),
  ...(skill?['Create a Diversion '+Number(skill.data.total)+' vs DC '+Number(skill.data.dc)+': '+(missed?(target?.name??'the target')+' disbelieves the figment':'the caster is Hidden from '+(target?.name??'the target'))]:[]),
  ...(sense?[found.length?'magic found: '+found.map(f=>(actors.find(a=>a.id===f.id)?.name??'a creature')+' ('+f.magic.map(m=>MAGIC[m]).join(' and ')+')').join(', ')+(bonus?'; +'+bonus+' to saves against their magic for '+Number(sense.data.rounds)+' rounds':''):'no magic found on enemies within 30 feet']:[]),
  ...(receipt.changes.some(c=>c.type===COMMUNICATE_CHANGE)?['the message arrives']:[]),
  ...receipt.changes.filter(c=>c.type===SEND_ITEM_CHANGE).map(c=>{const name=actors.flatMap(a=>a.carriedItems??[]).find(i=>i.id===c.data.itemId)?.name??'the object';return name+' arrives';})];
}
/** The conditions a cast left on someone. One held by Sustain or by the spell's area carries that spell's id, not its own effect's. */
const conditionsFrom=(target:Combatant,grants:RuleSnapshot<Combatant[]>['receipts'][number]['changes'],requestId?:string)=>[...new Set(target.conditions.filter(({applicationId:id})=>id!==undefined&&
 (id===requestId||grants.some(k=>k.entityId===target.id&&(k.id===id+':condition'||id.startsWith(JSON.stringify([k.data.transactionId]).slice(0,-1)+','))))).map(c=>c.name))];
/** Presentation consumes committed receipts only. It never settles or pays for a cast. */
export function presentSpellReceipt(receipt:RuleSnapshot<Combatant[]>['receipts'][number],actor:Combatant,actors:Combatant[],ports:SpellReceiptPorts):boolean{
 const shown=presentCast(receipt,actor,actors,ports),shaped=receipt.events.find(e=>e.type==='check.after'&&e.data.kind==='spellshape-save');
 const target=shaped&&actors.find(a=>a.id===shaped.targetIds[0]),rider=shaped&&receipt.changes.find(c=>c.type===SPELLSHAPE_RIDER);
 if(target)ports.pushLog({actorName:actor.name,side:actor.side,action:String(shaped.data.name),detail:target.name+' Fortitude save: '+degreeLabel(shaped.data.degree as DegreeOfSuccess)+(rider?' · pulled up to '+Number(rider.data.feet)+' ft toward '+actor.name:'')+'.',degree:shaped.data.degree as DegreeOfSuccess,check:'save'});
 return shown;
}
function presentCast(receipt:RuleSnapshot<Combatant[]>['receipts'][number],actor:Combatant,actors:Combatant[],ports:SpellReceiptPorts):boolean{
 const {pushLog,spawnFloat,spawnVfx,spawnSaveOverlay,spawnDefenseOverlay,spawnImmunityOverlay,focusActionAndReturn,showResultBanner}=ports;
      if(receipt.request.actionId.startsWith('spell:compiled-effect:')){
        const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
        const primitive=receipt.changes.some(c=>c.type.startsWith('primitive.native-'))||receipt.events.some(e=>e.type==='check.degree');
        if(primitive&&receipt.request.targetIds.length>1){
          const summaries:string[]=[];
          for(const id of receipt.request.targetIds){
            const target=actors.find(c=>c.id===id);if(!target)continue;
            const save=receipt.events.find(e=>e.type==='check.degree'&&e.targetIds.includes(id));
            const degree=save?.data.degree as DegreeOfSuccess|undefined;
            const grants=receipt.changes.filter(c=>c.type==='primitive.native-condition'&&c.entityId===id&&c.data.applied===true);
            const damage=receipt.events.find(e=>e.type==='damage.after'&&e.targetIds.includes(id));
            const heal=receipt.changes.find(c=>c.type==='primitive.native-healing'&&c.entityId===id);
            const moved=Number(receipt.changes.find(c=>c.type==='primitive.native-forced-movement'&&c.entityId===id)?.data.distanceFt??0);
            if(damage)spawnFloat(target.x,target.y,'-'+Number(damage.data.amount),'hit');
            if(heal)spawnFloat(target.x,target.y,'+'+Number(heal.data.restored)+' HP','heal');
            const names=conditionsFrom(target,grants);
            const immune=receipt.events.some(e=>e.data.immune===true&&e.targetIds.includes(id));
            if(immune)spawnImmunityOverlay(target);
            if(degree)spawnSaveOverlay(target,degree);
            for(const condition of names)spawnFloat(target.x,target.y,condition,'condition');
            summaries.push(target.name+': '+(immune?'immune':heal?'restored '+Number(heal.data.restored)+' HP':degree?degreeLabel(degree)+(damage?' · '+Number(damage.data.amount)+' damage':''):damage?Number(damage.data.amount)+' '+String(damage.data.damageType)+' damage':names.length?'':'no effect')+(names.length?(immune||heal||degree||damage?' · ':'')+names.join(', '):'')+(moved?' · moved '+moved+' ft':''));
          }
          const detail=summaries.join('; ');
          pushLog({actorName:actor.name,side:actor.side,action:name,detail});
          showResultBanner({actorName:actor.name,actionName:name,headline:name+' resolved',detail,tone:'info'});
          focusActionAndReturn([actor,...actors.filter(c=>receipt.request.targetIds.includes(c.id))],900);
          return true;
        }
        if(primitive){
          const target=actors.find(c=>c.id===receipt.request.targetIds[0]);
          // The last roll that stood: a Hero Point or an ally's Guidance may have changed the first.
          const attack=receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.targetIds.includes(receipt.request.targetIds[0])).at(-1);
          const damage=receipt.events.find(e=>e.type==='damage.after');
          const save=receipt.events.find(e=>e.type==='check.degree'&&e.targetIds.includes(receipt.request.targetIds[0]));
          const degree=(attack?.data.degree??save?.data.degree) as DegreeOfSuccess|undefined;
          const conditions=receipt.changes.filter(c=>c.type==='primitive.native-condition'&&c.data.applied===true);
          const granted=target?conditionsFrom(target,conditions,receipt.request.id):[];
          const healing=receipt.changes.find(c=>c.type==='primitive.native-healing');
          const restored=Number(healing?.data.restored??0);
          const temporary=receipt.changes.find(c=>c.type==='primitive.native-temporary-hp');
          const temporaryOwner=temporary&&actors.find(c=>c.id===temporary.entityId);
          const temporaryGranted=temporary&&temporaryOwner&&temporaryOwner.temporaryHpSource===temporary.id.slice(0,-':temporary-hp'.length)?Number(temporary.data.amount):0;
          const modifier=receipt.changes.some(c=>c.type==='primitive.native-timed-modifier');
          const moved=Number(receipt.changes.find(c=>c.type==='primitive.native-forced-movement')?.data.distanceFt??0);
          const amount=Number(damage?.data.amount??0),kind=String(damage?.data.damageType??'force');
          const kinds=Array.isArray(damage?.data.damageTypes)?damage.data.damageTypes.join('/'):kind;
          const detail=(target?.name??(receipt.request.targetIds.length?'Target':'Area placed'))+(degree?': '+degreeLabel(degree):'')+(damage?' · '+amount+' '+kinds+' damage':'')+(healing?' · restored '+restored+' HP':'')+(temporaryGranted?' · '+temporaryGranted+' temporary HP to '+(temporaryOwner?.name??'caster'):'')+(modifier?' · modifier applied':'')+(granted.length?' · '+granted.join(', '):'')+(moved?' · moved '+moved+' ft':'')+psychicWords(receipt,actors,target).map(w=>' · '+w).join('')+(damage&&target?wearingSpellWords(target).replace(/^ (.*)\.$/,' · $1'):'');
          if(target){
            if(damage){const col=vfxColorForDamageType(kind);spawnFloat(target.x,target.y,'-'+amount,degree==='criticalSuccess'?'crit':'hit');spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType:kind,affectedCells:cellsForCombatant(target),isCrit:degree==='criticalSuccess',diceCount:effectiveVfxDiceCount(2,degree==='criticalSuccess')},760);}
            else if(healing)spawnFloat(target.x,target.y,'+'+restored+' HP','heal');
            else if(attack?degree==='failure'||degree==='criticalFailure':!save&&!receipt.changes.some(c=>c.type.startsWith('primitive.native-')))spawnFloat(target.x,target.y,'MISS','miss');
            if(save&&degree)spawnSaveOverlay(target,degree);
            for(const condition of granted)spawnFloat(target.x,target.y,condition,'condition');
            focusActionAndReturn([actor,target],900);
          }
          if(temporaryGranted&&temporaryOwner)spawnFloat(temporaryOwner.x,temporaryOwner.y,'+'+temporaryGranted+' temp HP','heal');
          playSfx(healing?'heal':damage||modifier||granted.length||moved?'hit':'miss');pushLog({actorName:actor.name,side:actor.side,action:name,detail,degree,check:attack?'attack':'save'});
          showResultBanner({actorName:actor.name,actionName:name,headline:degree?degreeLabel(degree):name+' resolved',detail,tone:healing?'heal':damage||modifier?'hit':'info'});
          return true;
        }
        const applied=receipt.changes.find(c=>c.type==='spell.compiled-effect');
        const target=actors.find(c=>c.id===receipt.request.targetIds[0]);
        // A spell with several targets names everyone who gains it.
        const reached=receipt.changes.filter(c=>c.type==='spell.compiled-effect').flatMap(c=>actors.find(a=>a.id===c.entityId)??[]);
        const names=reached.length>1?reached.slice(0,-1).map(c=>c.name).join(', ')+' and '+reached.at(-1)!.name+' gain ':(reached[0]??target)?.name+' gains ';
        const marked=receipt.status==='completed'&&receipt.changes.some(c=>c.type===SELF_CONDITION_CHANGE);
        const form=marked&&target?.battleForm?target.conditions.find(c=>c.applicationId===target.battleForm!.applicationId)?.note:undefined;
        const gained=applied?String(applied.data.effectName):marked?form??name:undefined;
        const immune=receipt.events.some(e=>e.data.immune===true);
        // Some effects (Haste, Shield) land as an ordinary condition of this cast.
        const landed=target?.conditions.filter(c=>c.applicationId?.includes(receipt.request.id)).map(c=>c.name)??[];
        const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':applied?names+String(applied.data.effectName)+(applied.data.rounds===0?'.':' ('+roundsText(Number(applied.data.rounds))+').'):marked?(target?.name??'Target')+(form?' takes the form: '+form+'.':' gains '+name+'.'):immune?'Target immune.':landed.length?target!.name+' gains '+[...new Set(landed)].join(', ')+'.':target&&target.id!==actor.id?'Targeting flat check failed.':'No lasting effect.';
        if(gained&&target){
          for(const who of applied?reached:[target])spawnFloat(who.x,who.y,gained,'condition');
          spawnVfx({kind:'debuff_pulse',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
          focusActionAndReturn([actor,target],900);
        }else if(immune&&target){
          spawnImmunityOverlay(target);
          spawnFloat(target.x,target.y,'IMMUNE','miss');
          focusActionAndReturn([actor,target],900);
        }
        if(!gained&&!immune&&!landed.length&&target&&target.id!==actor.id&&receipt.status==='completed')spawnFloat(target.x,target.y,'MISS','miss');
        playSfx(gained||landed.length?'hit':'miss');
        pushLog({actorName:actor.name,side:actor.side,action:name,detail});
        showResultBanner({actorName:actor.name,actionName:name,headline:form?name+' resolved':gained||landed.length?'Effect applied':receipt.status==='disrupted'?'Spell disrupted':immune?'Immune':'No effect',detail,tone:gained||landed.length?'hit':'info'});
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
        pushLog({actorName:actor.name,side:actor.side,...(target?{actorId:actor.id,targetIds:[target.id]}:{}),action:name,detail,degree,check:'save'});
        showResultBanner({actorName:actor.name,actionName:name,headline:receipt.status==='disrupted'?'Spell disrupted':degree?degreeLabel(degree):immune?'Immune':'Missed',detail,tone:receipt.status==='disrupted'||immune||!degree?'info':'hit'});
        }
        return true;
      }

 return false;
}
