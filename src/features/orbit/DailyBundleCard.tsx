import {useState} from 'react'
import type {Action} from './orbitData'
import {GuardedCheck} from './GuardedCheck'
import {actionLinks} from './taskDetailsModel'
import {bundleChanges,bundleComplete,bundleSkipped,bundleTargets,importantDaily,type DailyBundle} from './dailyBundleModel'
export function DailyBundleCard({group,name,canAct,apply,onSkip,forceExpanded=false}:{group:DailyBundle;name:string;canAct:(a:Action)=>boolean;apply:(rows:Action[],value:boolean)=>void;onSkip?:(rows:Action[],skip:boolean)=>void;forceExpanded?:boolean}){
 const [expanded,setExpanded]=useState<boolean|null>(null)
 const targets=bundleTargets(group),done=bundleComplete(group),count=targets.filter(a=>a.done).length,changes=bundleChanges(group,!done)
 const skipped=bundleSkipped(group)
 const specialty=group.game==='onmyoji'&&!group.optional&&group.items[0].tier===3
 const label=specialty?'专项日常':group.optional?'自由日常':'必要日常'
 const title=name+' · '+label
 const open=expanded??forceExpanded
 const important=group.items.filter(importantDaily),optional=group.items.filter(a=>!importantDaily(a))
 const details=(items:Action[],label:string)=>items.length>0&&<section className="or-bundle-detail-group"><small className="or-task-meta"><strong>{label}</strong> · {items.length} 项</small>{items.map(a=><article key={a.id} className="or-bundle-item"><div><span aria-label={a.done?'已完成':importantDaily(a)?'未完成':'按需'}>{a.done?'✓':importantDaily(a)?'○':'·'}</span><strong>{a.title}</strong></div>{a.note&&<p>{a.note}</p>}{actionLinks(a).length>0&&<div className="or-bundle-links">{actionLinks(a).map(l=><a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>)}</div>}</article>)}</section>
 return <div className="or-task-wrap or-daily-bundle" data-priority={done?'done':group.optional?'optional':group.items[0].tier===1?'must':'regular'} data-done={done||undefined} data-skipped={skipped||undefined}>
 <div className="or-daily-bundle-main"><GuardedCheck label={title} checked={done} disabled={!changes.length||!changes.every(canAct)} onChange={value=>apply(bundleChanges(group,value),value)}/><span className="or-task-copy"><strong>{label}</strong><small className="or-task-meta">{skipped?'今日不做 · ':''}{count}/{targets.length} {important.length?(group.optional?'重要':'必做'):'可选'} · {optional.length} 项可选明细</small></span><button className="or-bundle-disclosure" aria-label={(open?'收起':'展开')+title+'明细'} aria-expanded={open} onClick={()=>setExpanded(!open)}>{open?'收起':'明细'} {open?'⌃':'⌄'}</button></div>
 {group.optional&&onSkip&&<label style={{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:8,padding:'6px 12px',fontSize:12}}><input type="checkbox" aria-label={name+' 今日不做'} checked={skipped} disabled={!targets.every(canAct)||done} onChange={e=>onSkip(targets,e.target.checked)}/>今日不做</label>}
 {open&&<div className="or-bundle-items">{details(important,group.optional?'重要 · 建议优先':'必做 · 完成条件')}{details(optional,'可选 · 按需进行')}<small className="or-bundle-explain">{important.length?'勾选主任务只记录重要明细，未做的可选明细不会被自动完成。':'本组仅含可选事项，按意愿完成后勾选。'} 原有记录与刷新周期保留。</small></div>}
 </div>
}
