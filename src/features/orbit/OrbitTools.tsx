import {domainLabel} from './domainLabel'
import {useRef,useState,type KeyboardEvent} from 'react'
import {createPortal} from 'react-dom'
import {validAiChatUrl,type OrbitData,type TaskDraft,type Domain,type TimeChange} from './orbitData'
import {safeTaskUrl} from './taskDetailsModel'
import {MasonryGrid} from './MasonryGrid'
import {TimeOrbit} from './TimeOrbit'
type WorkflowFields={title:string;note:string;url:string}
type Props={mode:'editor'|'resources'|'time'|'manage';data?:OrbitData;busy:boolean;taskId?:string|null;onClose?:()=>void;onSave?:(draft:TaskDraft)=>void;onEdit?:(id:string)=>void;canEditTime?:boolean;onChangeLog?:(change:TimeChange)=>Promise<void>;initialAiOnly?:boolean;createAi?:boolean;onCreateTask?:(ai?:boolean)=>void;onToggleTask?:(id:string,enabled:boolean)=>Promise<void>;canEditTasks?:boolean;resourceMode?:'links'|'ai';onResourceMode?:(mode:'links'|'ai')=>void;onWorkflowEdit?:(groupId:string,id:string,set:Partial<WorkflowFields>)=>Promise<void>}
function WorkflowIcon({category}:{category?:string}){
 const shapes=category==='游戏管理'?<><path d="M6 8h12a4 4 0 0 1 4 4l-1 5a2 2 0 0 1-3 1l-3-3H9l-3 3a2 2 0 0 1-3-1l-1-5a4 4 0 0 1 4-4Z"/><path d="M7 10v4m-2-2h4m7 0h.01m3 2h.01"/></>:category==='游戏研究与创作'?<><rect x="3" y="8" width="18" height="13" rx="2"/><path d="m3 8 17-5 1 4M7 7l3 4m4-6 3 4M3 13h18"/></>:category==='学习与知识管理'?<><path d="m2 9 10-5 10 5-10 5-10-5Zm5 3v5c3 3 7 3 10 0v-5m5-3v7"/></>:category==='生活与情报管理'?<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/><circle cx="12" cy="12" r="1"/></>:category==='系统维护'?<><path d="m10 3-1 3-3 1-3-1-1 4 3 2v3l-2 2 3 3 3-1 3 2 3-2 3 1 3-3-2-2v-3l3-2-1-4-3 1-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/></>:<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/></>
 return <svg aria-hidden="true" focusable="false" width={category?20:16} height={category?20:16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,verticalAlign:'middle',marginInlineEnd:8,opacity:.8}}>{shapes}</svg>
}
export function OrbitTools(props:Props){
  const {mode,data,busy,taskId,onClose,onSave,onEdit}=props
  const t=data?.workspace?.configuration.tasks?.find(x=>x.id===taskId)
  const [title,setTitle]=useState(t?.title||'')
  const [url,setUrl]=useState(t?.url||'')
  const [schedule,setSchedule]=useState<TaskDraft['mode']>(props.createAi?'scheduled':'daily')
  const [days,setDays]=useState([1,2,3,4,5])
  const [optional,setOptional]=useState(!!t?.optional)
  const [domain,setDomain]=useState<Domain>(props.createAi?'事务':'生活')
  const [q,setQ]=useState('')
  const [aiOnly,setAiOnly]=useState(!!props.initialAiOnly)
  const [taskStatus,setTaskStatus]=useState<'all'|'enabled'|'disabled'>('all')
  const [taskPeriod,setTaskPeriod]=useState<'all'|'daily'|'weekly'>('all')
  const [taskError,setTaskError]=useState('')
  const [taskSaving,setTaskSaving]=useState(false)
  const [prompt,setPrompt]=useState(t?.note||'')
  const [chatUrl,setChatUrl]=useState(t?.ai_chat_url||'')
  const [archiveUrl,setArchiveUrl]=useState(t?.ai_archive_url||'')
  const [copyStatus,setCopyStatus]=useState('')
  const isAi=t?.ai_enabled===true||!t&&!!props.createAi
  const validChat=!chatUrl.trim()||chatUrl.trim()===(t?.ai_chat_url||'')||validAiChatUrl(chatUrl)
  const validAi=validChat&&(!isAi||!!prompt.trim()&&(archiveUrl.trim()===(t?.ai_archive_url||'')||!archiveUrl.trim()||!!safeTaskUrl(archiveUrl)))
  if(mode==='editor')return <div className="or-modal" role="dialog" aria-modal="true" aria-label={t?'编辑任务':'新增任务'}><form className={'or-panel or-editor'+(isAi?' or-ai-editor':'')} onSubmit={e=>{e.preventDefault();if(validAi)onSave?.({title,url,mode:schedule,days,optional,domain,...(isAi?{ai:{prompt,chatUrl,archiveUrl}}:{chatUrl})})}}><div className="or-section-head"><h2>{isAi?'AI 协作配置':t?'编辑任务':'快速新增任务'}</h2><button type="button" onClick={onClose}>关闭</button></div><label>任务名称<input autoFocus value={title} maxLength={180} onChange={e=>setTitle(e.target.value)} required/></label>{!t&&<><label>周期<select value={schedule} onChange={e=>setSchedule(e.target.value as TaskDraft['mode'])}><option value="daily">每日</option><option value="scheduled">指定星期</option><option value="weekly">每周</option></select></label>{schedule==='scheduled'&&<div className="or-filters">{[1,2,3,4,5,6,0].map(d=><button key={d} type="button" aria-pressed={days.includes(d)} onClick={()=>setDays(s=>s.includes(d)?s.filter(x=>x!==d):[...s,d])}>{'日一二三四五六'[d]}</button>)}</div>}<label>领域<select value={domain} onChange={e=>setDomain(e.target.value as Domain)}><option>事务</option><option>生活</option><option value="成长">{domainLabel('成长')}</option></select></label></>}<label>链接（可选）<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label><label className="or-check"><input type="checkbox" checked={optional} disabled={isAi&&!t} onChange={e=>setOptional(e.target.checked)}/>可选任务</label>{!isAi&&<label>关联 Chat（可选）<input type="url" value={chatUrl} onChange={e=>setChatUrl(e.target.value)} placeholder="https://chatgpt.com/c/…"/><small>更换或清空链接时，原 Chat 自动进入历史。</small></label>}{isAi&&<section className="or-ai-settings" aria-label="AI 协作配置"><p className="or-muted">永久任务定义 · {t?.code||'新建'} · 保存在共享 Supabase 工作区</p><label>完整执行 Prompt<textarea className="or-field" rows={12} value={prompt} onChange={e=>{setPrompt(e.target.value);setCopyStatus('')}} required/></label><div className="or-ai-editor-actions"><small>{prompt.length.toLocaleString()} 字符</small><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(prompt);setCopyStatus('已复制完整 Prompt')}catch{setCopyStatus('复制失败，请手动选择文本')}}}>复制 Prompt</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">新建 Chat ↗</a></div>{copyStatus&&<small role="status">{copyStatus}</small>}<label>当前 Chat 链接<input type="url" value={chatUrl} onChange={e=>setChatUrl(e.target.value)} placeholder="https://chatgpt.com/c/…"/></label><small>在新 Chat 中发送完整 Prompt，再将该对话地址粘贴至此并保存。更换后原链接自动进入历史，不改变已有任务排程或完成状态。</small>{validAiChatUrl(chatUrl)&&<a href={chatUrl.trim()} target="_blank" rel="noopener noreferrer">打开当前填写的 Chat ↗</a>}<label>归档入口<input type="url" value={archiveUrl} onChange={e=>setArchiveUrl(e.target.value)} placeholder="https://www.notion.so/…"/></label><details className="or-ai-history"><summary>历史 Chat · {t?.ai_chat_history?.length||0} 条</summary>{!t?.ai_chat_history?.length?<p className="or-muted">首次更换链接后自动保留旧 Chat。</p>:t?.ai_chat_history?.filter(h=>validAiChatUrl(h.url)).map(h=><div className="or-ai-history-row" key={h.url}><a href={h.url} target="_blank" rel="noopener noreferrer">历史对话 ↗</a><small>{Number.isFinite(Date.parse(h.replaced_at))?new Date(h.replaced_at).toLocaleString('zh-CN',{timeZone:'Asia/Tokyo',hour12:false})+' JST':'历史记录'}</small><button type="button" onClick={()=>setChatUrl(h.url)}>设为当前</button></div>)}</details>{!validAi&&<p role="alert" className="or-error">请填写非空 Prompt 与有效的 ChatGPT 对话链接、归档链接。</p>}</section>}{t&&<p className="or-muted">保留原有任务 ID、周期及历史完成键。{isAi?'AI 配置独立保存，不启动 ChatGPT 或改变完成记录。':'仅修改标题、链接和可选属性。'}</p>}<button type="submit" disabled={busy||!validAi||!title.trim()||!t&&schedule==='scheduled'&&!days.length||!!url&&!/^https?:\/\//i.test(url)}>{busy?'保存中…':'保存任务'}</button></form></div>
  if(mode==='manage')return <><div className="or-section-head"><h2>{aiOnly?'AI 协作定义':'共享任务定义'}</h2><button disabled={!props.canEditTasks||busy} onClick={()=>props.onCreateTask?.(aiOnly)}>{aiOnly?'＋ 新增 AI 协作':'＋ 新增循环任务'}</button></div>{taskError&&<p role="alert" className="or-error">{taskError}</p>}<div className="or-filters" role="group" aria-label="任务定义筛选"><button type="button" aria-pressed={!aiOnly} onClick={()=>setAiOnly(false)}>个人循环</button><button type="button" aria-pressed={aiOnly} onClick={()=>setAiOnly(true)}>AI 协作 · {data?.workspace?.configuration.tasks?.filter(t=>t.ai_enabled===true).length||0}</button></div><input className="or-field" value={q} onChange={e=>setQ(e.target.value)} placeholder="搜索任务名称" aria-label="搜索任务定义"/><div className="or-control-task-filters"><label>状态<select value={taskStatus} onChange={e=>setTaskStatus(e.target.value as typeof taskStatus)}><option value="all">全部</option><option value="enabled">启用</option><option value="disabled">停用</option></select></label><label>周期<select value={taskPeriod} onChange={e=>setTaskPeriod(e.target.value as typeof taskPeriod)}><option value="all">全部</option><option value="daily">日常 / 指定星期</option><option value="weekly">周常</option></select></label></div>{!data?.workspace&&<p className="or-muted">登录后可查看真实配置。</p>}{data?.workspace?.configuration.tasks?.filter(t=>(aiOnly?t.ai_enabled===true:t.ai_enabled!==true)&&(taskStatus==='all'||(taskStatus==='enabled'?t.enabled!==false:t.enabled===false))&&(taskPeriod==='all'||(taskPeriod==='weekly'?t.plan_mode==='weekly':t.plan_mode!=='weekly'))&&[t.title,t.code].join(' ').toLowerCase().includes(q.toLowerCase())).map(t=><div key={t.id} className="or-panel or-management-row"><span><strong>{t.title}</strong><small>{t.ai_enabled?'AI 协作 · ':''}{t.plan_mode==='weekly'?'周常':t.plan_mode==='scheduled'?'指定星期':'日常'} · {t.enabled===false?'已停用':t.optional?'可选':'常规'}</small></span><button onClick={()=>onEdit?.(t.id)} disabled={busy||!props.canEditTasks}>{t.ai_enabled?'AI 配置':'编辑'}</button>{props.onToggleTask&&<button disabled={busy||taskSaving||!props.canEditTasks} onClick={async()=>{setTaskSaving(true);setTaskError('');try{await props.onToggleTask!(t.id,t.enabled===false)}catch(e){setTaskError(e instanceof Error?e.message:'保存未确认，请刷新')}finally{setTaskSaving(false)}}}>{t.enabled===false?'启用':'停用'}</button>}</div>)}{data?.workspace&&<button onClick={()=>{const blob=new Blob([JSON.stringify(data.workspace?.configuration,null,2)],{type:'application/json'});const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download='taskring-config-'+data.date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)}}>导出当前配置 JSON</button>}<p className="or-muted">增量 JSON 修改可在配置工作台完成；完整备份恢复暂保留 Classic。</p></>
  if(mode==='resources')return <ResourceLibrary data={data} mode={props.resourceMode} onMode={props.onResourceMode} onWorkflowEdit={props.onWorkflowEdit}/>
  return <div className="or-time-details"><TimeOrbit data={data} busy={busy} canEdit={props.canEditTime} onChangeLog={props.onChangeLog}/></div>
}

