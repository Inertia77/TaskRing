// ORBIT is the production UI. The AI Secretary is opt-in only.
export function resolveOrbitEntry(...entry: [pathname:string, search:string, base?:string]){
  const mode=new URLSearchParams(entry[1]).get('orbit')
  return mode==='demo'?'demo':mode==='0'?'legacy':'orbit'
}

// Normalize obsolete deep links to the PWA root while preserving query/hash.
export function canonicalOrbitPath(pathname:string,search:string,hash:string,base=import.meta.env.BASE_URL){
  if(resolveOrbitEntry(pathname,search,base)==='legacy') return null
  const root=base.endsWith('/')?base:base+'/'
  return pathname===root?null:root+search+hash
}
