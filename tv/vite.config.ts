import {defineConfig} from 'vite'
export default defineConfig({
  root:'tv',base:'./',publicDir:'../public',
  esbuild:{jsx:'automatic'},
  build:{target:'chrome87',outDir:'../dist-tv',emptyOutDir:true}
})
