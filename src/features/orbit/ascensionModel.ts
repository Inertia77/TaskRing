import {capturePrimaryWeights,primaryWeightsForDate,weightedFraction} from './primaryWeightModel'
import type {OrbitData} from './orbitData'
import {businessDate} from './orbitData'
import {inDashboard} from './dashboardPhaseModel'
import {executionStats} from './orbitStats'
export type OrbitRank='A'|'A+'|'S'|'S+'|'voyaging'
export const rankInfo:Record<OrbitRank,{label:string;color:string}>={
 voyaging:{label:'航行中',color:'#90a9c2'},
 A:{label:'星轨归位',color:'#70dbc9'},
 'A+':{label:'星辉加护',color:'#84bce9'},
 S:{label:'星域共鸣',color:'#b4a0f6'},
 'S+':{label:'群星加冕',color:'#f5d68f'}
}
export function ascensionProgress(data:OrbitData){
 const rows=data.actions.filter(a=>inDashboard(a)&&a.domain!=='游戏')
 const daily=rows.filter(a=>a.period==='daily'||a.period==='sequence')
 const required=daily.filter(a=>a.required&&!a.optional)
 const primary=executionStats(required)
 const policy=data.primaryWeightPolicy??primaryWeightsForDate(data.date,data.workspace?.configuration.primaryWeightPolicies)
 const weightedPrimary=policy?capturePrimaryWeights(required,policy):undefined
 const primaryRatio=weightedPrimary?weightedFraction(weightedPrimary):primary.total?primary.done/primary.total:null
 const free=executionStats(daily.filter(a=>a.optional))
 // Game rewards are independent of personal ranks.
 const starlight=0
 const aligned=primary.total>0&&primary.done===primary.total
 const explored=free.total>0&&free.done===free.total
 const rank:OrbitRank=!aligned?'voyaging':explored?'S':'A'
 return {rank,primary,free,starlight,weightedPrimary,primaryRatio}
}
