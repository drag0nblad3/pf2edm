import {expandGrantGraph,type GrantSource} from './grantGraph';
import classCatalog from '../../../data/compendium/runtime-class-grants.json';
const canonical=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,' ');
// A source action is represented by a basic executable action, not a new
// SourceKind in the engine-neutral contract.
const classNodes:GrantSource[]=classCatalog.nodes.map(n=>({...n,kind:n.kind as GrantSource['kind'],source:{...n.source,kind:n.kind==='action'?'basic':n.kind as 'class'|'feat',edition:n.source.edition as 'remaster'|'legacy'}}));
export function classGrantInventory(ownerId:string,className:string|undefined,level:number|undefined){
 const root=className&&classNodes.find(n=>n.kind==='class'&&canonical(n.name)===canonical(className));
 return expandGrantGraph(ownerId,root&&typeof level==='number'?[{sourceId:root.id,level}]:[],classNodes);
}

export function classHasGrantedSource(className:string|undefined,level:number,sourceId:string):boolean{
 const result=classGrantInventory('class-progression-preview',className,level);
 return !result.issues.length&&result.grants.some(g=>g.sourceId===sourceId);
}
