import {desktopEvidence} from './desktop-evidence.mjs'
import { iconEvidence,iconProfile } from './m35-evidence.mjs'
import { frameEvidence } from './frame-evidence.mjs'
import { oddityEvidence } from './oddity-evidence.mjs'
import { playVoyage } from './play-voyage.mjs'
import { worldEvidence } from './world-evidence.mjs'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'
import { fishingEvidence } from './fishing-evidence.mjs'
import { endurance } from './endurance.mjs'
import { audioEvidence } from './audio-evidence.mjs'
import { stereoEvidence } from './stereo-evidence.mjs'
import { pathToFileURL } from 'node:url'
import { createServer } from 'node:http'
import { get as httpsGet } from 'node:https'
import { createServer as createVite } from 'vite'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'

const path=resolve('docs/captures/m36')
await mkdir(path,{recursive:true})
const dist=resolve(process.env.POND_CAPTURE_DIST??'dist')
assert(existsSync(resolve(dist,'index.html')), 'Run npm run build first')
const offlineSHA256=createHash('sha256').update(await readFile(resolve(dist,'星塘开洞.html'))).digest('hex')
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}
const server=createServer(async (req,res)=>{
  const name=new URL(req.url,'http://127.0.0.1').pathname
  const file=resolve(dist,'.'+(name==='/'?'/index.html':name))
  if(!file.startsWith(dist+sep)) return res.writeHead(403).end()
  try {
    const data=await readFile(file)
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(data)
  } catch { res.writeHead(404).end() }
})
// A real TLS handshake against Vite, trusting only its generated development
// certificate for this one loopback request. Never change OS trust settings.
async function checkHttps() {
  const dev=await createVite({logLevel:'error',server:{host:'127.0.0.1',port:0,open:false,hmr:false}})
  try {
    await dev.listen()
    const { port }=dev.httpServer.address()
    const body=await new Promise((ok,fail)=>{
      const req=httpsGet({hostname:'127.0.0.1',port,path:'/',ca:dev.config.server.https.cert},res=>{
        let data=''
        res.setEncoding('utf8')
        res.on('data',s=>{data+=s})
        res.on('end',()=>ok(data))
      })
      req.on('error',fail)
    })
    assert(body.includes('/src/main.ts') && body.includes('id="xr"'))
    console.log('PASS Vite HTTPS on loopback')
  } finally { await dev.close() }
}

