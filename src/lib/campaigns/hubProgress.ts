import type {HubLead,SessionNode,HubScene} from '../../types/pf2e';
export function hubSegmentsSpent(node:SessionNode|undefined,visited:readonly string[]){
 return node?.type==='hub'?node.leads.reduce((sum,lead)=>sum+(visited.includes(lead.id)?lead.timeCostSegments:0),0):0;
}
export function hubLeadVisible(lead:HubLead,flags:readonly string[]){
 return !lead.hiddenUntilFlag||flags.includes(lead.hiddenUntilFlag);
}
export function hubLeadAvailable(hub:HubScene,lead:HubLead,visited:readonly string[],flags:readonly string[]){
 return hubLeadVisible(lead,flags)&&(!lead.requiresFlag||flags.includes(lead.requiresFlag))&&
  Number.isSafeInteger(lead.timeCostSegments)&&lead.timeCostSegments>=0&&
  (visited.includes(lead.id)||hubSegmentsSpent(hub,visited)+lead.timeCostSegments<=hub.maxTimeSegments);
}
