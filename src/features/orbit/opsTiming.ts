// Exact official timestamps take precedence; date-only boundaries are JST civil days.
const DATE=/^\d{4}-\d{2}-\d{2}$/
const TIMESTAMP=/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i
function validDate(s:string){
 if(!DATE.test(s))return false
 const ms=Date.parse(s+'T00:00:00Z')
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===s
}
function parseBoundary(instant:string|null,day:string|null,end:boolean):number|null{
 if(instant!==null&&instant!==''){
  if(!TIMESTAMP.test(instant)||!validDate(instant.slice(0,10))||Number(instant.slice(11,13))>=24)return NaN
  return Date.parse(instant.replace(' ','T'))
 }
 if(!day)return null
 if(!validDate(day))return NaN
 const midnight=Date.parse(day+'T00:00:00+09:00')
 return end?midnight+86400000-1:midnight
}
export type OpsTiming={open_at:string|null;open_date:string|null;deadline_at:string|null;deadline_date:string|null;claim_end_at:string|null;gameplay_end_at:string|null;lifecycle_status:string;verification:string}
export function resolveOpsTiming(o:OpsTiming,now:number,completed=false){
 const endInstant=o.claim_end_at||o.deadline_at
 const start=parseBoundary(o.open_at,o.open_date,false),end=parseBoundary(endInstant,o.deadline_date,true)
 const gameplay=parseBoundary(o.gameplay_end_at,null,true)
 const invalidBoundary=[start,end,gameplay].some(x=>x!==null&&!Number.isFinite(x))||(start!==null&&end!==null&&end<start)||(gameplay!==null&&start!==null&&gameplay<start)||(gameplay!==null&&end!==null&&end<gameplay)||!!o.open_date&&!validDate(o.open_date)||!!o.deadline_date&&!validDate(o.deadline_date)
 const verified=o.verification==='CONFIRMED'&&!invalidBoundary
 const waiting=start!==null?start>now:o.lifecycle_status==='UPCOMING'
 const expired=end!==null&&end<now
 const claimUnknown=gameplay!==null&&gameplay<now&&end===null
 const claimable=gameplay!==null&&gameplay<now&&end!==null&&!expired
 const state:'done'|'verify'|'expired'|'upcoming'|'ready'=completed?'done':!verified?'verify':expired?'expired':waiting?'upcoming':claimUnknown?'verify':'ready'
 const timeHint=state==='ready'&&claimable?' · 玩法已结束，可领取奖励':verified&&claimUnknown?' · 玩法已结束，领奖期限待核实':''
 return {state,openMs:verified&&start!==null?start:undefined,deadlineMs:verified&&end!==null?end:undefined,dateOnly:!endInstant&&!!o.deadline_date,timeHint,claimable:verified&&claimable}
}
export function formatOpsDeadline(ms:number|undefined,dateOnly=false){
 if(ms===undefined||!Number.isFinite(ms))return '期限待确认'
 const jst=new Date(ms+9*3600000).toISOString()
 return dateOnly?'截止 '+jst.slice(0,10)+'（全天 JST）':'截止 '+jst.slice(0,16).replace('T',' ')+' JST'
}
