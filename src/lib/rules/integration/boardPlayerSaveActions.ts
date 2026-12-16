import {DRAGON_EIDOLON} from './eidolonBreathChoice';
import {planEidolonDragonBreath} from './eidolonDragonBreath';
import type {Combatant,CombatEncounterData,GridTile,MapLightSource,DarknessZone,CombatLogEntry} from '../../../types/pf2e';
import {getTargetVisibilityState,resolveRolledEffectSave} from '../../combatEngine';
import {rollD20,rollFormula,degreeLabel} from '../../pf2eRules';
import {basicDamage} from '../../spellEffects';
import {planDragonbloodBreath,spendDragonbloodBreath} from './dragonbloodBreath';
import {planPsiBurst,type PsiBurstMode} from './psychicFeats';
import type {PlayerSaveChoice} from './playerSaveAbilities';
import type {createBoardEffectActions} from './boardEffectActions';

interface Ports {
 activeCombatant:Combatant|null|undefined;
 turnOwner:Combatant|undefined;
 combatants:Combatant[];
 round:number;
 nowSeconds?:number;
 encounter:CombatEncounterData;
 tileMap:Map<string,GridTile>;
 lightSources:MapLightSource[];
 darknessZones:DarknessZone[];
 blocked:()=>boolean;
 tryNativeAbility:(choice:PlayerSaveChoice)=>boolean;
 setCombatants:(update:(prev:Combatant[])=>Combatant[])=>void;
 setReachSpellActive:(active:boolean)=>void;
 applyDamageToCombatant:ReturnType<typeof createBoardEffectActions>['applyDamageToCombatant'];
 pushLog:(entry:Omit<CombatLogEntry,'id'|'round'>)=>void;
}
/** Native-first routing; legacy only if preflight cannot represent the live
 * reaction/geometry/state. This compatibility bridge is a removal target. */
export function createBoardPlayerSaveActions({activeCombatant,turnOwner,combatants,round,nowSeconds,encounter,tileMap,lightSources,darknessZones,blocked,tryNativeAbility,setCombatants,setReachSpellActive,applyDamageToCombatant,pushLog}:Ports){
  const resolveDragonbloodBreath=(aim:{x:number;y:number})=>{
    if(!activeCombatant||!turnOwner||blocked())return;
    if(activeCombatant.eidolonFeatureSourceId===DRAGON_EIDOLON){
      if(!planEidolonDragonBreath(combatants,activeCombatant.id,turnOwner.id,round,aim,encounter,tileMap))return;
      if(!tryNativeAbility({kind:'breath',aim}))pushLog({actorName:activeCombatant.name,side:'pc',action:'Dragon Breath',detail:'Unsupported target or reaction context; no actions spent.'});
      else setReachSpellActive(false);
      return;
    }
    const run=(state:Combatant[])=>planDragonbloodBreath(state,activeCombatant.id,turnOwner.id,round,aim,encounter,tileMap);
    const plan=run(combatants);if(!plan)return;
    if(tryNativeAbility({kind:'breath',aim}))return;
    const recharge=rollFormula('1d4').total;
    setCombatants(prev=>{const current=run(prev);return current?spendDragonbloodBreath(prev,current,round,recharge):prev;});
    setReachSpellActive(false);
    const damage=rollFormula(plan.spec.dice+'d4').total;
    const notes:string[]=[];
    for(const item of plan.targets){
      const foe=combatants.find(c=>c.id===item.id);if(!foe)continue;
      const save=resolveRolledEffectSave(foe,plan.spec.save,rollD20(),plan.spec.dc,plan.spec.traits,[{source:'area:cover',type:'circumstance',value:item.cover}],activeCombatant.traits,{effectClock:{nowSeconds}});
      const amount=basicDamage(damage,save.degree);
      if(amount>0)applyDamageToCombatant(foe.id,amount,plan.spec.damageType,save.degree==='criticalFailure','Breath of the Dragon',{magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
      notes.push(foe.name+' '+degreeLabel(save.degree)+' ('+amount+')');
    }
    pushLog({actorName:activeCombatant.name,side:'pc',action:'Breath of the Dragon',detail:plan.spec.range+' ft '+plan.spec.shape+', '+plan.spec.dc+' '+plan.spec.save+' DC; '+(notes.join('; ')||'no creatures affected')+'; recharge '+recharge+' rounds.'});
  };
  const resolvePsiBurst=(mode:PsiBurstMode,selectedTarget:Combatant)=>{
    if(!activeCombatant||!turnOwner||!selectedTarget||blocked())return;
    const run=(state:Combatant[])=>planPsiBurst(state,activeCombatant.id,selectedTarget.id,turnOwner.id,round,mode,encounter,tileMap);
    const plan=run(combatants);if(!plan)return;
    if(tryNativeAbility({kind:'psi',mode,targetId:selectedTarget.id}))return;
    setCombatants(prev=>run(prev)?.state??prev);setReachSpellActive(false);
    const visibility=getTargetVisibilityState(activeCombatant,selectedTarget,encounter,tileMap,lightSources,darknessZones,false,false,nowSeconds);
    if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:'Targeting flat check failed.'});return;}
    if(mode==='mental'&&selectedTarget.immunities?.some(i=>i.toLowerCase()==='mental')){pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:selectedTarget.name+' is immune to mental effects.'});return;}
    const save=resolveRolledEffectSave(selectedTarget,plan.save,rollD20(),plan.dc,plan.traits,[],activeCombatant.traits,{effectClock:{nowSeconds}});
    const amount=basicDamage(rollFormula(plan.dice+'d4').total,save.degree);
    if(amount>0)applyDamageToCombatant(selectedTarget.id,amount,plan.damageType,save.degree==='criticalFailure','Psi Burst',{magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
    pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:selectedTarget.name+' '+degreeLabel(save.degree)+' vs '+plan.save+' DC '+plan.dc+'; '+amount+' '+mode+' damage.',degree:save.degree});
  };

 return {resolveDragonbloodBreath,resolvePsiBurst};
}
