import type {DmTurn} from './dmPrompt';

/** Where the DM's words come from. Another service needs only another one of these. */
export interface DmConnection {
  label:string;
  ask(turns:DmTurn[],options:{onText:(whole:string)=>void;signal:AbortSignal;/** `quick` is for sorting jobs, never for writing. */tier?:'quick'}):Promise<{text:string;truncated:boolean}>;
}
export interface DmFailure {code:string;reason?:string;text?:string}
interface Sample {(input:DmTurn[],options:{onText?:(u:{text:string})=>void;signal?:AbortSignal;cache?:false;modelTier?:'default'|'quick'}):Promise<{text:string;truncated:boolean}>}

/** Claude, on the viewer's own plan, when the app is opened as a Claude artifact. */
export async function claudeArtifactConnection():Promise<DmConnection|null> {
  const claude=(window as {claude?:{use?:(name:string)=>Promise<unknown>}}).claude;
  if(!claude?.use)return null;
  const sample=await claude.use('sample').catch(()=>null) as Sample|null;
  return sample&&{label:'Claude',ask:(turns,{onText,signal,tier})=>sample(turns,{cache:false,modelTier:tier??'default',signal,onText:u=>onText(u.text)})};
}
export function failureMessage(e:unknown):string {
  const f=(e&&typeof e==='object'?e:{}) as DmFailure,said=explain(f);
  // The code lets a player report exactly what happened.
  return said&&f.code?`${said} (${f.code}${f.reason?': '+f.reason:''})`:said;
}
function explain(f:DmFailure):string {
  switch(f.code){
    case 'cancelled':return '';
    case 'rate_limited':return f.reason==='usage_limit'?'Claude reports that a usage limit was reached. There can be two: a five-hour session limit and a weekly one, so check both under Settings, Usage. If neither is used up, press Continue the scene to try again. Everything is saved.':'Claude is taking too many requests from this page right now. This is not your plan limit. Wait a minute, then press Continue the scene.';
    case 'not_granted':return 'The DM needs your permission to use Claude. Reload the page and choose Allow.';
    case 'session_expired':return 'Your Claude sign-in has expired. Sign in again, then retry.';
    case 'sampling_disabled':case 'not_declared':case 'capability_disabled':case 'capability_removed':return 'Claude is not available to this page on your account.';
    case 'prompt_too_large':return 'That was more than Claude can read at once. Try a shorter message.';
    case 'empty_completion':return 'The DM had no answer. Press Continue the scene, or ask for less at once.';
    case 'refused':return 'The DM would not answer that. Try saying it another way.';
    default:return 'The DM lost the thread. Nothing was changed; try again.';
  }
}
