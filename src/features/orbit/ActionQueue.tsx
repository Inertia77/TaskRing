import type {Action,OrbitData} from './orbitData'
import type {dashboardQueue} from './dashboardPhaseModel'
import {domainLabel} from './domainLabel'
import './action-queue.css'

const labels={daily:'今日必做',weekly:'本周必做',optional:'可选行动'}
export type QueueGroup=keyof typeof labels
export function ActionQueue({data,open,tab,setTab,queue}:{data:OrbitData;tab:QueueGroup|null;setTab:(value:QueueGroup|null)=>void;queue:ReturnType<typeof dashboardQueue>;open:(a:Action,optional:boolean)=>void}){
 const groups=(Object.keys(labels) as QueueGroup[])
 const entries=(group:QueueGroup)=>group==='optional'?[...queue.optional,...queue.extras]:queue[group]
 const row=(a:Action)=>{
  const game=data.games.find(g=>g.game_key===a.game)?.game_name
  const title=a.id.startsWith('daily-bundle:')?'日常任务组':a.title
  return <button key={a.id} onClick={()=>open(a,tab==='optional')}>
   <small>{game||domainLabel(a.domain)} · {a.period==='weekly'?'周常':'日常'}</small>
   <span>{title}</span>
  </button>
 }
 return <div className="or-action-queue" role="group" aria-label="待办清单">
  <div className="or-queue-counts">{groups.map(k=>{
   const n=entries(k).length
   return <button key={k} aria-expanded={tab===k} onClick={()=>setTab(tab===k?null:k)}>
    <span>{labels[k]}</span><strong>{n?'剩 '+n:'已清空'}</strong>
   </button>
  })}</div>
  {tab&&<div key={tab} className="or-queue-entries">
   {tab==='optional'&&<p>不影响必做进度。{queue.extras.length>0&&'含 '+queue.extras.length+' 项组内可选明细，不重复计入下方圆环。'}</p>}
   {entries(tab).length?entries(tab).map(row):<p>当前没有待办。</p>}
  </div>}
 </div>
}
