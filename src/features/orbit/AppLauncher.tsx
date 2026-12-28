import {useState} from 'react'
import type {Workspace} from './orbitData'
import {checkLinks,type AppLink} from './appLinks'
import './AppLauncher.css'

function Badge({app}:{app:AppLink}) {
  const [failed,setFailed] = useState(false)
  return <span aria-hidden="true">{app.icon && !failed
    ? <img loading="lazy" referrerPolicy="no-referrer" src={app.icon} alt="" onError={()=>setFailed(true)}/>
    : Array.from(app.name)[0]}</span>
}

type Props = {workspace:Workspace; disabled:boolean; save:(base:Workspace,patch:unknown)=>Promise<void>}
export function AppLauncher({workspace,disabled,save}:Props) {
  const [edit,setEdit] = useState<{base:Workspace; rows:AppLink[]}|null>(null)
  const [error,setError] = useState('')
  let apps:AppLink[]
  try { apps = checkLinks(workspace.configuration.appLinks ?? []) }
  catch { return <p role="alert">智能生态入口格式异常，已保留原配置。</p> }
  const empty = {name:'',url:'',icon:''}
  function update(rows:AppLink[]) {
    if (edit) setEdit({...edit,rows})
    setError('')
  }
  async function submit() {
    if (!edit || disabled) return
    try {
      const links = checkLinks(edit.rows)
      if (JSON.stringify(links)!==JSON.stringify(apps))
        await save(edit.base,{version:1,operations:[{type:'appLinks',links}]})
      setEdit(null)
    } catch (e) {setError(e instanceof Error ? e.message : '保存失败，请重试')}
  }
  return <section className="orbit-launch" aria-label="智能生态">
    <header><strong>智能生态</strong>{!edit && apps.length>0 && <button type="button" disabled={disabled} onClick={()=>{
      setError('')
      setEdit({base:workspace,rows:apps.length ? apps : [empty]})
    }}>管理入口</button>}</header>
    {!edit && <nav aria-label="应用入口">{apps.map(app=>
      <a key={app.url} href={app.url} target="_blank" rel="noopener noreferrer">
        <Badge key={app.icon} app={app}/><b>{app.name}</b>
      </a>)}
      <button type="button" aria-label="添加应用" disabled={disabled} onClick={()=>{
        setError('')
        setEdit({base:workspace,rows:[...apps,empty]})
      }}><span aria-hidden="true">＋</span><b>添加</b></button>
    </nav>}
    {edit && <form onSubmit={event=>{event.preventDefault();void submit()}}>
      <small>随账号同步。图标可留空，默认显示首字。请使用可信的 HTTPS 图片地址。</small>
      {edit.rows.map((row,i)=><fieldset key={i} disabled={disabled}>
        <legend>应用 {i+1}</legend>
        {(['name','url','icon'] as const).map(field=><label key={field}>
          {{name:'应用名称',url:'应用链接',icon:'图标链接（选填）'}[field]}
          <input type={field==='name'?'text':'url'} required={field!=='icon'} maxLength={field==='name'?40:2048}
            value={row[field]} onChange={event=>update(edit.rows.map((item,j)=>j===i?{...item,[field]:event.target.value}:item))}/>
        </label>)}
        <div><button type="button" disabled={!i} onClick={()=>{
          const rows=edit.rows.slice()
          rows.splice(i-1,0,...rows.splice(i,1))
          update(rows)
        }}>上移</button>
        <button type="button" onClick={()=>update(edit.rows.filter((_,j)=>i!==j))}>移除</button></div>
      </fieldset>)}
      {!edit.rows.length && <p>保存后将清空所有应用入口。</p>}
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={disabled} onClick={()=>update([...edit.rows,empty])}>＋ 添加</button>
        <button type="button" onClick={()=>setEdit(null)}>取消</button>
        <button type="submit" disabled={disabled}>保存</button></footer>
    </form>}
  </section>
}
