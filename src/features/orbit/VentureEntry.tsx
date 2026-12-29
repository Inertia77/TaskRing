import {useRef,useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {appendOrbitTime,businessDate,changeOrbitTime,loadOrbit,type TimeDraft,type TimeLog} from './orbitData'
import type {VentureKind} from './developmentModel'
import './venture-entry.css'

const jstMinute=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,16)

export function VentureEntry({uid,kind,online}:{uid:string;kind:VentureKind;online:boolean}){
 const creator=kind==='creator',label=creator?'创作':'经济'
 const [end,setEnd]=useState(jstMinute)
 const [minutes,setMinutes]=useState('')
 const [detail,setDetail]=useState('')
 const [result,setResult]=useState(false)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const retry=useRef<TimeDraft|null>(null)
 const query=useQuery({queryKey:['orbit-preview',uid],queryFn:()=>loadOrbit(uid),enabled:online,staleTime:0,refetchInterval:60000,retry:false})
 const progress=query.data?.development
 const seconds=creator?progress?.creatorSeconds:progress?.economySeconds
 const done=creator?progress?.creatorToday:progress?.economyToday
 const ready=online&&!!progress&&!query.isError&&!busy
 const logs=(query.data?.logs??[]).filter(l=>l.category===kind&&l.status==='completed'&&businessDate(Date.parse(l.ended_at))===query.data?.date)
 async function save(){
  if(!ready)return
  const stop=Date.parse(end+':00+09:00'),start=stop-Number(minutes)*60000
  const outcome=result&&progress.policy.allowResult
  const text=detail.trim()
  if(!Number.isFinite(stop)||stop>Date.now()||!Number.isInteger(Number(minutes))||Number(minutes)<1||Number(minutes)>1440||text.length<(outcome?4:1)){
   setMessage('请核对结束时间、实际分钟和内容。成果至少填写四个字符。');return
  }
  const title=label+(outcome?'成果':'推进')+'｜'+text
  if(query.data?.logs?.some(l=>l.category===kind&&l.status==='completed'&&Date.parse(l.started_at)===start&&Date.parse(l.ended_at)===stop)){
   setMessage('同领域已有相同时段，请在 TaskRing 核对。');return
  }
  const old=retry.current
  const draft:TimeDraft=old&&old.title===title&&old.start===start&&old.end===stop?old:
    {id:'venture-'+crypto.randomUUID(),title,category:kind,start,end:stop,source:'manual'}
  retry.current=draft
  setBusy(true);setMessage('保存中…')
  try{
   await appendOrbitTime(uid,draft)
   retry.current=null;setDetail('');setMinutes('');setResult(false);setEnd(jstMinute())
   setMessage('已记入 '+businessDate(stop)+' 的事业进度。')
   await query.refetch()
  }catch{setMessage('保存未确认，请先刷新核对。')}
  finally{setBusy(false)}
 }
 async function undo(log:TimeLog){
  if(!ready||!window.confirm('从 TaskRing 撤销这条记录？'))return
  setBusy(true)
  try{
   await changeOrbitTime(uid,{original:log,deletedAt:new Date().toISOString()})
   setMessage('已撤销。');await query.refetch()
  }catch{setMessage('撤销未确认，请刷新核对。')}
  finally{setBusy(false)}
 }
 return <main className="venture-entry" data-kind={kind}>
  <header><strong>{label}推进</strong><span>{progress?Math.floor((seconds??0)/60)+' 分钟 · '+(done?'今日已达成':'今日累计'):'TaskRing'}</span></header>
  <form onSubmit={e=>{e.preventDefault();void save()}}>
   <fieldset disabled={!ready}>
    <label>{label}内容<input required maxLength={150} value={detail} onChange={e=>setDetail(e.target.value)} placeholder={creator?'例如，完成视频脚本初稿':'例如，验证副业报价方案'}/></label>
    <div><label>结束时间 · JST<input type="datetime-local" required value={end} onChange={e=>setEnd(e.target.value)}/></label>
    <label>实际分钟<input type="number" min="1" max="1440" required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label></div>
    {progress?.policy.allowResult&&<label><input type="checkbox" checked={result} onChange={e=>setResult(e.target.checked)}/> 已取得实质成果</label>}
    <button type="submit">记入 TaskRing</button>
   </fieldset>
  </form>
  <small>每日 04:00 换日。仅提交本表内容，两个领域同日合计一个推进日。</small>
  <p role="status">{!online?'离线，暂不能记录。':query.isError?'读取失败，请刷新。':message}</p>
  {logs.filter(l=>l.id.startsWith('venture-')).map(l=><div key={l.id}>{l.title} · {l.duration_minutes} 分钟 <button disabled={!ready} onClick={()=>void undo(l)}>撤销</button></div>)}
  <button disabled={busy} onClick={()=>void query.refetch()}>刷新进度</button>
 </main>
}
