import type {ReviewedSaveAbility} from './reviewedSaveAbilityDefinition';
type Mechanics=Omit<ReviewedSaveAbility,'id'|'source'|'revision'|'fingerprint'|'creatureId'|'nativeAbility'|'review'>;
type Profile={id:string;parentId:string;name:string;slug:null;level:number;mechanics:Mechanics};
const duration=(rounds:number)=>({durationRounds:rounds,expiresOn:'caster' as const,expiresAt:'start' as const});
const strobeRoot='pathfinder-monster-core-2:RcUtyItT8AAKVpXM';
const griothRoot='pathfinder-monster-core-2:2ooIWWoCK1NCJKwT';
/** Exact pinned action items. These use only the shared save, duration,
 * recharge and recipient-selection primitives, not per-monster executors. */
export const visualSaveProfiles:readonly Profile[]=[
 {id:strobeRoot+'/item:WfZEqMgmHaea8cO5',parentId:strobeRoot,name:'Strobe',slug:null,level:7,mechanics:{
  actions:2,traits:['concentrate','visual'],save:'will',dc:25,magical:false,
  target:{kind:'area',shape:'emanation',rangeFt:30,sizeFt:30,includeOrigin:false},requiresVisualOrigin:true,
  damage:[],frequency:{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}},
  outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[{name:'Dazzled',...duration(1)}]},
   failure:{damageMultiplier:0,conditions:[{name:'Dazzled',...duration(10)},{name:'Stunned',value:1}]},
   criticalFailure:{damageMultiplier:0,conditions:[{name:'Dazzled',...duration(10)},{name:'Stunned',value:2}]}}}},
 {id:griothRoot+'/item:jspQIwxqoVmeF37U',parentId:griothRoot,name:'Invoke Haunter of the Dark',slug:null,level:3,mechanics:{
  actions:2,traits:['divine','mental','visual'],save:'will',dc:20,magical:true,
  target:{kind:'area',shape:'emanation',rangeFt:20,sizeFt:20,includeOrigin:false},requiresVisualOrigin:true,excludeRecipientTrait:'grioth',
  damage:[{formula:'3d8',type:'mental'}],frequency:{kind:'scope',scope:'day',limit:1},
  outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},
   failure:{damageMultiplier:1,conditions:[{name:'Stupefied',value:1,...duration(1)}]},
   criticalFailure:{damageMultiplier:2,conditions:[{name:'Stupefied',value:1,...duration(10)}]}}}},
];
