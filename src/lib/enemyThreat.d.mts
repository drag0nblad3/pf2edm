type ReachWeapon={isRanged:boolean;reachFt:number};
type Point={x:number;y:number};
export function maxMeleeReach(weapons:readonly ReachWeapon[]):number;
export function firstMeleeInReach<T extends ReachWeapon>(weapons:readonly T[],distance:number):T|undefined;
export function oppositeSquareEdges(a:Point,b:Point,t:Point):boolean;

type RangedWeapon={isRanged:boolean;rangeIncrementFt?:number;maxRangeFt?:number;reload:number;loaded?:boolean};
export function rangedLimit(weapon:RangedWeapon,preferred?:boolean):number;
export function firstRangedInReach<T extends RangedWeapon>(weapons:readonly T[],distance:number,preferred?:boolean,reloadActions?:number):T|undefined;
