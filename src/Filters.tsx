import {mainlandTypes} from './mainland'
import {useMemo} from 'react'
import {Globe2,LayoutGrid,ChevronDown} from 'lucide-react'
import {chinaRegions,countryOptions,labelRegion,labelNation,type Item} from './global'

interface Props {
  items:Item[];located:Item[];country:string;area:string;tier:string;pickTier:(value:string)=>void;group:string;active:boolean
  pickCountry:(code:string)=>void;pickArea:(code:string)=>void;pickGroup:(value:string)=>void
  reset:()=>void
}
const priority=['央视','卫视','地方台','新闻','综合','财经','体育','影视','电影','剧集','纪录','文旅','少儿','娱乐','音乐']
export function Filters({items,located,country,area,tier,pickTier,group,active,pickCountry,pickArea,pickGroup,reset}:Props){
  const countries=useMemo(()=>countryOptions(items),[items])
  const groups=useMemo(()=>{
    const found=new Set(located.flatMap(c=>c.categories))
    const order=(s:string)=>priority.includes(s)?priority.indexOf(s):s==='其他'?999:100
    return [...found].sort((a,b)=>order(a)-order(b)||a.localeCompare(b,'zh-CN'))
  },[located])
  const china=country==='cn'
  return <div className={'facets'+(china?' withAreas':'')}>
    <button className={!active?'on':''} onClick={reset} aria-pressed={!active} title="重置筛选">全部</button>
    <label className={country?'on':''}>
      {!china&&<Globe2 size={15}/>}<span>{country?labelNation(country):'全部国家'}</span><ChevronDown size={14}/>
      <select aria-label="国家" value={country} onChange={e=>pickCountry(e.target.value)}>
        <option value="">全部国家</option>
        {country&&!countries.some(c=>c.value===country)&&<option value={country}>{labelNation(country)}</option>}
        {countries.map(c=><option key={c.value} value={c.value}>{c.name}</option>)}
      </select>
    </label>
    {china&&<label className={area?'on':''}>
      <span>{area?labelRegion(area):'全部地区'}</span><ChevronDown size={14}/>
      <select aria-label="中国地区" value={area} onChange={e=>pickArea(e.target.value)}>
        <option value="">全部地区</option>
        {chinaRegions.map(code=><option key={code} value={code}>{labelRegion(code)}</option>)}
      </select>
    </label>}
    <label className={group?'on':''}>
      {!china&&<LayoutGrid size={15}/>}<span>{group||'全部类别'}</span><ChevronDown size={14}/>
      <select aria-label="类别" value={group} onChange={e=>pickGroup(e.target.value)}>
        <option value="">全部类别</option>
        {group&&!groups.includes(group)&&<option value={group}>{group} · 0 台</option>}
        {groups.map(g=><option key={g}>{g}</option>)}
      </select>
    </label>
    {china&&area==='cn'&&<div className="mainlandTypes" role="group" aria-label="大陆频道分类">
      {['',...mainlandTypes].map(type=><button key={type} aria-pressed={type===tier}
        className={type===tier?'on':''} onClick={()=>pickTier(type)}
        title={type==='地方卫视'?'含地方卫视与各地频道':undefined}>{type||'全部'}</button>)}
    </div>}
  </div>
}
