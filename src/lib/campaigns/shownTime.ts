import {formatDuration} from '../restTracking';

/** The clock counts every six seconds, because spells and treatment run out by it. The player sees a time only
 * where it could change what they do, and never finer than that decision needs. */
export const TIME_THAT_MATTERS=10;
/** To the minute under an hour, to five minutes above it. */
export function roughDuration(minutes:number):string{
 if(minutes<1)return 'under a minute';
 const whole=Math.round(minutes);
 return formatDuration(whole<60?whole:Math.round(whole/5)*5);
}
export interface TimePressure {
 /** What is left of the hours already set aside for this lead. Time spent inside it costs nothing more. */
 leadMinutesLeft?:number;
 /** Minutes until the first effect on the party runs out. */
 effectMinutesLeft?:number;
}
/** What an activity costs, if the player should weigh it. */
export function costWorthShowing(minutes:number,{leadMinutesLeft,effectMinutesLeft}:TimePressure={}):string|undefined{
 if(!(minutes>0))return;
 if(effectMinutesLeft!==undefined&&minutes>=effectMinutesLeft)return roughDuration(minutes)+', an effect ends';
 return minutes>=TIME_THAT_MATTERS&&minutes>(leadMinutesLeft??0)?roughDuration(minutes):undefined;
}
/** Minutes until the first of these deadlines still ahead. */
export function firstExpiryMinutes(nowSeconds:number|undefined,deadlines:readonly (number|undefined)[]):number|undefined{
 if(nowSeconds===undefined)return;
 const ahead=deadlines.filter((d):d is number=>d!==undefined&&d>nowSeconds);
 return ahead.length?(Math.min(...ahead)-nowSeconds)/60:undefined;
}