/** Whole-row links keep the complete title and note readable without redundant open buttons. */
const resourcePreviewSize=6
const resourceFullGroupLimit=10
type ResourceItem=NonNullable<NonNullable<NonNullable<OrbitData['refs']>[number]['items']>[number]>
export function ResourceLibrary({data,mode,onMode,onWorkflowEdit}:{data?:OrbitData;mode?:'links'|'ai';onMode?:(mode:'links'|'ai')=>void;onWorkflowEdit?:(groupId:string,id:string,set:Partial<WorkflowFields>)=>Promise<void>}){
 const [localMode,setLocalMode]=useState<'links'|'ai'>('links')
 const tab=mode??localMode
 const [copied,setCopied]=useState('')
 const [edit,setEdit]=useState<{groupId:string;id:string;title:string;note:string;url:string;original:WorkflowFields;revision?:number}|null>(null)
 const [editBusy,setEditBusy]=useState(false)
 const [editError,setEditError]=useState('')
 const [query,setQuery]=useState('')
 const [detail,setDetail]=useState<{title:string;note?:string;url?:string;archive?:string;workflow?:boolean}|null>(null)
 const [resourceCopy,setResourceCopy]=useState('')
 const [collapsed,setCollapsed]=useState<Record<string,boolean>>({})
 const [activeGroup,setActiveGroup]=useState<string|null>(null)
 const [groupQuery,setGroupQuery]=useState('')
 const opener=useRef<HTMLButtonElement|null>(null)
 const closeGroup=()=>{setActiveGroup(null);setGroupQuery('');opener.current?.focus()}
 const closeDetail=()=>{setDetail(null);setResourceCopy('')}
 const term=query.trim().toLowerCase()
 const allGroups=(data?.refs||[]).filter(g=>g.enabled!==false)
 const isWorkflow=(i:ResourceItem)=>i.id.startsWith('ref-ai-')
 const workflows=allGroups.flatMap(g=>(g.items||[]).filter(i=>i.enabled!==false&&isWorkflow(i)))
 const links=allGroups.map(g=>({...g,items:(g.items||[]).filter(i=>i.enabled!==false&&!isWorkflow(i))})).filter(g=>g.items.length)
 const groups=links.map(g=>({...g,items:g.items.filter(i=>[g.title,i.title,i.note].join(' ').toLowerCase().includes(term))})).filter(g=>g.items.length)
 const workflowTask=(i:ResourceItem)=>data?.workspace?.configuration.tasks?.find(t=>'ref-ai-'+t.id===i.id)
 const gameWorkflowIds=new Set(['ref-ai-custom-20261028-001','ref-ai-ai-workflow-g01','ref-ai-ai-workflow-g02','ref-ai-manual-2'])
 const gameWorkflows=workflows.filter(i=>gameWorkflowIds.has(i.id)||/游戏数据库|公告导入|官方排期|兑换码/.test(i.title))
 const remainingWorkflows=workflows.filter(i=>!gameWorkflows.includes(i))
 const workflowGroups=[{title:'游戏管理',items:gameWorkflows},{title:'游戏研究与创作',items:remainingWorkflows.filter(i=>/剧情|视频选题/.test(i.title))},{title:'学习与知识管理',items:remainingWorkflows.filter(i=>/学习|Study/i.test(i.title))},{title:'系统维护',items:remainingWorkflows.filter(i=>/SQL|资料链接|项目文档/.test(i.title))}]
 const other=workflows.filter(i=>!workflowGroups.some(g=>g.items.includes(i)))
 const aiGroups=[...workflowGroups.slice(0,3),{title:'生活与情报管理',items:other},workflowGroups[3]].map(g=>({...g,items:g.items.filter(i=>[g.title,i.title,i.note].join(' ').toLowerCase().includes(term))})).filter(g=>g.items.length)
 const [aiCollapsed,setAiCollapsed]=useState<Record<string,boolean>>({})
 const aiAllExpanded=aiGroups.length>0&&aiGroups.every(g=>aiCollapsed[g.title]===false)
 const aiAllCollapsed=aiGroups.length>0&&aiGroups.every(g=>aiCollapsed[g.title]!==false)
 const setAiAll=(close:boolean)=>setAiCollapsed(old=>({...old,...Object.fromEntries(aiGroups.map(g=>[g.title,close]))}))
 const switchTab=(v:'links'|'ai')=>{setLocalMode(v);onMode?.(v);setQuery('');setActiveGroup(null);setCopied('')}
 const showWorkflow=(i:ResourceItem)=>{const t=workflowTask(i);setResourceCopy('');setDetail({title:i.title,note:i.note||t?.note||'',url:safeTaskUrl(i.url||'')||undefined,archive:t?.ai_archive_url,workflow:true})}
 const selected=groups.find(g=>g.id===activeGroup)
 const groupTerm=groupQuery.trim().toLowerCase()
 const groupItems=selected?.items.filter(i=>[selected.title,i.title,i.note].join(' ').toLowerCase().includes(groupTerm))||[]
 const count=groups.reduce((sum,g)=>sum+g.items.length,0)
 const allExpanded=groups.length>0&&groups.every(g=>collapsed[g.id]===false)
 const allCollapsed=groups.length>0&&groups.every(g=>collapsed[g.id]!==false)
 const setAll=(close:boolean)=>setCollapsed(old=>({...old,...Object.fromEntries(groups.map(g=>[g.id,close]))}))
 const renderItem=(i:ResourceItem)=>{
  const href=safeTaskUrl(i.url||'')
  if(i.id.startsWith('ref-ai-')){
   const task=data?.workspace?.configuration.tasks?.find(t=>'ref-ai-'+t.id===i.id)
   const note=i.note||task?.note||''
   return <div className="or-resource-tile" key={i.id}><button type="button" className="or-resource-item or-resource-static" onClick={()=>{setResourceCopy('');setDetail({title:i.title,note,url:href||undefined,archive:task?.ai_archive_url,workflow:true})}}><span className="or-resource-label"><strong>{i.title}</strong><small>查看 / 复制 Prompt</small></span><span className="or-resource-arrow" aria-hidden="true">›</span></button></div>
  }
  const body=<><span className="or-resource-label"><strong>{i.title}</strong>{i.note&&<small>{i.note}</small>}</span><span className="or-resource-arrow" aria-hidden="true">{href?'↗':'·'}</span></>
  return <div className="or-resource-tile" key={i.id}>{href?<a className="or-resource-item" href={href} title={[i.title,i.note].filter(Boolean).join("\n")} target="_blank" rel="noopener noreferrer">{body}</a>:<button type="button" className="or-resource-item or-resource-static" title={i.title} onClick={()=>setDetail({title:i.title,note:i.note})}>{body}</button>}</div>
 }
 const handleGroupKey=(e:KeyboardEvent<HTMLElement>)=>{
  if(e.key==='Escape'){e.preventDefault();closeGroup();return}
  if(e.key!=='Tab')return
  const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled])'))
  const first=nodes[0],last=nodes[nodes.length-1]
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
 }
 const portalTarget=typeof document!=='undefined'?(document.querySelector('.or-app')||document.body):null
 return <section className="or-resource-library" aria-label="资料目录">
  <div className="or-resource-tabs" role="group" aria-label="资源类型"><button aria-pressed={tab==='links'} onClick={()=>switchTab('links')}><strong>链接资料库</strong><small>{links.length} 类 · {links.reduce((n,g)=>n+g.items.length,0)} 项</small></button><button aria-pressed={tab==='ai'} onClick={()=>switchTab('ai')}><strong>AI 协作中心</strong><small>{workflows.length} 项工作流</small></button></div><div className="or-resource-search"><input className="or-field" type="search" value={query} onChange={e=>{setQuery(e.target.value);setActiveGroup(null);setGroupQuery('')}} placeholder={tab==='ai'?'搜索工作流、Prompt':'搜索资料、分类、备注'} aria-label="搜索资料"/>{tab==='ai'&&<div className="or-resource-controls"><span aria-live="polite">{aiGroups.length} 类 · {aiGroups.reduce((n,g)=>n+g.items.length,0)} 项</span><div className="or-resource-bulk" role="group" aria-label="工作流分类批量操作"><button type="button" disabled={!!term||!aiGroups.length||aiAllExpanded} onClick={()=>setAiAll(false)}>⊞ 全部展开</button><button type="button" disabled={!!term||!aiGroups.length||aiAllCollapsed} onClick={()=>setAiAll(true)}>⊟ 全部收起</button></div></div>}{tab==='links'&&<div className="or-resource-controls"><span aria-live="polite">{groups.length} 类 · {count} 项</span><div className="or-resource-bulk" role="group" aria-label="资料分类批量操作"><button type="button" disabled={!!term||!groups.length||allExpanded} onClick={()=>setAll(false)}><span aria-hidden="true">⊞</span> 全部展开</button><button type="button" disabled={!!term||!groups.length||allCollapsed} onClick={()=>setAll(true)}><span aria-hidden="true">⊟</span> 全部收起</button></div></div>}</div>{tab==='links'&&<>{term&&<small className="or-resource-search-hint">搜索结果自动展开；清除搜索后恢复原折叠状态。</small>}
  {!groups.length&&<p className="or-panel or-muted">{term?'没有匹配资料':data?'暂无资料':'正在读取资料'}</p>}
  <MasonryGrid className="or-resource-grid">{groups.map(g=>{
   const open=!!term||collapsed[g.id]===false
   const large=g.items.length>resourceFullGroupLimit
   return <section className="or-panel or-resource-card" key={g.id}>
    <h2><button className="or-resource-heading" aria-expanded={open} aria-disabled={!!term} onClick={()=>{if(!term)setCollapsed(old=>({...old,[g.id]:open}))}}><span>{g.title}</span><small>{g.items.length}</small><span aria-hidden="true">{open?'▾':'▸'}</span></button></h2>
    {open&&<><div className="or-resource-items">{(large?g.items.slice(0,resourcePreviewSize):g.items).map(renderItem)}</div>{large&&<button type="button" className="or-resource-view-all" aria-label={g.title+' 查看全部 '+g.items.length+' 项'} onClick={e=>{opener.current=e.currentTarget;setGroupQuery('');setActiveGroup(g.id)}}><span>查看全部 {g.items.length} 项</span><span aria-hidden="true">↗</span></button>}</>}
   </section>
  })}</MasonryGrid></>}{tab==='ai'&&<div className="or-workflow-groups">{term&&<small className="or-resource-search-hint">搜索结果自动展开；清除搜索后恢复原折叠状态。</small>}{aiGroups.map(g=>{const open=!!term||aiCollapsed[g.title]===false;return <section className="or-panel or-resource-card" key={g.title}><h2><button type="button" className="or-resource-heading" aria-expanded={open} aria-disabled={!!term} onClick={()=>{if(!term)setAiCollapsed(old=>({...old,[g.title]:open}))}}><span><WorkflowIcon category={g.title}/>{g.title}</span><small>{g.items.length} 项</small><span aria-hidden="true">{open?'▾':'▸'}</span></button></h2>{open&&<div className="or-workflow-grid">{g.items.map(i=>{const t=workflowTask(i),note=i.note||t?.note||'',href=safeTaskUrl(i.url||'');return <article className="or-panel or-workflow-card" key={i.id}><small>{'按需执行 · AI WORKFLOW'}</small><h3><WorkflowIcon/>{i.title}</h3><div className="or-workflow-actions"><button onClick={()=>showWorkflow(i)}>查看 Prompt</button><button onClick={async()=>{try{await navigator.clipboard.writeText(note);setCopied(i.id)}catch{showWorkflow(i);setResourceCopy('复制失败，请手动选择文本')}}}>{copied===i.id?'已复制':'复制 Prompt'}</button>{href&&<a href={href} target="_blank" rel="noopener noreferrer">打开 Chat ↗</a>}{onWorkflowEdit&&<button onClick={()=>{const group=allGroups.find(g=>g.items?.some(x=>x.id===i.id));if(group){setEditError('');setEdit({groupId:group.id,id:i.id,title:i.title,note,url:i.url||'',original:{title:i.title,note,url:i.url||''},revision:data?.workspace?.config_revision})}}}>编辑指令</button>}</div></article>})}</div>}</section>})}{!aiGroups.length&&<p className="or-muted">没有匹配工作流</p>}</div>}
  {selected&&portalTarget&&createPortal(<div className="or-modal or-resource-browser-overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)closeGroup()}}><section className="or-panel or-editor or-resource-browser" role="dialog" aria-modal="true" aria-label={selected.title+' 全部资料'} onKeyDown={handleGroupKey}><div className="or-section-head"><div><h2>{selected.title}</h2><small>{selected.items.length} 项资料</small></div><button type="button" onClick={closeGroup}>关闭</button></div><input autoFocus className="or-field" type="search" value={groupQuery} onChange={e=>setGroupQuery(e.target.value)} placeholder="在此分组内搜索" aria-label="搜索当前分组"/><div className="or-resource-browser-scroll"><div className="or-resource-items">{groupItems.map(renderItem)}</div>{!groupItems.length&&<p className="or-muted">没有匹配资料</p>}</div><small aria-live="polite">显示 {groupItems.length} / {selected.items.length} 项</small></section></div>,portalTarget)}
  {edit&&portalTarget&&createPortal(<div className="or-modal"><section className="or-panel or-editor" role="dialog" aria-modal="true" aria-label="编辑指令"><h2>编辑指令</h2><label>名称<input className="or-field" disabled={editBusy} value={edit.title} onChange={e=>setEdit({...edit,title:e.target.value})}/></label><label>Prompt<textarea className="or-field" rows={14} disabled={editBusy} value={edit.note} onChange={e=>setEdit({...edit,note:e.target.value})}/></label><label>Chat 链接<input className="or-field" disabled={editBusy} value={edit.url} onChange={e=>setEdit({...edit,url:e.target.value})}/></label>{editError&&<p role="alert">{editError}</p>}<div className="or-workflow-actions"><button disabled={editBusy} onClick={()=>setEdit(null)}>取消</button><button disabled={editBusy||!edit.title.trim()||!edit.note.trim()} onClick={async()=>{setEditBusy(true);setEditError('');try{
    if(!onWorkflowEdit)throw new Error('工作区暂时不可写，请联网后重试')
    if(edit.revision!==data?.workspace?.config_revision)throw new Error('配置已更新，请重新打开编辑窗口')
    const changes:Partial<WorkflowFields>={}
    if(edit.title!==edit.original.title)changes.title=edit.title.trim()
    if(edit.note!==edit.original.note)changes.note=edit.note
    if(edit.url!==edit.original.url)changes.url=edit.url.trim()
    if(Object.keys(changes).length)await onWorkflowEdit(edit.groupId,edit.id,changes)
    setEdit(null)
   }catch(error){
    setEditError(error && typeof error==='object' && 'message' in error && typeof error.message==='string' ? error.message : '保存未确认，请刷新核对后重试')
   }finally{setEditBusy(false)}}}>保存指令</button></div></section></div>,portalTarget)}
  {detail&&portalTarget&&createPortal(<div className="or-modal or-task-detail-modal" role="presentation" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();closeDetail()}}}><section className="or-panel or-editor or-task-detail-dialog" role="dialog" aria-modal="true" aria-label={'资料详情：'+detail.title}><div className="or-section-head"><h2>{detail.title}</h2><button autoFocus type="button" onClick={closeDetail}>关闭</button></div>{detail.workflow&&<div className="or-ai-editor-actions" style={{display:'flex',flexWrap:'wrap',gap:8}}><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(detail.note||'');setResourceCopy('已复制完整 Prompt')}catch{setResourceCopy('复制失败，请手动选择下方文本')}}}>复制 Prompt</button>{detail.url&&<a href={detail.url} target="_blank" rel="noopener noreferrer">打开 Chat ↗</a>}{safeTaskUrl(detail.archive||'')&&<a href={detail.archive} target="_blank" rel="noopener noreferrer">归档 ↗</a>}</div>}{resourceCopy&&<small role="status">{resourceCopy}</small>}{detail.note?<div className="or-note-text" style={detail.workflow?{whiteSpace:'pre-wrap',overflowWrap:'anywhere',userSelect:'text',maxHeight:'55dvh',overflowY:'auto'}:undefined}>{detail.note}</div>:<p className="or-muted">暂无链接或备注。</p>}</section></div>,portalTarget)}
 </section>
}
