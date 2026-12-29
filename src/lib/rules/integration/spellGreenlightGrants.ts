import type {Combatant} from '../../../types/pf2e';

type Step={primitive?:unknown;input?:{grant?:unknown;expires?:unknown;durationRounds?:unknown;immunityRounds?:unknown}};
/** Probe settlement for one-use grants whose consumption lives in the shared
 * check paths: the recipient must hold the grant and its temporary immunity.
 * Armed check bonuses go to the ally until the caster's next turn starts; a
 * next-attack fortune goes to the caster until the end of its own turn. */
export function grantedUseIssue(steps:readonly unknown[]|undefined,state:readonly Combatant[],casterId:string,allyId:string){
 const step=(steps as Step[]|undefined)?.find(s=>s?.primitive==='effect.armed-check-bonus'||s?.primitive==='effect.next-attack-fortune');
 const grant=step?.input?.grant;
 if(typeof grant!=='string')return;
 const fortune=step?.primitive==='effect.next-attack-fortune',after=state.find(c=>c.id===(fortune?casterId:allyId))?.conditions??[];
 if(fortune&&step?.input?.expires==='cancel-on-use')return after.some(c=>c.name===grant&&c.expiresOnId===casterId&&c.expiresAt==='start'&&c.durationRounds===step.input?.durationRounds&&c.value===step.input?.immunityRounds)&&!after.some(c=>c.name===grant+' Immunity')?'':'probe:optional-fortune-not-granted';
 const held=after.some(c=>c.name===grant&&c.expiresOnId===casterId&&c.expiresAt===(fortune?'end':'start'));
 return held&&after.some(c=>c.name===grant+' Immunity')?'':fortune?'probe:fortune-not-granted':'probe:armed-bonus-not-granted';
}
