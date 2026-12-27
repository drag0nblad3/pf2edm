import {Gift} from 'lucide-react';
import type {SessionRunnerViewContext} from './SessionRunner';

/** Tells the party what somebody has just given them; the items are already in the session's loot. */
export function SessionGiftNotice({context}:{context:SessionRunnerViewContext}){
 const {giftNotices,setGiftNotices}=context;
 return (<>
  {giftNotices.map(notice=>(
   <div key={notice.id} role="status" className="flex items-start gap-2 rounded-lg border border-[#D4A24C]/40 bg-[#D4A24C]/10 px-3 py-2 text-xs sm:text-sm text-[#F3F4F6]">
    <Gift className="w-4 h-4 mt-0.5 shrink-0 text-[#E5B85C]"/>
    <div className="min-w-0 flex-1"><p>{notice.thanks}</p><p className="text-[#E5B85C]">You receive: {notice.items}</p></div>
    <button type="button" onClick={()=>setGiftNotices(prev=>prev.filter(n=>n.id!==notice.id))} className="shrink-0 min-h-[30px] px-2 rounded-md bg-white/10 font-semibold cursor-pointer">Got it</button>
   </div>
  ))}
 </>);
}
