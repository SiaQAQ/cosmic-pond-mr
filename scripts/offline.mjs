import { readFile,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'vite'

// Standalone local preview generated from the same Vite entry and shaders.
let html=await readFile('dist/index.html','utf8')
const script=html.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/)
const style=html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)
const logo=html.match(/<link rel="icon" href="([^"]+)"/)
assert(script && style && logo,'Unexpected Vite output')
const read=path=>readFile('dist/'+path,'utf8')
const bundle=await build({configFile:false,logLevel:'error',build:{
  write:false, target:'esnext', modulePreload:false,
  rollupOptions:{input:resolve('dist',script[1]),output:{inlineDynamicImports:true}},
}})
const files=bundle.output.filter(file=>file.type==='chunk')
assert.equal(files.length,1,'File preview requires one fully linked script')
assert.equal(files[0].imports.length,0)
const js=files[0].code,css=await read(style[1])
const icon='data:image/svg+xml;base64,'+Buffer.from(await read(logo[1])).toString('base64')
html=html.replaceAll(logo[1],icon)
  .replace(script[0],()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script>')
  .replace(style[0],()=>'<style>'+css+'</style>')
await writeFile('dist/星塘开洞.html',html)