const longRun=process.argv.includes('--endurance')
const results={}
const errors=[]
let browser
try {
  await checkHttps()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port+'/?'
  const executablePath=[process.env.CHROME_PATH,chromium.executablePath(),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p && existsSync(p))
  assert(executablePath,'Set CHROME_PATH or install Chromium with npx playwright-core install chromium')
  const args=process.env.SOFTWARE_GL ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
  browser=await chromium.launch({executablePath,headless:true,args})
  const width=1600, height=960
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.on('pageerror',err=>{errors.push(err.message); console.error(err)})
  page.on('console',msg=>{
    if(msg.type()==='error' || /WebGL.*(ERROR|INVALID)|shader error/i.test(msg.text())){
      errors.push(msg.text())
      console.error(msg.text())
    }
  })
  // Hold only the displayed frame for PNG readback. The game receives
  // unmodified DOM controls, and a slow disk cannot skip the whole bite.
  if(!process.argv.includes('--frames'))await page.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=callback=>request(function onScreen(t){
      if(window.captureFrameHeld)request(onScreen)
      else callback(t)
    })
  })
  const read=()=>page.evaluate(()=>window.pondReport())
  async function visit(params) {
    await page.goto(base+params)
    await page.waitForFunction(()=>window.pondReport?.().fps>0,null,{timeout:15000})
  }
  async function shoot(name,ponds=1,hold=false,delay=720) {
    if(!hold) await page.mouse.move(2,height-2)
    if(delay) await page.waitForTimeout(delay)
    const snapshot=await page.evaluate(()=>{window.captureFrameHeld=true;return window.pondReport()})
    assert(snapshot.webgl2 && snapshot.stencil)
    assert(snapshot.withinBudget && snapshot.drawCalls>0 && snapshot.triangles>0, JSON.stringify(snapshot))
    assert.equal(snapshot.activeStencilPonds,ponds)
    results[name]=snapshot
    console.log(name,snapshot.fps+' FPS',snapshot.drawCalls+' DC',snapshot.triangles+' TRI',snapshot.game?.phase??'',snapshot.game?.body??'')
    try{await page.screenshot({path:resolve(path,name+'.png')})}
    finally{await page.evaluate(()=>{window.captureFrameHeld=false})}
    return snapshot
  }
  // Project world circles into screen pixels. Every point goes through DOM
  // pointer events, the app's ray and its regular recognizer.
  const c=new PerspectiveCamera(2*Math.atan(.4245)*180/Math.PI,width/height,.022,30)
  const angle=.81-.108*Math.cos(.81)/.69
  c.position.set(0,2.46*Math.sin(angle),2.46*Math.cos(angle))
  c.rotation.x=-.81
  c.updateMatrixWorld()
  async function circle(x,y,z,r,trace=false){
    if(y===0 && await page.locator('#floor').getAttribute('aria-pressed')!=='true')await page.click('#floor')
    for(let i=0;i<=42;i++){
      const a=i/42*Math.PI*2
      const p=new Vector3(x+r*Math.cos(a),y,z+r*Math.sin(a)).project(c)
      await page.mouse.move((1+p.x)*width/2,(1-p.y)*height/2)
      if(!i) await page.mouse.down()
      if(trace && i===34) {
        const state=await read()
        assert(state.drawing && state.guide)
        await shoot('sim_drawing',1,true)
      }
    }
    await page.mouse.up()
    await page.waitForFunction(()=>window.pondReport().pond?.openProgress===1)
  }

  if(process.argv.includes('--voyage')){
    const run=await playVoyage({page,visit,read,shoot,width,height})
    assert.deepEqual(errors,[])
    await writeFile(resolve(path,'voyage.json'),JSON.stringify({browser:browser.version(),offlineSHA256,run,results},null,2)+'\n')
  }else if(process.argv.includes('--frames')){
    const frames=await frameEvidence({page,visit,read})
    assert.deepEqual(errors,[])
    await writeFile(resolve(path,'frames.json'),JSON.stringify({browser:browser.version(),offlineSHA256,width,height,...frames},null,2)+'\n')
  }else if(process.argv.includes('--desktop-space')){
    await desktopEvidence({browser,base,path,results,save:iconProfile()})
  }else if(process.argv.includes('--cards')){
    await iconEvidence({page,visit,read,shoot,width,height})
    assert.deepEqual(errors,[])
  }else if(process.argv.includes('--oddities')){
    await oddityEvidence({page,visit,read,shoot})
    assert.deepEqual(errors,[])
  }else if(process.argv.includes('--worlds')){
    await worldEvidence({page,visit,read,shoot,width,height,path,offlineSHA256})
    assert.deepEqual(errors,[])
  }else if(process.argv.includes('--audio')){
    const meter=await audioEvidence(page,pathToFileURL(resolve(dist,'星塘开洞.html')).href)
    assert.deepEqual(errors,[])
    await writeFile(resolve(path,'audio.json'),JSON.stringify({browser:browser.version(),offlineSHA256,...meter},null,2)+'\n')
  }else if(process.argv.includes('--stereo')){
    await stereoEvidence({browser,base,path,offlineSHA256})
  }else if(longRun){
    const summary=await endurance({visit,page,read,shoot,c,width,height})
    assert.deepEqual(errors,[])
    await writeFile(resolve(path,'endurance.json'),JSON.stringify({browser:browser.version(),offlineSHA256,width,height,summary,results},null,2)+'\n')
  }else{
  await visit('sim=1')
  await page.click('#audio')
  await page.waitForSelector('#audio.on')
  await circle(0,0,0,1.055)
  assert(Math.abs((await read()).pond.radius-1.055)<.003,'gesture must move the default pond')
  await shoot('sim_floor_pond')
  await page.click('#overhead')
  await page.mouse.wheel(0,-230)
  await shoot('sim_underwater')
  await page.click('#reset')
  await page.mouse.move(910,560)
  await page.mouse.down({button:'right'})
  await page.mouse.move(651,524,{steps:10})
  await page.mouse.up({button:'right'})
  await page.keyboard.press('h')
  await shoot('sim_side')
  await page.click('#reset')
  await circle(-.23,0,-.17,.77,true)
  assert(Math.abs((await read()).pond.center[0]+.23)<.003,'relocation')
  await page.click('#desk')
  await circle(.272,.78,1.235,.227)
  assert((await read()).desk,'desk preview was not placed')
  await shoot('sim_desk_preview')
  await fishingEvidence({visit,page,read,shoot,c,width,height})
  await worldEvidence({page,visit,read,shoot,width,height,path,offlineSHA256})
  await oddityEvidence({page,visit,read,shoot})
  await iconEvidence({page,visit,read,shoot,width,height})
  await desktopEvidence({browser,base,path,results,save:iconProfile()})
  await visit('showcase=1')
  await shoot('showcase_assets',0)
  await page.locator('.specimen').first().click()
  assert.equal(await page.locator('.specimen:visible').count(),1)
  await shoot('showcase_king',0)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.specimen:visible').count(),8)
  await page.click('#oddity')
  await shoot('showcase_toaster',0)
  await page.click('#all')
  assert.equal(await page.locator('.specimen:visible').count(),8)
  const inspected=new Set()
  for(let rack=0;rack<6;rack++){
    await page.click('[data-rack="'+rack+'"]')
    const visible=page.locator('.specimen:visible')
    assert.equal(await visible.count(),rack?6:8)
    for(const text of (await visible.allTextContents()).slice(0,rack?6:5))inspected.add(text)
    if(rack)await shoot(rack<5?'showcase_p'+(rack+1):'showcase_oddities',0,false,330)
  }
  assert.equal(inspected.size,31)
  await page.locator('.specimen:visible').last().click()
  await shoot('showcase_angler',0,false,320)
  await visit('')
  assert.equal((await read()).mode,'desktop_sim')
  // A second entry can be opened from Finder with no listening server.
  const local=pathToFileURL(resolve(dist,'星塘开洞.html')).href
  const external=[]
  page.on('request',req=>{
    if(/^https?:/.test(req.url())) external.push(req.url())
  })
  await page.goto(local)
  await page.waitForFunction(()=>window.pondReport?.().fps>0)
  assert.equal((await read()).mode,'desktop_sim')
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.pondReport().game.phase==='bite_window')
  await page.keyboard.press('Space')
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>window.pondReport().game.body==='leaping')
  await page.keyboard.up('Space')
  const offlineId=(await read()).game.pending
  assert(offlineId)
  await page.keyboard.press('g')
  await page.waitForFunction(()=>window.pondReport().game.body==='held')
  await page.keyboard.press('t')
  await page.waitForFunction(()=>window.pondReport().game.deskCount===1)
  await page.reload()
  await page.waitForFunction(()=>window.pondReport?.().fps>0)
  assert.equal((await read()).game.deskCount,1)
  await page.keyboard.press('s')
  await page.waitForSelector('#workshop[open]')
  await page.click('[data-fish]')
  await page.waitForFunction(()=>window.pondReport().game.body==='held')
  assert.equal((await read()).game.pending,offlineId)
  await page.keyboard.press('b')
  await page.waitForFunction(()=>window.pondReport().game.basket===1)
  await page.keyboard.press('k')
  await page.waitForSelector('#workshop[open]')
  await page.click('[data-sell-fish]')
  await page.click('#close')
  await page.waitForFunction(()=>window.pondReport().game.coins>0)
  console.log('PASS offline cast, hook, motor, grab, tank, reload, recover and settle')
  await page.click('#route')
  await page.waitForFunction(()=>window.pondReport?.().mode==='showcase')
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(300)
  for(const node of await page.locator('.specimen:visible').all()){
    const b=await node.boundingBox()
    assert(b && b.x>=0 && b.y>=0 && b.x+b.width<=390 && b.y+b.height<=844,'small screen label outside viewport')
  }
  await page.click('#route')
  await page.waitForFunction(()=>window.pondReport?.().mode==='desktop_sim')
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[],'offline preview must not request the network')
  await writeFile(resolve(path,'metrics.json'),JSON.stringify({browser:browser.version(),offlineSHA256,width,height,offlinePreview:true,offlineFishing:true,offlineRequests:external.length,loopbackHttps:true,results},null,2)+'\n')
  }
} finally {
  await browser?.close()
  if(server.listening) server.close()
}
