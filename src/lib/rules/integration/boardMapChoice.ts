/** Questions the board asks in a fight, answered on the map wherever an option is a square or a creature.
 * Presentation only: an answer is always one of the options offered. */
export interface MapChoiceSquare {x:number;y:number;group:string}
export interface MapChoiceOption {label:string;square?:MapChoiceSquare;targetId?:string}
export interface MapPoint {x:number;y:number}

/** Rule modules name a square option "x,y", or "step:x,y" and "stride:x,y" when they offer both. */
export function squareOfKey(key:string|undefined,group:string):{square:MapChoiceSquare}|undefined{
 const at=/^(?:(step|stride):)?(\d+),(\d+)$/.exec(key??'');
 return at?{square:{x:Number(at[2]),y:Number(at[3]),group:at[1]==='step'?'Step':at[1]?'Stride':group}}:undefined;
}
/** Options for a list of modes, some of which are squares. */
export const modeOptions=(modes:readonly {key:string;label:string}[],group:string):MapChoiceOption[]=>
 modes.map(m=>({label:m.label,...squareOfKey(m.key,group)}));
/** What the text of a square option is about, without the coordinates the map shows. */
export const squareGroup=(label:string)=>label.replace(/(?:\s*[—-])?\s+to (?:square )?\(?\d+, ?\d+\)?/,'').trim();

/** The kinds of square on offer, such as Step and Stride. One is shown at a time. */
export const choiceGroups=(options:readonly MapChoiceOption[])=>[...new Set(options.flatMap(o=>o.square?[o.square.group]:[]))];
/** Lit squares ("x,y") and the option each stands for. */
export function choiceSquares(options:readonly MapChoiceOption[],group:string|undefined):Map<string,number>{
 const squares=new Map<string,number>();
 options.forEach((o,i)=>{const key=o.square&&o.square.x+','+o.square.y;if(key&&o.square!.group===group&&!squares.has(key))squares.set(key,i);});
 return squares;
}
/** A tap on a creature answers at once. A tap on a square marks it, and a second tap or the button answers,
 * because a square is easy to miss by one on a phone. */
export function tapMapChoice(options:readonly MapChoiceOption[],group:string|undefined,aim:MapPoint|undefined,tap:{at?:MapPoint;creatureIds?:readonly string[]}):{pick:number}|{aim:MapPoint}|undefined{
 const creatures=options.flatMap((o,i)=>o.targetId!==undefined&&tap.creatureIds?.includes(o.targetId)?[i]:[]);
 if(creatures.length===1)return {pick:creatures[0]};
 const {at}=tap,index=at&&choiceSquares(options,group).get(at.x+','+at.y);
 if(!at||index===undefined)return;
 return aim?.x===at.x&&aim.y===at.y?{pick:index}:{aim:{x:at.x,y:at.y}};
}
