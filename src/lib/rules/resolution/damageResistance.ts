import type {ResistanceIgnore,DamageDefense} from './damage';
const selectors=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','physical','all-damage','precision','splash','persistent']);
export function validateResistanceIgnores(ignores:readonly ResistanceIgnore[]=[]){
 if(new Set(ignores.map(i=>i.sourceId)).size!==ignores.length||
    ignores.some(i=>!i.sourceId||!selectors.has(i.defenseType)))throw Error('Invalid resistance ignore');
}
export function mergeResistanceIgnores(global:readonly ResistanceIgnore[]=[],local:readonly ResistanceIgnore[]=[]):readonly ResistanceIgnore[]{
 validateResistanceIgnores(global);validateResistanceIgnores(local);
 const unique=new Map<string,ResistanceIgnore>();
 for(const i of [...global,...local]){
   const old=unique.get(i.sourceId);
   if(old&&old.defenseType!==i.defenseType)throw Error('Conflicting resistance ignore: '+i.sourceId);
   unique.set(i.sourceId,i);
 }
 return [...unique.values()];
}
export function matchingResistanceIgnores(defense:DamageDefense,ignores:readonly ResistanceIgnore[]):string[]{
 return defense.require.length===1?ignores.filter(i=>i.defenseType===defense.require[0]).map(i=>i.sourceId):[];
}

/** Index scope is relative to the exact incoming packet list; grouping
 * by damage type before projecting these facts would erase provenance. */
export interface PacketResistanceIgnores {
 packetIndex:number;
 ignores:readonly ResistanceIgnore[];
}
export function indexPacketResistanceIgnores(count:number,rows:readonly PacketResistanceIgnores[]=[]){
 const result=new Map<number,readonly ResistanceIgnore[]>();
 for(const row of rows){
   if(!Number.isSafeInteger(row.packetIndex)||row.packetIndex<0||row.packetIndex>=count||
      result.has(row.packetIndex)||!row.ignores.length)throw Error('Invalid resistance-ignore packet scope');
   validateResistanceIgnores(row.ignores);
   result.set(row.packetIndex,row.ignores);
 }
 return result;
}

/** Maximum-weight bipartite matching of damage buckets (rows) and defenses
 * (columns), with zero-weight dummy columns for unassigned rows. Hungarian
 * augmenting-path algorithm, O(rows² * (columns + rows)), no exponential
 * subset enumeration. Input order breaks ties deterministically; zero
 * assignments are omitted. Exported for independent oracle testing. */
export function maximumResistanceAssignment(weights: readonly (readonly number[])[]) {
  const n = weights.length;
  if (!n) return [];
  const realCols = weights[0].length;
  if (!weights.every(row => row.length === realCols &&
    row.every(w => Number.isSafeInteger(w) && w >= 0 && w <= Number.MAX_SAFE_INTEGER / (n + 1)))) {
    throw new RangeError('Invalid resistance assignment weights');
  }
  if (!realCols) return [];
  const m = realCols + n;
  const u = Array(n + 1).fill(0) as number[];
  const v = Array(m + 1).fill(0) as number[];
  const p = Array(m + 1).fill(0) as number[];
  const way = Array(m + 1).fill(0) as number[];
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = Array(m + 1).fill(Infinity) as number[];
    const used = Array(m + 1).fill(false) as boolean[];
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) {
        const cost = j <= realCols ? -weights[i0 - 1][j - 1] : 0;
        const cur = cost - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; }
        else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }
  const result: { row: number; col: number; amount: number }[] = [];
  for (let j = 1; j <= realCols; j++) {
    const row = p[j] - 1, col = j - 1;
    if (row >= 0 && weights[row][col] > 0) result.push({ row, col, amount: weights[row][col] });
  }
  return result.sort((a,b) => a.row - b.row);
}

