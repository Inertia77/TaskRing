// Existing storage codes remain stable; new options extend the ledger, not its historic records.
export const timeCategoryGroups=[
 {label:'生命维护',items:[{key:'body',label:'运动・身体健康',color:'#9cd69b'},{key:'life',label:'生活事务',color:'#9ca9c2'}]},
 {label:'学习成长',items:[{key:'language',label:'语言与音乐',color:'#b6a0ef'},{key:'science',label:'数学・自然科学',color:'#70d1bd'},{key:'it_ai',label:'IT・AI 学习',color:'#8cc1ef'},{key:'humanities',label:'人文・社会科学',color:'#bdaddf'}]},
 {label:'事业推进',items:[{key:'creator',label:'创作事业',color:'#dd97a7'},{key:'economy',label:'经济战略',color:'#e3ac86'}]},
 {label:'游戏星域',items:[{key:'game',label:'游戏体验',color:'#eac47d'}]},
 {label:'其他时间投入',items:[{key:'work',label:'本职工作',color:'#8da9d4'},{key:'systems',label:'个人系统建设・维护',color:'#77b9c2'},{key:'leisure',label:'休闲・社交',color:'#a9a6be'}]}
] as const
export const TIME_CATEGORIES=timeCategoryGroups.flatMap(g=>g.items.map(i=>i.key))
export const timeLabels:Record<string,string>=Object.fromEntries(timeCategoryGroups.flatMap(g=>g.items.map(i=>[i.key,i.label])))
export const timeColors:Record<string,string>=Object.fromEntries(timeCategoryGroups.flatMap(g=>g.items.map(i=>[i.key,i.color])))
