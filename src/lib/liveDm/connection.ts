import type {DmTurn,TokenReport} from './dmPrompt';

/** Where the DM's words come from. Another service needs only another one of these. */
export interface DmConnection {
  label:string;
  ask(turns:DmTurn[],options:{onText:(whole:string)=>void;signal:AbortSignal;/** `quick` is for sorting jobs, never for writing. */tier?:'quick'}):Promise<{text:string;truncated:boolean;tokens?:TokenReport}>;
}
export interface DmFailure {code:string;reason?:string;text?:string}
interface Sample {(input:DmTurn[],options:{onText?:(u:{text:string})=>void;signal?:AbortSignal;cache?:false;modelTier?:'default'|'quick'}):Promise<{text:string;truncated:boolean}>}

/** Claude, on the viewer's own plan, when the app is opened as a Claude artifact. */
export async function claudeArtifactConnection():Promise<DmConnection|null> {
  const claude=(window as {claude?:{use?:(name:string)=>Promise<unknown>}}).claude;
  if(!claude?.use)return null;
  const sample=await claude.use('sample').catch(()=>null) as Sample|null;
  return sample&&{label:'Claude',ask:(turns,{onText,signal,tier})=>sample(turns.map(({role,content})=>({role,content})),{cache:false,modelTier:tier??'default',signal,onText:u=>onText(u.text)})};
}
export function failureMessage(e:unknown,provider='Claude'):string {
  const f=(e&&typeof e==='object'?e:{}) as DmFailure,said=provider==='ChatGPT'?chatGptFailure(f):explain(f);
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

function chatGptFailure(f:DmFailure):string {
  switch(f.code){
    case 'cancelled':return '';
    case 'rate_limited':return 'ChatGPT is rate limited. Wait or check your app allowance in ChatGPT Settings → Usage. Your scene is saved.';
    case 'usage_limit':return 'Your ChatGPT plan or app usage limit was reached. Check Settings → Usage. Your scene is saved.';
    case 'not_granted':return 'Authorize ChatGPT plan usage to play. Sign in again and allow plan usage.';
    case 'invalid_registration':return 'Enter only the issued client ID beginning with oaiapp_. Do not paste an authorization code or full URL.';
    case 'callback_port_busy':return 'Local port 1455 is already in use. Stop any old sign-in session or turn off Fixed port 1455 and retry.';
    case 'foreground_unavailable':return 'Android could not start the temporary foreground connection service. Return to Wayfinder and retry, or turn off Foreground listener for comparison.';
    case 'callback_timeout':return 'The sign-in callback was not received in time. Start a fresh sign-in and use Callback page failed if the browser cannot return to the app.';
    case 'session_expired':return 'Your ChatGPT session expired. Reconnect your account to continue.';
    case 'model_catalog_failed':return 'Could not retrieve models using your saved ChatGPT connection. Retry models and check Connection diagnostics.';
    case 'model_catalog_forbidden':return 'OpenAI refused the model catalog request. Your saved sign-in is unchanged; retry models or check account access.';
    case 'model_catalog_wrong_envelope':case 'model_catalog_invalid':return 'OpenAI returned an unexpected model catalog. Your saved sign-in is unchanged; see Connection diagnostics.';
    case 'model_unavailable':return 'The chosen model is unavailable. Reconnect or choose another model.';
    case 'incomplete':return 'ChatGPT did not finish its reply. Nothing was changed; continue the scene to retry.';
    default:return explain(f).replaceAll('Claude','ChatGPT');
  }
}
