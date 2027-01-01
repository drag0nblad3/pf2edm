import type {CharacterSheet,SkillKey} from '../../types/pf2e';
import {dmInterpretedEntry,listDmInterpreted,type DmInterpretedEntry} from '../compendium/contentDni';
import {lookupCompendiumFeat,normalizeRulesName} from '../pf2eRulesCompendium';
import {canParticipate,sessionSkillModifiers} from '../campaigns/challengeChecks';
import {explorationSkillModifier} from '../rules/exploration/untrainedImprovisation';
import {levelBasedDC} from '../rules/resolution/levelBasedDC';
import {ATTITUDES,type World,type StoryNpc} from './tavernStory';
import type {Degree,PendingCheck,TavernState} from './referee';

type SocialMode='lie'|'impression'|'coerce'|'steal'|'plant-request'|'plant-impression';
export interface SocialTarget {npc?:string;name:string;dc:number}
export interface SocialCheck {
  source:string;mode:SocialMode;targets:SocialTarget[];scope:string;favor?:string;item?:string;action?:'steal'|'palm';
}
export interface SocialOutcome extends SocialTarget {degree:Degree}
export interface CoercionAftermath {npc:string;heroId:string;scene:string;critical:boolean}
export interface CoercionImmunity {npc:string;heroId:string;untilDay:number}
const word=(v:unknown,max=120)=>typeof v==='string'?v.trim().slice(0,max):'';
const key=(pc:CharacterSheet,source:string,world:World,subject='')=>JSON.stringify([pc.id,source,world.sceneId??'tavern',subject]);
export function ownsInterpretedFeat(pc:CharacterSheet,entry:DmInterpretedEntry):boolean {
  const row=lookupCompendiumFeat(entry.name);
  if(row?.sourceId!==entry.id||row.l>pc.level)return false;
  // Existing Empiricism sheets were built while this fixed grant was omitted.
  // The exact methodology source (not a free-form subclass label alone) proves entitlement.
  if(entry.mechanic==='notice'&&pc.className==='Investigator'&&pc.subclass==='Empiricism'&&pc.feats.some(f=>f.publishedFeatSourceId==='class-features:g3mNzNphtVxyR9Xr'&&f.name==='Empiricism Methodology'&&f.level===1))return true;
  return pc.feats.some(f=>f.publishedFeatSourceId===entry.id&&normalizeRulesName(f.name)===normalizeRulesName(entry.name)&&f.level>=row.l&&f.level<=pc.level);
}
const present=(world:World,state:TavernState,id:string)=>world.npcs.find(n=>n.id===id&&(!n.hiddenUntil||state.clues.includes(n.hiddenUntil)));
export const npcDefenseDc=(npc:Pick<StoryNpc,'willDc'|'perceptionDc'>|undefined,kind:'will'|'perception',level:number)=>{
  const value=kind==='will'?npc?.willDc:npc?.perceptionDc;
  return Number.isSafeInteger(value)&&value!>0?value!:levelBasedDC(level);
};
const used=(state:TavernState,k:string)=>(state.interpretedUses??[]).includes(k);
export const noticePrompt=(state:TavernState,world:World,after:'player'|'result'='player'):string=>{
  if(after==='result'){
    if(!state.observationReply?.length)return '';
    return `PRIVATE SCENE OBSERVATION for ${state.observationReply.join(', ')}: Give at most one concise, natural, in-world observation of an unobvious area or object already established in the current scene or earlier play, and only if investigating it could meaningfully inform the current situation. Never invent or embellish an anomaly, clue, object, cause, or secret to satisfy this prompt. Do not use locked clue topics or plans as evidence. Do not name or explain the feat, its trigger or mechanics, report that nothing is odd, or give a generic atmospheric detail. Do not identify the explanation, reveal a secret or make any engine request. If no qualifying detail exists, return only @@[] (no prose); otherwise narrate just the observation.`;
  }
  const entry=listDmInterpreted().find(e=>e.mechanic==='notice');
  const heroes=entry?state.party.filter(pc=>canParticipate(pc)&&ownsInterpretedFeat(pc,entry)&&!used(state,key(pc,entry.id,world))):[];
  return heroes.length?`FIRST VISIT OBSERVATION (private): ${heroes.map(p=>p.name).join(', ')} qualifies for a passive observation. Request interpret with the owner and source ${entry!.id} (one request alone). Do not describe or explain the feat in player-facing prose; wait for the private result.`:'';
};
/** Initial entry and travel settle the passive trigger without asking the player
 * to spend a turn. Only a narration receipt is queued, never a clue. */
