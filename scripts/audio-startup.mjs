import { chromium } from 'playwright-core'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

// Time three clean browser processes separately from media and frame QA.
// The only instrumented methods forward to their native implementations.
const executablePath=[process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p && existsSync(p))
assert(executablePath,'Set CHROME_PATH or install Chromium with npx playwright-core install chromium')
const args=process.env.SOFTWARE_GL ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
const path=resolve('dist/星塘开洞.html')
const offlineSHA256=createHash('sha256').update(readFileSync(path)).digest('hex')
const data={offlineSHA256,method:'Three fresh headless Chromium processes. Wall-clock time within the game sound click handler and the original AudioContext constructor. No replacement audio, no microphone, no OS changes. Values in milliseconds.',runs:[]}
for(let i=0;i<3;i++){
  const browser=await chromium.launch({executablePath,headless:true,args})
  try{
    data.browser=browser.version()
    const page=await browser.newPage({viewport:{width:1366,height:900}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.addInitScript(()=>{
      const clocks=window.clocks={constructors:[],clicks:[],resumes:[]}
      const ctor=window.AudioContext
      const resume=ctor.prototype.resume
      window.AudioContext=new Proxy(ctor,{construct(t,args){
        const start=performance.now(),node=Reflect.construct(t,args)
        clocks.constructors.push(performance.now()-start)
        clocks.hz=node.sampleRate
        return node
      }})
      ctor.prototype.resume=function(...args){
        const start=performance.now(),promise=resume.apply(this,args)
        clocks.resumes.push(performance.now()-start)
        return promise
      }
    })
    await page.goto(pathToFileURL(path).href)
    await page.waitForFunction(()=>window.pondReport?.().fps>0)
    await page.evaluate(()=>{
      let start
      const button=document.getElementById('audio')
      button.addEventListener('click',()=>start=performance.now(),true)
      button.addEventListener('click',()=>window.clocks.clicks.push(performance.now()-start))
    })
    assert.equal(await page.evaluate(()=>clocks.constructors.length),0)
    for(const on of [true,false,true,false,true]){
      await page.click('#audio')
      assert.equal(await page.evaluate(()=>window.pondReport().game.audio),on)
      await page.waitForTimeout(720)
    }
    assert.deepEqual(errors,[])
    const row=await page.evaluate(()=>window.clocks)
    assert.equal(row.constructors.length,1)
    row.extraFirstClickMs=+(row.clicks[0]-row.constructors[0]).toFixed(2)
    for(const k of ['constructors','clicks','resumes'])row[k]=row[k].map(n=>+n.toFixed(2))
    data.runs.push(row)
    console.log('process',i+1,JSON.stringify(row))
  }finally{await browser.close()}
}
mkdirSync('docs/captures/m36',{recursive:true})
writeFileSync('docs/captures/m36/audio-startup.json',JSON.stringify(data,null,2)+'\n')
