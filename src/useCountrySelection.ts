import {useMemo} from 'react'
import {countryOptions,type Item} from './global'
import {useLocal} from './library'

// Keep maintenance independent of browsing filters. Loading a saved selection
// never starts a task. A hidden country cannot enter the next manual job.
export function useCountrySelection(items:Item[],open:boolean){
  const [saved,store]=useLocal<string[]>('maintenanceCountries',[])
  const countries=useMemo(()=>open?countryOptions(items).filter(c=>c.value!=='unknown'):[],[items,open])
  const selected=useMemo(()=>{
    const available=new Set(countries.map(c=>c.value))
    return new Set(saved.filter(code=>available.has(code)))
  },[saved,countries])
  const select=(next:Set<string>)=>store([...next])
  return {countries,selected,select}
}
