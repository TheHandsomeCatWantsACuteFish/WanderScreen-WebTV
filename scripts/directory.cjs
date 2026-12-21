// Rebuild the offline menu from a checked-out IPTV-org PLAYLISTS.md file.
const fs=require('node:fs')
const md=fs.readFileSync(process.argv[2],'utf8')
const countries={},languages={}
const regions=new Intl.DisplayNames('zh-CN',{type:'region'})
const tongues=new Intl.DisplayNames('zh-CN',{type:'language'})
const custom={cn:'中国大陆',hk:'中国香港',mo:'中国澳门',tw:'中国台湾',uk:'英国',us:'美国'}
for(const [,name,code] of md.matchAll(/^- \S+ (.+?) <code>https:\/\/iptv-org\.github\.io\/iptv\/countries\/([a-z]{2})\.m3u</gm)){
  countries[code]=[custom[code]||regions.of(code.toUpperCase())||name,name]
}
for(const [,name,code] of md.matchAll(/<tr><td align="left">([^<]+)<\/td>.*?\/languages\/([a-z]{3})\.m3u</g)){
  if(code==='und')continue
  const cn=code==='cmn'?'普通话':tongues.of(code)
  languages[code]=[cn&&cn!==code?cn:name,name]
}
if(Object.keys(countries).length<150||Object.keys(languages).length<150)throw Error('Unexpected directory format')
fs.writeFileSync('src/directory.json',JSON.stringify({countries,languages},null,1)+'\n')
console.log(Object.keys(countries).length,'regions,',Object.keys(languages).length,'language listings')
