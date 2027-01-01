import type {DmConnection,DmFailure} from './connection';
import type {DmTurn,TokenReport} from './dmPrompt';

export interface AndroidDmProfile {id:string;label:string;authorized:boolean}
export interface AndroidDmStatus {active:string|null;profiles:AndroidDmProfile[]}
export interface AndroidAuthOptions {fixedPort:boolean;fullBrowser:boolean;foreground:boolean}
export interface AndroidAuthDiagnostics {phase:string;browser:string;error:string;mode?:string;port:number;listening:boolean;connections:number;probes:number;callbacks:number;rejected:number;elapsedSeconds:number;bindAddress?:string;nativeProbe?:string;probeCounts?:Record<string,number>;tokenStatus?:number;jwksStatus?:number;refreshStatus?:number;modelStatus?:number;modelCount?:number;foregroundStatus?:string;fixedPort?:boolean;fullBrowser?:boolean;waitTicks?:number;maxWaitGapMs?:number;modelStage?:string;modelError?:string;modelAttempts?:number;modelRawCount?:number;modelElapsedMs?:number}
export interface AndroidProviderDiagnostics {discoveryStatus:number;jwksStatus:number;endpointsMatch:boolean;keyCount:number;error:string;apiStatus?:number;apiError?:string}
export interface AndroidDmModel {slug:string;label:string}
interface Port {postMessage(message:string):void;onmessage:((event:{data:string})=>void)|null}
interface Reply {id:string;event:'delta'|'done'|'error';value?:unknown;code?:string;reason?:string}
type Pending={resolve:(value:unknown)=>void;reject:(e:DmFailure)=>void;delta?:(text:string)=>void};

/** Native bridge carries only game data, public account labels and model IDs, never OAuth tokens. */
export const isIssuedClientId=(value:string)=>/^oaiapp_[A-Za-z0-9_-]{1,256}$/.test(value.trim());
export class AndroidDmClient {
  private pending=new Map<string,Pending>();
  private readonly port:Port;
  constructor(port:Port) {
    this.port=port;
    port.onmessage=event=>{
      let reply:Reply;
      try{reply=JSON.parse(event.data);}catch{return;}
      const task=this.pending.get(reply.id);
      if(!task)return;
      if(reply.event==='delta'){if(typeof reply.value==='string')task.delta?.(reply.value);return;}
      this.pending.delete(reply.id);
      if(reply.event==='done')task.resolve(reply.value);
      else task.reject({code:reply.code??'connection_failed',reason:reply.reason});
    };
  }
  private rpc<T>(op:string,fields:object={},signal?:AbortSignal,delta?:(text:string)=>void):Promise<T> {
    if(signal?.aborted)return Promise.reject({code:'cancelled'});
    const id=crypto.randomUUID();
    return new Promise<T>((resolve,reject)=>{
      const finish=()=>{clearTimeout(timeout);signal?.removeEventListener('abort',abort);this.pending.delete(id);};
      const abort=()=>{finish();try{this.port.postMessage(JSON.stringify({op:'cancel',id}));}catch{}reject({code:'cancelled'});};
      const timeout=setTimeout(()=>{finish();try{this.port.postMessage(JSON.stringify({op:'cancel',id}));}catch{}reject({code:op==='connect'?'callback_timeout':'connection_failed'});},(op==='connect'||op==='diagnosticSession')?900000:150000);
      this.pending.set(id,{resolve:value=>{finish();resolve(value as T);},reject:e=>{finish();reject(e);},delta});
      signal?.addEventListener('abort',abort,{once:true});
      try{const message=JSON.stringify({id,op,...fields});if(message.length>1500000){finish();reject({code:'prompt_too_large'});return;}this.port.postMessage(message);}catch{finish();reject({code:'connection_failed'});}
    });
  }
  status(){return this.rpc<AndroidDmStatus>('status');}
  connect(profile:string|null,signal?:AbortSignal,options?:AndroidAuthOptions){return this.rpc<AndroidDmStatus>('connect',{profile,...(options?{options}:{})},signal);}
  recoverRegistration(issuedClientId:string,signal?:AbortSignal,options?:AndroidAuthOptions){
    const id=issuedClientId.trim();
    if(!isIssuedClientId(id))return Promise.reject({code:'invalid_registration'});
    return this.rpc<AndroidDmStatus>('connect',{profile:null,issuedClientId:id,...(options?{options}:{})},signal);
  }
  authDiagnostics(signal?:AbortSignal){return this.rpc<AndroidAuthDiagnostics>('authDiagnostics',{},signal);}
  testCallback(kind:'direct'|'redirect'|'https'|'https-auto'|'callback-path'='direct'){return this.rpc<null>('testCallback',kind==='direct'?{}:{kind});}
  diagnosticSession(signal:AbortSignal,options?:AndroidAuthOptions){return this.rpc<null>('diagnosticSession',options?{options}:{},signal);}
  providerSelfTest(signal?:AbortSignal){return this.rpc<AndroidProviderDiagnostics>('providerSelfTest',{},signal);}
  callbackSelfTests(signal?:AbortSignal){return this.rpc<{name:string;passed:boolean}[]>('callbackSelfTests',{},signal);}
  async testModel(model:string,signal:AbortSignal){
    // Explicit user action; a minimal test consumes plan usage but never sends campaign data.
    await this.connection(model).ask([{role:'user',content:'Connection test. Reply with OK only.'}],{signal,onText:()=>{}});
  }
  recoverCallback(){return this.rpc<null>('recoverCallback');}
  signOut(){return this.rpc<{status:AndroidDmStatus;revoked:boolean}>('signout');}
  models(){return this.rpc<AndroidDmModel[]>('models');}
  connection(model:string):DmConnection {
    return {label:'ChatGPT',ask:async(turns:DmTurn[],{signal,onText})=>{
      let whole='';
      const counted=await this.rpc<unknown>('ask',{model,turns},signal,delta=>{whole+=delta;onText(whole);});
      if(!whole.trim())throw {code:'empty_completion'};
      const tokens=tokenReport(counted);
      return {text:whole,truncated:false,...(tokens?{tokens}:{})};
    }};
  }
}

/** An older app build reports nothing, and a service may leave counts out. */
function tokenReport(value:unknown):TokenReport|undefined {
  const v=(value&&typeof value==='object'?value:{}) as Record<string,unknown>,count=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?Math.round(x):0;
  const input=count(v.input);
  return input?{input,cached:Math.min(input,count(v.cached)),output:count(v.output),marks:v.marks==='sent'||v.marks==='refused'?v.marks:'none'}:undefined;
}

let cached:AndroidDmClient|undefined;
export function androidDmClient():AndroidDmClient|null {
  const native=(window as Window&{WayfinderDmNative?:Port}).WayfinderDmNative;
  return native?(cached??=new AndroidDmClient(native)):null;
}
