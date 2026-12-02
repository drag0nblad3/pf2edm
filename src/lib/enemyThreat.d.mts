type ReachWeapon={isRanged:boolean;reachFt:number};
type Point={x:number;y:number};
export function maxMeleeReach(weapons:readonly ReachWeapon[]):number;
export function firstMeleeInReach<T extends ReachWeapon>(weapons:readonly T[],distance:number):T|undefined;
export function oppositeSquareEdges(a:Point,b:Point,t:Point):boolean;
