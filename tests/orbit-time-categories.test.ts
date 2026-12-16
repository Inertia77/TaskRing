import {describe,it,expect} from 'vitest'
import {TIME_CATEGORIES,timeCategoryGroups,timeLabels,timeColors} from '../src/features/orbit/timeCategories'
import {buildTimeLog} from '../src/features/orbit/orbitData'
import {developmentProgress} from '../src/features/orbit/developmentModel'
describe('time ledger taxonomy',()=>{
 it('preserves every legacy key and accepts new categories without changing storage keys',()=>{const end=Date.parse('2026-12-14T10:00:00+09:00');expect(new Set(TIME_CATEGORIES).size).toBe(TIME_CATEGORIES.length);for(const category of ['game','language','it_ai','science','creator','body','economy','life','humanities','work','systems','leisure']){expect(TIME_CATEGORIES).toContain(category);expect(timeLabels[category]).toBeTruthy();expect(timeColors[category]).toBeTruthy();expect(buildTimeLog({id:category,title:'实际记录',category,start:end-60000,end,source:'manual'},end).category).toBe(category)}expect(timeCategoryGroups.length).toBe(5)})
 it('work and maintenance do not accidentally count as venture or exercise',()=>{const end=Date.parse('2026-12-14T10:00:00+09:00');const logs=['work','systems','leisure'].map(category=>buildTimeLog({id:category,title:'创作推进｜系统建设',category,start:end-3600000,end,source:'manual'},end));expect(developmentProgress(logs,'2026-12-14').ventureDone).toBe(false);expect(developmentProgress(logs,'2026-12-14').exerciseDone).toBe(false)})
})
