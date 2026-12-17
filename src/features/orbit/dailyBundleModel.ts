import type {Action} from './orbitData'
export type DailyBundle={key:string;game:string;optional:boolean;items:Action[]}
const isGameDaily=(a:Action)=>a.domain==='游戏'&&a.period==='daily'&&!!a.game
/** A lane describes the detail's importance, independent of its game's orbit. */
export const importantDaily=(a:Action)=>a.lane==='must'||(a.lane===undefined&&!a.optional)
export function dailyBundles(rows:Action[]):DailyBundle[]{
 const groups=new Map<string,DailyBundle>()
 for(const a of rows){if(!isGameDaily(a)||!a.game)continue
  // Onmyoji alone retains the promoted maintenance specialty beside its free routine.
  const key=a.game==='onmyoji'&&a.tier===3?a.game+':'+(a.optional?'free':'required'):a.game+':daily'
  const group=groups.get(key)??{key,game:a.game,optional:true,items:[]}
  group.items.push(a);group.optional=group.optional&&a.optional;groups.set(key,group)
 }
 return [...groups.values()]
}
/** Route whole daily cards to one orbit without changing catalog lanes, keys or execution history. */
export function routeDailyActions(rows:Action[]):Action[]{
 const membership=new Map(dailyBundles(rows).flatMap(g=>g.items.map(a=>[a.id,g.optional] as const)))
 return rows.map(a=>{const optional=membership.get(a.id);if(optional===undefined)return a
  return {...a,lane:a.lane??(a.optional?'optional':'must'),optional,required:!optional}
 })
}
/** Only important details gate the card. If there are no important details, an explicitly
 * completed all-optional card records those voluntary details. Never auto-complete an empty gate. */
export function bundleTargets(g:DailyBundle){
 const important=g.items.filter(importantDaily)
 return important.length?important:g.items
}
export const bundleComplete=(g:DailyBundle)=>bundleTargets(g).every(a=>a.done)
export const bundleSkipped=(g:DailyBundle)=>g.optional&&bundleTargets(g).every(a=>a.skipped)
export const bundleChanges=(g:DailyBundle,value:boolean)=>bundleTargets(g).filter(a=>a.done!==value)
export function matchingDailyRows(rows:Action[],matches:(a:Action)=>boolean){return dailyBundles(rows).filter(g=>g.items.some(matches)).flatMap(g=>g.items)}

/** Read-only statistical projection. Never use these synthetic units for writes. */
export function countingUnits(rows:Action[]):Action[]{
 const groups=dailyBundles(rows)
 const regular=rows.filter(a=>!isGameDaily(a))
 return [...regular,...groups.map(g=>({...bundleTargets(g)[0],id:'daily-bundle:'+g.key,optional:g.optional,required:!g.optional,done:bundleComplete(g),skipped:bundleSkipped(g)}))]
}
