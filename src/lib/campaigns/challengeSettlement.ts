import type {SessionNode} from '../../types/pf2e';
export const isChallenge=(node:SessionNode)=>node.type==='influence'||node.type==='chase'||node.type==='infiltration';
export const challengeFlag=(nodeId:string)=>'challenge-complete:'+nodeId;

/** Parent receipt is the only permission to leave an unresolved challenge. */
export function challengeExitIssue(node:SessionNode,targetId:string,flags:readonly string[]):string|undefined{
 if(!isChallenge(node))return;
 const flag=challengeFlag(node.id);
 if(!flags.includes(flag))return 'Resolve the challenge before leaving.';
 if(node.type==='infiltration'&&targetId!==(flags.includes(flag+':clean')?node.cleanNextNodeId:node.blownNextNodeId))return 'Follow the recorded infiltration outcome.';
}
/** Reserve completion synchronously, before issuing any rewards or travel. */
export function reserveChallengeCompletion(node:SessionNode,currentNodeId:string,flags:readonly string[],clean=false):string[]|undefined{
 if(!isChallenge(node)||node.id!==currentNodeId||flags.includes(challengeFlag(node.id)))return;
 const flag=challengeFlag(node.id);
 return [flag,...(node.type==='infiltration'&&clean?[flag+':clean']:[])];
}
