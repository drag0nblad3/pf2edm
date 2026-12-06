import type {BoardActionDraft} from '../lib/rules/integration/boardActionPlanning';
/** Common confirmation presentation; the existing validators and commit handlers stay authoritative. */
export function BoardActionConfirm({draft,onConfirm,verb}:{draft:BoardActionDraft;onConfirm:()=>void;verb:string}){
 const warnings=[...new Set(draft.warnings??[])];
 return <div className="flex flex-wrap items-center gap-2 text-[11px]">
   <span className="font-mono text-[#D1D5DB]" aria-label={draft.actionCost+' actions'}>{'◆'.repeat(draft.actionCost)} {draft.resource&&' · '+draft.resource}</span>
   {draft.issue&&<span role="status" className="text-[#FCA5A5]">{draft.issue}</span>}
   {warnings.length===1?<span role="status" className="text-[#FDE68A]">{warnings[0]}</span>:warnings.length>1?<details className="text-[#FDE68A] max-w-full"><summary className="cursor-pointer">{warnings.length} route / action notices</summary><div className="max-h-24 overflow-auto py-1 space-y-1">{warnings.map(w=><div key={w}>{w}</div>)}</div></details>:null}
   <button type="button" disabled={!draft.ready} onClick={onConfirm} className="min-h-[36px] rounded-lg px-3 py-2 font-bold bg-[#F5C563] text-[#11141B] disabled:bg-white/10 disabled:text-white/40">{verb}</button>
 </div>;
}
