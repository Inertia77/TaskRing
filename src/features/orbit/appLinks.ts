export type AppLink = {name:string; url:string; icon:string}

function address(value:unknown) {
  if (typeof value !== 'string' || value.length > 2048 || !/^https:\/\//i.test(value.trim())) throw Error('请填写完整的 HTTPS 地址')
  const url = new URL(value.trim())
  if (url.username || url.password) throw Error('链接不能包含账号或密码')
  return url.href
}

export function checkLinks(input:unknown):AppLink[] {
  if (!Array.isArray(input)) throw Error('入口格式异常')
  const used = new Set<string>()
  return input.map(row => {
    const name = typeof row?.name === 'string' ? row.name.trim() : ''
    if (!name || name.length > 40) throw Error('请填写 1 至 40 字的应用名称')
    const url = address(row.url)
    if (used.has(url)) throw Error('存在重复的应用地址')
    used.add(url)
    return {name,url,icon:row.icon === '' ? '' : address(row.icon)}
  })
}
