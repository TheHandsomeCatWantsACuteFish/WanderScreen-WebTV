import {defineConfig,transformWithEsbuild} from 'vite'
import {readFileSync} from 'node:fs'
import {preset,directory} from '../src/catalog'
import {globalNews} from '../src/world'
import {includeChina} from '../src/mainland'
import {includeGlobal,indexChannels,selectFeeds} from '../src/global'
import {includeEditions} from '../src/regional'

// The native rescue screen must be usable without WebView, IndexedDB or the network.
// Build its direct-only list from the same scoped, merged catalogue as a fresh install.
function directChannels(){
  const regions=JSON.parse(readFileSync('public/regions.json','utf8'))
  const domestic=JSON.parse(readFileSync('public/mainland.json','utf8'))
  const base=includeGlobal([{id:'public',name:'公共频道',url:directory,updated:0,channels:preset},globalNews],regions)
  const feeds=includeEditions(includeChina(base,domestic),regions)
  const {all}=indexChannels(selectFeeds(feeds,true))
  return all.map(c=>({name:c.name,country:c.country,urls:c.urls.filter(url=>
    !c.pages?.includes(url)&&url!==c.website&&/^https?:\/\//i.test(url)
  )})).filter(c=>c.urls.length)
}
const target='chrome58'
export default defineConfig({
  root:'tv',base:'./',publicDir:'../public',
  esbuild:{jsx:'automatic'},
  plugins:[{
    name:'tv-offline',apply:'build',
    // Older TV WebViews silently skip module scripts. Emit one deferred classic script.
    transformIndexHtml:{order:'post',handler:html=>html.replace('<script type="module" crossorigin','<script defer')},
    async generateBundle(){
      this.emitFile({type:'asset',fileName:'direct.json',source:JSON.stringify(directChannels())})
      const licenses=['core-js','abortcontroller-polyfill'].map(name=>
        '---- '+name+' ----\n'+readFileSync('node_modules/'+name+'/LICENSE','utf8'))
      this.emitFile({type:'asset',fileName:'TV-LICENSES.txt',source:licenses.join('\n')})
      const station=readFileSync('public/station.js','utf8')
      const {code}=await transformWithEsbuild(station,'station.js',{target})
      this.emitFile({type:'asset',fileName:'station.js',source:code})
    }
  }],
  build:{target,outDir:'../dist-tv',emptyOutDir:true,modulePreload:false,cssCodeSplit:false,
    rollupOptions:{output:{format:'iife',inlineDynamicImports:true}}}
})