export function queueSceneNotices<T extends TavernState>(state:T,world:World):T {
  if(state.pendingCheck||state.pendingFight||state.lastRoll||state.finished)return state;
  const entry=listDmInterpreted().find(e=>e.mechanic==='notice');
  if(!entry)return state;
  const heroes=state.party.filter(pc=>canParticipate(pc)&&ownsInterpretedFeat(pc,entry)&&!used(state,key(pc,entry.id,world)));
  if(!heroes.length)return state;
  return {...state,interpretationReply:true,observationReply:heroes.map(p=>p.name),interpretedUses:[...(state.interpretedUses??[]),...heroes.map(pc=>key(pc,entry.id,world))]};
}
type Plan={ok:false;reason:string}|{ok:true;check:PendingCheck}|{ok:true;receipt:string;use?:string}|{ok:true;observation:string;use:string};
/** Create a referee-owned check. The DM cannot supply a DC, modifier, result or attitude. */
export function planSocialInterpretation(state:TavernState,r:Record<string,unknown>,world:World,level:number):Plan|undefined {
  const entry=dmInterpretedEntry(word(r.source));
  if(!entry?.mechanic)return;
  const no=(reason:string):Plan=>({ok:false,reason});
  const heroes=state.party.filter(p=>p.name.toLowerCase()===word(r.hero,60).toLowerCase());
  const hero=heroes.length===1?heroes[0]:undefined;
  if(!hero||!canParticipate(hero)||!ownsInterpretedFeat(hero,entry)||r.rank!==undefined)return no('An able hero must own the exact interpreted feat.');
  if(r.clue!==undefined||r.dc!==undefined||r.bonus!==undefined||r.degree!==undefined||r.gold!==undefined||r.reward!==undefined)return no('The referee decides checks and clues; do not attach a clue or numerical result.');
  const scope=key(hero,entry.id,world);
  if(entry.mechanic==='notice'){
    if(used(state,scope))return no('This hero has already noticed what is odd in this scene.');
    return {ok:true,use:scope,observation:hero.name};
  }
  let mode:SocialMode=entry.mechanic==='plant'?'plant-impression':entry.mechanic,skill:SkillKey='diplomacy',targets:SocialTarget[]=[],favor:string|undefined,item:string|undefined,action:SocialCheck['action'];
  const rawTargets=Array.isArray(r.targets)?r.targets:typeof r.npc==='string'?[r.npc]:[];
  if(rawTargets.some(x=>typeof x!=='string')||new Set(rawTargets).size!==rawTargets.length)return no('Targets must be distinct present NPC IDs.');
  if(mode==='lie'||mode==='steal')skill=mode==='lie'?'deception':'thievery';
  if(mode==='coerce')skill='intimidation';
  const rank=hero.skills?.[skill]?.profRank??0;
  if(rank<2&&entry.mechanic!=='plant')return no('This interpreted action needs training in '+skill+'.');
  if(entry.mechanic==='plant'){
    const kind=word(r.action);
    if(!['talk','request','impression'].includes(kind))return no('Green Empathy needs talk, request, or impression.');
    const npc=typeof r.npc==='string'?present(world,state,r.npc):undefined;
    if(r.npc!==undefined&&(!npc||!npc.tags?.some(t=>['plant','fungus'].includes(t.toLowerCase()))))return no('Only an established plant or fungus is eligible.');
    const name=npc?.name||word(r.plant,80);
    if(!name)return no('Name an established plant or fungus.');
    if(kind==='talk')return {ok:true,receipt:hero.name+' communicates with '+name+'; only simple responses within its abilities.'};
    mode=kind==='request'?'plant-request':'plant-impression';
    targets=[{npc:npc?.id,name,dc:npcDefenseDc(npc,'will',level)}];
  }else{
    const max=mode==='impression'?[0,10,20,50,100][rank/2]:mode==='coerce'?[0,5,10,25,50][rank/2]:mode==='lie'?100:1;
    if(!rawTargets.length||rawTargets.length>max)return no('Choose at most '+max+' distinct present NPC'+(max===1?'':'s')+'.');
    const npcs=rawTargets.map(n=>present(world,state,String(n)));
    if(npcs.some(n=>!n))return no('All targets must be present and visible.');
    targets=npcs.map(n=>({npc:n!.id,name:n!.name,dc:npcDefenseDc(n,mode==='lie'||mode==='steal'?'perception':'will',level)}));
    if(mode==='lie'){
      if(!['important-information','inflate-status','ingratiate'].includes(word(r.purpose)))return no('Charming Liar requires meaningful information, status or ingratiation.');
      favor=word(r.favor)||(targets.length===1?targets[0].npc:undefined);
      if(!targets.some(t=>t.npc===favor)||used(state,scope))return no('Choose one listener explicitly; Charming Liar can improve only one attitude per scene.');
    }
    if(mode==='steal'){
      item=word(r.item,80);action=r.action==='palm'?'palm':r.action==='steal'?'steal':undefined;
      if(!item||!action)return no('Pickpocket needs an established pocket-sized object and Steal or Palm an Object.');
    }
  }
  if(mode==='coerce'&&targets.some(t=>state.coercionImmunity?.some(i=>i.npc===t.npc&&i.heroId===hero.id&&i.untilDay>(state.socialDay??0))))return no('A target is temporarily immune to this hero’s Coercion.');
  if(mode!=='lie'&&targets.some(t=>used(state,key(hero,entry.id,world,t.npc??t.name))))return no('This approach has already been resolved with a target in this scene.');
  const social:SocialCheck={source:entry.id,mode,targets,scope,favor,item,action};
  return {ok:true,check:{skill,dc:targets[0].dc,ease:'standard',reason:entry.name+' — '+targets.map(t=>t.name).join(', '),heroId:hero.id,...(entry.mechanic!=='plant'?{trained:true as const}:{}),social}};
}
export function socialModifier(pc:CharacterSheet,check:PendingCheck):number {
  const social=check.social!,skill=check.skill as SkillKey;
  const action=social.mode==='lie'?'lie':social.mode==='coerce'?'coerce':social.mode==='steal'?social.action==='palm'?'palm-an-object':'steal':social.mode==='plant-request'?'request':'make-an-impression';
  return explorationSkillModifier(pc,skill,action,{extra:[...sessionSkillModifiers(pc,skill,action),...(social.mode==='plant-request'?[{source:social.source,type:'circumstance' as const,value:2}]:[])]});
}
export function settleSocialInterpretation(state:TavernState,world:World,check:SocialCheck,pc:CharacterSheet,outcomes:SocialOutcome[]):TavernState {
  const entry=dmInterpretedEntry(check.source);
  if(!entry||!ownsInterpretedFeat(pc,entry))return state;
  let next:TavernState={...state,goodwill:null,interpretationReply:true},uses=[...(state.interpretedUses??[])];
  const addUse=(k:string)=>{if(!uses.includes(k))uses.push(k);};
  for(const outcome of outcomes){
    const {npc,name,degree}=outcome,won=degree==='success'||degree==='criticalSuccess';
    const actual=npc?present(world,state,npc):undefined;
    if(npc&&!actual)continue;
    const scope=key(pc,check.source,world,npc??name);
    if(check.mode!=='lie')addUse(scope);
    let shift=0,text='';
    const current=actual?ATTITUDES.indexOf(next.attitudes[npc!]??actual.start):2;
    if(check.mode==='impression'||check.mode==='plant-impression'){
      shift=degree==='criticalSuccess'?2:degree==='success'?1:degree==='criticalFailure'?-1:0;
      text=won?'is more receptive.':degree==='criticalFailure'?'takes offense.':'is not impressed.';
    }else if(check.mode==='lie'){
      if(npc===check.favor&&degree==='criticalSuccess'&&!uses.includes(check.scope)){shift=1;addUse(check.scope);}
      text=won?'believes the meaningful lie.':'does not believe the lie.';
    }else if(check.mode==='coerce'){
      if(won&&npc){
        const pending={npc,heroId:pc.id,scene:world.sceneId??'tavern',critical:degree==='criticalSuccess'};
        next={...next,coercionAftermath:[...(next.coercionAftermath??[]).filter(a=>a.npc!==npc),pending]};
        text='temporarily complies with a non-harmful demand, up to one day; afterward becomes at least unfriendly.'+(pending.critical?' Too frightened to retaliate in the short term.':' May retaliate afterward.');
      }else if(degree==='criticalFailure'&&npc){
        shift=-current;
        next={...next,coercionImmunity:[...(next.coercionImmunity??[]).filter(i=>i.npc!==npc||i.heroId!==pc.id),{npc,heroId:pc.id,untilDay:(next.socialDay??0)+7}]};
        text='refuses, becomes hostile and is immune to this hero’s Coercion for at least a week.';
      }else{
        shift=Math.min(0,1-current);
        text='refuses and becomes at least unfriendly.';
      }
    }else if(check.mode==='steal'){
      text=won?`does not notice the attempt to ${check.action==='palm'?'conceal':'take'} ${check.item}; narrative only, no inventory reward.`:'notices the attempt; no item is obtained or concealed.';
    }else text=won?'may fulfill the simple request if able and willing.':'does not fulfill the request.';
    const attitudes=actual&&shift?{...next.attitudes,[npc!]:ATTITUDES[Math.max(0,Math.min(4,ATTITUDES.indexOf(next.attitudes[npc!]??actual.start)+shift))]}:next.attitudes;
    next={...next,attitudes,log:[...next.log,{kind:'engine',tone:won?'good':'bad',text:name+' '+text+(actual&&shift?' Attitude: '+attitudes[npc!]+'.':'')}]};
  }
  return {...next,interpretedUses:uses};
}
/** End temporary compliance when the interaction ends (travel or overnight rest).
 * The live campaign has no free-form clock, so one sleep advances one social day. */
export function finishCoercion<T extends TavernState>(state:T,scene:string,rest=false):T{
  let next=state;
  const ended=(state.coercionAftermath??[]).filter(a=>a.scene===scene||rest);
  for(const a of ended){
    const current=ATTITUDES.indexOf(next.attitudes[a.npc]??'indifferent');
    next={...next,attitudes:{...next.attitudes,[a.npc]:ATTITUDES[Math.min(1,current)]},log:[...next.log,{kind:'engine',tone:'plain',text:'Coercion ends: '+a.npc+' is '+ATTITUDES[Math.min(1,current)]+'.'}]};
  }
  const socialDay=(state.socialDay??0)+Number(rest);
  return ended.length||rest?{...next,coercionAftermath:(state.coercionAftermath??[]).filter(a=>!ended.includes(a)),socialDay,coercionImmunity:(state.coercionImmunity??[]).filter(i=>i.untilDay>socialDay)}:state;
}
