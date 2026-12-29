import {countingUnits,dailyBundles} from './dailyBundleModel'
import type {Action,OrbitData} from './orbitData'
import {actionableLimited,limitedGroup,executionStats,processedStats,dueSoonActions} from './orbitStats'
import {isSettled} from './limitedOutcome'
export const inDashboard=(a:Action)=>!a.aiCollab&&(a.domain!=='游戏'||(a.tier!==undefined&&a.tier>=1&&a.tier<=4))
export function phaseProgress(rows:Action[],optional:boolean,now:number){
 const scope=rows.filter(a=>inDashboard(a)&&(a.period==='limited'||a.optional)===optional)
 const regular=scope.filter(a=>a.period!=='limited')
 const daily=(optional?processedStats:executionStats)(regular.filter(a=>a.period==='daily'||a.period==='sequence'))
 const weekly=(optional?processedStats:executionStats)(regular.filter(a=>a.period==='weekly'))
 const pending=scope.filter(a=>a.period==='limited'&&!isSettled(a))
 const ready=pending.filter(a=>actionableLimited(a,now))
 return {daily,weekly,limited:{ready:ready.length,waiting:pending.filter(a=>limitedGroup(a,now)==='blocked').length},dueSoon:dueSoonActions(pending,now)}
}
export function dashboardDecision(data:OrbitData,now:number){
 const required=data.actions.filter(a=>a.required&&!a.optional&&inDashboard(a)&&(a.period==='daily'||a.period==='sequence'))
 const personal=required.filter(a=>a.domain!=='游戏'&&!a.done&&(a.period==='daily'||a.period==='sequence')).length
 const gameDaily=executionStats(required.filter(a=>a.domain==='游戏'))
 const games=gameDaily.total-gameDaily.done
 const necessary=phaseProgress(data.actions,false,now)
 const weekClosing=new Date(data.date+'T00:00:00Z').getUTCDay()===0
 const personalWeekly=phaseProgress(data.actions.filter(a=>a.domain!=='游戏'),false,now).weekly
 const gameWeekly=phaseProgress(data.actions.filter(a=>a.domain==='游戏'),false,now).weekly
 const kind=personal?'personal':games?'games':weekClosing&&personalWeekly.done<personalWeekly.total?'weekly-personal':weekClosing&&gameWeekly.done<gameWeekly.total?'weekly-games':'clear'
 return {personal,games,necessary,weekClosing,kind} as const
}

/** Count each daily bundle once. Keep optional details within required games discoverable. */
export function dashboardQueue(actions:Action[]){
 const regular=actions.filter(a=>inDashboard(a)&&a.period!=='limited')
 const units=countingUnits(regular)
 const daily=units.filter(a=>!a.optional&&a.period!=='weekly'&&!a.done)
 const weekly=units.filter(a=>!a.optional&&a.period==='weekly'&&!a.done)
 const optional=units.filter(a=>a.optional&&!isSettled(a))
 const extras=dailyBundles(regular).filter(b=>!b.optional).flatMap(b=>b.items.filter(a=>a.lane==='optional'&&!isSettled(a)))
 return {daily,weekly,optional,extras}
}
