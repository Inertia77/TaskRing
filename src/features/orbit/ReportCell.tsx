type Count={done:number;total:number}
/** A read-only report projection with a navigation shortcut. Optional weekly "done"
 * represents processed (done + skipped); the grey-blue segment is explicitly skipped. */
export function ReportCell(label:string,x:Count,onClick:()=>void,skipped=0){
 const skip=Math.min(x.done,Math.max(0,skipped)),completed=x.done-skip,left=Math.max(0,x.total-x.done)
 const description=x.total?'已处理 '+x.done+' / '+x.total+'，剩余 '+left+(skip?'，其中不做 '+skip:''):'暂无任务'
 return <button type="button" className="or-report-cell" aria-label={label} title={label+' · '+description} data-empty={!x.total||undefined} data-clear={!!x.total&&!left||undefined} onClick={onClick}>
  <b>{x.total?x.done+'/'+x.total:'—'}</b>
  {x.total>0&&<span className="or-report-bar" role="img" aria-label={description}>
   {completed>0&&<i data-state="completed" style={{flex:completed}}/>}
   {skip>0&&<i data-state="skipped" style={{flex:skip}}/>}
   {left>0&&<i data-state="remaining" style={{flex:left}}/>}
  </span>}
  {x.total>0&&<small className="or-report-remaining">{left?'余 '+left:skip?'不做 '+skip:'已清空'}</small>}
 </button>
}
