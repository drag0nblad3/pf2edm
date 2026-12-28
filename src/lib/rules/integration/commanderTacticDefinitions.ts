import type {ActionDefinition} from '../core/contracts';
import {TO_BATTLE,TO_BATTLE_STRIDE,TO_BATTLE_STRIKE,GATHER_TO_ME,GATHER_STRIDE,PINCER_STEP,DEFENSIVE_RETREAT,PASSAGE_OF_LINES,PINCER_ATTACK,NAVAL_TRAINING,MOUNTAINEERING_TRAINING} from './commanderTacticIds';
import {trainingTacticName} from './commanderTacticAuthority';
import {STRIKE} from './atomicStrike';

export const COORDINATING_MANEUVERS='actions:Kp325Qf0qpF6RCDE';
export const STRIKE_HARD='actions:73W3mBLXRPfeVl3G';
export const SHIELDS_UP='actions:LAo3ERyiaHx3E8qg';
export const RELOAD_TACTIC='actions:NjS64g60oV74XZjq';
export const reload='basic:reload';
export const raise='basic:raise-shield';
export const tacticEffect='activity.delegated-tactic';
export const source=(id:string,name:string)=>({id,name,kind:'class' as const});
export const definitions=[
 {id:PASSAGE_OF_LINES,source:source(PASSAGE_OF_LINES,'Passage of Lines'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:PASSAGE_OF_LINES+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:PASSAGE_OF_LINES+':swap',type:tacticEffect,data:{}}]},
 {id:COORDINATING_MANEUVERS,source:source(COORDINATING_MANEUVERS,'Coordinating Maneuvers'),automation:'automated',traits:{action:['brandish','commander','tactic'].map(id=>({id}))},costs:[{id:COORDINATING_MANEUVERS+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:COORDINATING_MANEUVERS+':delegate',type:tacticEffect,data:{child:PINCER_STEP}}]},
 ...[NAVAL_TRAINING,MOUNTAINEERING_TRAINING].map(id=>({id,source:source(id,trainingTacticName(id)),automation:'automated' as const,traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:id+':cost',resource:'actions' as const,amount:1}],target:{min:1,max:20,kind:'creature' as const},effects:[{id:id+':grant',type:tacticEffect,data:{speed:20}}]})),
 {id:STRIKE_HARD,source:source(STRIKE_HARD,'Strike Hard!'),automation:'automated',traits:{action:['brandish','commander','tactic'].map(id=>({id}))},costs:[{id:STRIKE_HARD+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:STRIKE_HARD+':delegate',type:tacticEffect,data:{child:STRIKE}}]},
 {id:SHIELDS_UP,source:source(SHIELDS_UP,'Shields Up!'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:SHIELDS_UP+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:SHIELDS_UP+':delegate',type:tacticEffect,data:{child:raise}}]},
 {id:RELOAD_TACTIC,source:source(RELOAD_TACTIC,'Reload!'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:RELOAD_TACTIC+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:RELOAD_TACTIC+':delegate',type:tacticEffect,data:{child:reload}}]},
 {id:GATHER_TO_ME,source:source(GATHER_TO_ME,'Gather to Me!'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:GATHER_TO_ME+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:GATHER_TO_ME+':delegate',type:tacticEffect,data:{child:GATHER_STRIDE}}]},
 {id:PINCER_ATTACK,source:source(PINCER_ATTACK,'Pincer Attack'),automation:'automated',traits:{action:['commander','tactic'].map(id=>({id}))},costs:[{id:PINCER_ATTACK+':cost',resource:'actions',amount:1}],target:{min:1,max:20,kind:'creature'},effects:[{id:PINCER_ATTACK+':delegate',type:tacticEffect,data:{child:PINCER_STEP}}]},
 {id:DEFENSIVE_RETREAT,source:source(DEFENSIVE_RETREAT,'Defensive Retreat'),automation:'automated',traits:{action:['brandish','commander','tactic'].map(id=>({id}))},costs:[{id:DEFENSIVE_RETREAT+':cost',resource:'actions',amount:2}],target:{min:1,max:20,kind:'creature'},effects:[{id:DEFENSIVE_RETREAT+':delegate',type:tacticEffect,data:{child:PINCER_STEP}}]},
 ...([[TO_BATTLE_STRIDE,1,GATHER_STRIDE],[TO_BATTLE_STRIKE,2,STRIKE]] as const).map(([id,amount,child])=>({id,source:{id:TO_BATTLE,name:'To Battle!',kind:'feat' as const},automation:'automated' as const,traits:{action:['archetype','auditory','flourish'].map(id=>({id}))},costs:[{id:id+':cost',resource:'actions' as const,amount}],target:{min:1,max:1,kind:'creature' as const},effects:[{id:id+':delegate',type:tacticEffect,data:{child}}]})),
] satisfies ActionDefinition[];
export const commanderTacticDefinitions:readonly ActionDefinition[]=definitions;
export const commanderTacticIds=[STRIKE_HARD,SHIELDS_UP,RELOAD_TACTIC,GATHER_TO_ME,PINCER_ATTACK,DEFENSIVE_RETREAT,NAVAL_TRAINING,MOUNTAINEERING_TRAINING,COORDINATING_MANEUVERS,PASSAGE_OF_LINES,TO_BATTLE_STRIDE,TO_BATTLE_STRIKE];
