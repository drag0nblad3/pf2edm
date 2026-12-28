import {useEffect,useState} from 'react';
import type {Combatant} from '../types/pf2e';
import {occupiesSquare} from '../lib/combatEngine';
import {scoundrelStepOptions} from '../lib/rules/integration/groundMovement';
import {choiceGroups,choiceSquares,tapMapChoice,type MapChoiceOption,type MapPoint} from '../lib/rules/integration/boardMapChoice';
import type {pendingCombatPrompt} from '../lib/rules/integration/combatPrompt';
import type {BoardChoice} from './useTacticalBoardPresentationState';
import type {useTacticalCamera} from './useTacticalCamera';

type Prompt=NonNullable<ReturnType<typeof pendingCombatPrompt>>;
export interface MapChoiceSource {
 /** Changes when another question is asked. */
 id:unknown;
 title:string;text?:string;options:readonly MapChoiceOption[];
 pick(index:number):void;
 /** The way out, when the question may go unanswered. */
 decline?:{label:string;run():void};
 prompt?:Prompt;
}
interface Ports extends Pick<ReturnType<typeof useTacticalCamera>,'viewportRef'|'getCameraView'|'toMapPlane'|'centerCameraOn'>{
 blocked:boolean;resolverPending:Prompt|null;respondToPilot(id:string|null):void;
 boardChoice:BoardChoice|null;setBoardChoice(choice:BoardChoice|null):void;
 scoundrel?:{draft:object;actorId:string;state:Combatant[];geometry:Parameters<typeof scoundrelStepOptions>[2];step(at:MapPoint):void;stay():void};
 /** Everyone as drawn now, including a move still being resolved. */
 shown:readonly Combatant[];
}
function currentQuestion({blocked,resolverPending:p,respondToPilot,boardChoice:b,setBoardChoice,scoundrel}:Ports):MapChoiceSource|null{
 if(blocked)return null;
 if(p)return {id:p.windowId,title:p.requiredChoice?'Action choice':p.choices.some(c=>c.actionId==='fortune:hero-point')?'Hero Point':'Reaction',prompt:p,
  options:p.reactorSide==='enemy'?[]:p.choices,pick:i=>respondToPilot(p.choices[i].id),
  ...(p.requiredChoice?{}:{decline:{label:p.roll?'Keep roll':'Decline',run:()=>respondToPilot(null)}})};
 if(b)return {id:b,title:b.title,text:b.text,options:b.options,pick:i=>{setBoardChoice(null);b.onPick(i);},
  ...(b.answerRequired?{}:{decline:{label:'Cancel',run:()=>setBoardChoice(null)}})};
 if(!scoundrel)return null;
 const steps=scoundrelStepOptions(scoundrel.state,scoundrel.actorId,scoundrel.geometry);
 return {id:scoundrel.draft,title:'Scoundrel: free Step',text:'You may Step right after the Feint, for free.',
  options:steps.map(p=>({label:'Step to square '+(p.x+1)+', '+(p.y+1),square:{x:p.x,y:p.y,group:'Step'}})),
  pick:i=>scoundrel.step(steps[i]),decline:{label:'Stay in place',run:scoundrel.stay}};
}
/** The question waiting for the player, with its squares and creatures ready to be lit and tapped on the map. */
export function useBoardMapChoice(ports:Ports){
 const question=currentQuestion(ports);
 const [state,setState]=useState<{id:unknown;group?:string;aim?:MapPoint}>({id:undefined});
 const {viewportRef,getCameraView,toMapPlane,centerCameraOn,shown}=ports;
 // Bring the options into view once, when the question is asked.
 useEffect(()=>{
  const view=viewportRef.current;
  if(!question||!view)return;
  const points=question.options.flatMap(o=>{const at=o.square??shown.find(c=>c.id===o.targetId);return at?[{x:at.x,y:at.y}]:[];});
  if(!points.length)return;
  const {tilePx}=getCameraView(),w=view.clientWidth,h=view.clientHeight;
  if(points.every(p=>{const {x,y}=toMapPlane(p.x+.5,p.y+.5);return x>tilePx&&x<w-tilePx&&y>tilePx&&y<h-tilePx;}))return;
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  centerCameraOn((left+right)/2,(top+bottom)/2,Math.min(tilePx,w/(right-left+3),h/(bottom-top+3)));
 },[question?.id]);
 if(!question)return null;
 const own=state.id===question.id?state:{id:question.id},groups=choiceGroups(question.options);
 const group=own.group!==undefined&&groups.includes(own.group)?own.group:groups[0],squares=choiceSquares(question.options,group);
 const aimed=own.aim&&squares.get(own.aim.x+','+own.aim.y);
 return {...question,groups,group,squares,aim:aimed===undefined?undefined:own.aim,aimed,
  setGroup:(next:string)=>setState({id:question.id,group:next}),
  tap:(at:MapPoint|undefined,creatureId?:string)=>{
   const creatureIds=creatureId!==undefined?[creatureId]:at?shown.filter(c=>!c.defeated&&occupiesSquare(c,at.x,at.y)).map(c=>c.id):[];
   const answer=tapMapChoice(question.options,group,own.aim,{at,creatureIds});
   if(!answer)return;
   if('pick' in answer)question.pick(answer.pick);
   else setState({id:question.id,group,aim:answer.aim});
  }};
}
export type BoardMapChoice=NonNullable<ReturnType<typeof useBoardMapChoice>>;
