import type {ActionDefinition,ActionRequest,Json} from '../core/contracts';
import {CREATE_THRALL,COMMAND_THRALL,THRALL_CHARGE,DEAD_WEIGHT,NECROTIC_BOMB,BONE_SPEAR,LIFE_TAP,BLOOD_INFUSION,type ThrallChoice} from './thrallLifecycle';
import {CONSUME_THRALL} from './dailyOwnedResources';
export const THRALL_EFFECT='entity.owned-thrall';
export const thrallActionDefinitions:ActionDefinition[]=[
 {id:BLOOD_INFUSION,source:{id:BLOOD_INFUSION,kind:'spell',name:'Blood Infusion'},automation:'automated',traits:{action:['concentrate','focus','manipulate','necromancer'].map(id=>({id}))},costs:[{id:BLOOD_INFUSION+':cost',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},effects:[{id:BLOOD_INFUSION+':save',type:THRALL_EFFECT,data:{}}]},
 {id:LIFE_TAP,source:{id:LIFE_TAP,kind:'spell',name:'Life Tap'},automation:'automated',traits:{action:['concentrate','focus','manipulate','necromancer'].map(id=>({id}))},costs:[{id:LIFE_TAP+':cost',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},effects:[{id:LIFE_TAP+':save',type:THRALL_EFFECT,data:{}}]},
 {id:NECROTIC_BOMB,source:{id:NECROTIC_BOMB,kind:'spell',name:'Necrotic Bomb'},automation:'automated',traits:{action:['concentrate','focus','manipulate','necromancer','void'].map(id=>({id}))},costs:[{id:NECROTIC_BOMB+':cost',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},effects:[{id:NECROTIC_BOMB+':save',type:THRALL_EFFECT,data:{}}]},
 {id:BONE_SPEAR,source:{id:BONE_SPEAR,kind:'spell',name:'Bone Spear'},automation:'automated',traits:{action:['concentrate','focus','manipulate','necromancer'].map(id=>({id}))},costs:[{id:BONE_SPEAR+':cost',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},effects:[{id:BONE_SPEAR+':save',type:THRALL_EFFECT,data:{}}]},
 {id:DEAD_WEIGHT,source:{id:DEAD_WEIGHT,kind:'spell',name:'Dead Weight'},automation:'automated',traits:{action:['concentrate','focus','manipulate','necromancer'].map(id=>({id}))},costs:[{id:DEAD_WEIGHT+':cost',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},effects:[{id:DEAD_WEIGHT+':save',type:THRALL_EFFECT,data:{}}]},
 {id:CONSUME_THRALL,source:{id:CONSUME_THRALL,kind:'class',name:'Consume Thrall'},automation:'automated',traits:{action:['concentrate','necromancer','occult'].map(id=>({id}))},costs:[],target:{kind:'self',min:0,max:0},effects:[{id:CONSUME_THRALL+':consume',type:THRALL_EFFECT,data:{}}]},
 {id:CREATE_THRALL,source:{id:CREATE_THRALL,kind:'spell',name:'Create Thrall'},automation:'automated',traits:{action:['cantrip','concentrate','manipulate','necromancer','thrall'].map(id=>({id}))},costs:[{id:CREATE_THRALL+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:CREATE_THRALL+':placement',type:THRALL_EFFECT,data:{}}]},
 {id:COMMAND_THRALL,source:{id:COMMAND_THRALL,kind:'class',name:'Command a Thrall'},automation:'automated',traits:{action:['concentrate','necromancer','thrall'].map(id=>({id}))},costs:[{id:COMMAND_THRALL+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:COMMAND_THRALL+':stride',type:THRALL_EFFECT,data:{}}]},
 {id:THRALL_CHARGE,source:{id:THRALL_CHARGE,kind:'spell',name:'Thrall Charge'},automation:'automated',traits:{action:['cantrip','concentrate','manipulate','necromancer'].map(id=>({id}))},costs:[{id:THRALL_CHARGE+':cost',resource:'actions',amount:2}],target:{kind:'self',min:0,max:0},effects:[{id:THRALL_CHARGE+':activity',type:THRALL_EFFECT,data:{}}]}
];
export const thrallActionIds=thrallActionDefinitions.map(d=>d.id);
export function thrallActionRequest(id:string,actorId:string,actionId:string,choice:ThrallChoice):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{thrall:JSON.parse(JSON.stringify(choice)) as Json}};
}
