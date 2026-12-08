/** @typedef {{id:string}} SandboxSite */
/** @typedef {{id:string,from:string,to:string,days:number,bidirectional:boolean}} SandboxEdge */
/** @typedef {{sites:SandboxSite[],edges:SandboxEdge[]}} SandboxGraph */
/** @typedef {{currentLocationId:string,knownLocationIds:string[],openEdgeIds:string[]}} SandboxRouteView */
/** @typedef {{days:number,locationIds:string[],edgeIds:string[]}} SandboxRoutePlan */
/** Pure deterministic preview only. No time advancement, discovery or encounter resolution.
 * @param {SandboxGraph} graph
 * @param {SandboxRouteView} view
 * @param {string} destinationId
 * @returns {SandboxRoutePlan|null}
 */
export function planSandboxRoute(graph, view, destinationId) {
  // view is an already-authorized public projection; an undiscovered endpoint
  // or unconfirmed edge is never considered, including as a shortcut.
  const known = new Set(view.knownLocationIds);
  const open = new Set(view.openEdgeIds);
  const source = view.currentLocationId;
  if (!known.has(source) || !known.has(destinationId)) return null;
  const locationIds = new Set(graph.sites.map(site => site.id));
  if (!locationIds.has(source) || !locationIds.has(destinationId)) return null;
  const edges = graph.edges.filter(edge => open.has(edge.id) && known.has(edge.from) &&
    known.has(edge.to) && locationIds.has(edge.from) && locationIds.has(edge.to));
  if (edges.some(edge => !Number.isSafeInteger(edge.days) || edge.days <= 0)) return null;
  const adjacency = new Map();
  const add = (from,to,edge) => {
    if (!adjacency.has(from)) adjacency.set(from,[]);
    adjacency.get(from).push({to,edge});
  };
  for (const edge of edges) {
    add(edge.from,edge.to,edge);
    if (edge.bidirectional) add(edge.to,edge.from,edge);
  }
  const best = new Map([[source,{days:0,locationIds:[source],edgeIds:[]}]]);
  const settled = new Set();
  const compare = (a,b) => a.days-b.days || (a.edgeIds.join('|') < b.edgeIds.join('|') ? -1 : a.edgeIds.join('|') > b.edgeIds.join('|') ? 1 : 0);
  while (true) {
    const next = [...best.entries()].filter(([id])=>!settled.has(id)).sort((a,b)=>compare(a[1],b[1]))[0];
    if (!next) return null;
    const [id,path]=next;
    if (id===destinationId) return path;
    settled.add(id);
    for (const {to,edge} of adjacency.get(id)??[]) {
      if (settled.has(to)) continue;
      const days=path.days+edge.days;
      if (!Number.isSafeInteger(days) || !Number.isSafeInteger(days*86400)) return null;
      const candidate={days,locationIds:[...path.locationIds,to],edgeIds:[...path.edgeIds,edge.id]};
      const previous=best.get(to);
      if (!previous || compare(candidate,previous)<0) best.set(to,candidate);
    }
  }
}
