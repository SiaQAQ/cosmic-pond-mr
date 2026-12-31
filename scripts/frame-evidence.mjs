import assert from 'node:assert/strict'
import {fromWorld,passport,planets} from './world-evidence.mjs'

const round=value=>Math.round(value*100)/100
function summarize(timestamps){
  const n=timestamps.length-1,span=timestamps[n]-timestamps[0]
  assert(n>0 && span>0)
  const deltas=timestamps.slice(1).map((t,i)=>t-timestamps[i]).sort((a,b)=>a-b)
  const buckets=[]
  for(let i=0;i<Math.floor(span/1000);i++){
    const t=timestamps[0]+i*1000
    buckets.push(timestamps.filter(now=>now>=t&&now<t+1000).length)
  }
  return {frames:n+1,ms:round(span),fps:round(1000*n/span),eachFullSecond:buckets,
    medianMs:round(deltas[Math.floor(n*.5)]),p95Ms:round(deltas[Math.floor(n*.95)]),
    p99Ms:round(deltas[Math.floor(n*.99)]),longestMs:round(deltas[n-1]),
    above20ms:deltas.filter(t=>t>20).length,above50ms:deltas.filter(t=>t>50).length}
}

/** Run this separately, with no screenshots, video recording or parallel
 * browser tests. Capture frame callbacks, not display compositor timings. */
export async function frameEvidence({page,visit,read}){
  await visit('sim=1')
  const records={}
  async function measure(name,ms,action){
    await page.evaluate(()=>new Promise(resolve=>{
      const buffer=new Float64Array(12000)
      let count=0,id=0
      const observe=timestamp=>{
        buffer[count++]=timestamp
        id=requestAnimationFrame(observe)
        if(count===1)resolve()
      }
      window.finishSample=()=>{
        cancelAnimationFrame(id)
        return Array.from(buffer.subarray(0,count))
      }
      id=requestAnimationFrame(observe)
    }))
    if(action)await action()
    await page.waitForTimeout(ms)
    const series=await page.evaluate(()=>window.finishSample())
    const r=await read()
    assert(r.withinBudget && r.activeStencilPonds===1)
    assert(r.peakCalls<=48 && r.peakTriangles<=55000)
    const summary=summarize(series)
    records[name]={...summary,hudFps:r.fps,station:r.game.station,drawCalls:r.drawCalls,triangles:r.triangles,
      peakCalls:r.peakCalls,peakTriangles:r.peakTriangles}
    console.log(name,summary.fps+' FPS','p95',summary.p95Ms+' ms','max',summary.longestMs+' ms',summary.eachFullSecond.join('/'))
  }
  // Match the screenshot run on P1 including a swimming, locked fish and
  // animated BoopBot. Reproduce the sale, food, pass and upgrade tabs in
  // sequence, but keep the screenshot encoder off this measuring path.
  const key=k=>page.keyboard.press(k)
  assert.equal((await read()).game.station,1)
  // Capture synchronous audio-device startup separately. A cold browser
  // can spend a full frame or more opening its first output device.
  await page.evaluate(()=>{
    let start=0
    const button=document.querySelector('#audio')
    button.addEventListener('click',()=>{start=performance.now()},{once:true,capture:true})
    button.addEventListener('click',()=>{window.firstAudioMs=performance.now()-start},{once:true})
  })
  await page.click('#audio')
  const firstAudioMs=round(await page.evaluate(()=>window.firstAudioMs))
  assert((await read()).game.audio&&Number.isFinite(firstAudioMs))
  console.log('First audio click handler',firstAudioMs,'ms')
  await page.mouse.move(620,370)
  await page.keyboard.down('Space')
  await measure('P1 steady draw',5200)
  const held=(await read()).game
  assert.equal(held.phase,'charging_cast')
  assert.equal(held.focusDim,0)
  // Include the bright-to-dim transition, the active fight, white water
  // and automatic landing. Keep PNG readback off the timing path.
  await measure('P1 release through landing',120,async()=>{
    await page.keyboard.up('Space')
    await page.waitForFunction(()=>window.pondReport().game.phase==='bite_window')
    const bite=(await read()).game
    assert.equal(bite.focusDim,1)
    assert.equal(bite.curtain,false)
    await key('Space')
    await page.keyboard.down('a')
    await page.waitForFunction(()=>window.pondReport().game.body==='leaping')
    await page.keyboard.up('a')
    await page.waitForFunction(()=>window.pondReport().game.body==='dangling')
    assert.equal((await read()).game.focusDim,0)
  })
  await key('g')
  await page.waitForFunction(()=>window.pondReport().game.body==='held')
  await key('t')
  await page.waitForFunction(()=>window.pondReport().game.deskCount===1)
  await page.waitForTimeout(1000)
  const home=await read(),{width,height}=page.viewportSize()
  const bot=fromWorld(home,home.game.bot,width,height)
  await measure('P1 market with tank',5100,async()=>{
    await page.mouse.click(...bot)
    await page.waitForSelector('#workshop[open]')
    await page.click('[data-lock]')
  })
  assert.equal((await read()).game.quote.coins,0)
  for(const [tab,selector,n] of [['food','#foods .buy',4],['pass','#passes .ticket',6],['gear','#tracks button',2]]){
    await measure('P1 '+tab,5100,()=>page.click('[data-tab='+tab+']'))
    assert.equal(await page.locator(selector+':visible').count(),n)
  }
  await measure('P1 tab changes',400,async()=>{
    for(let i=0;i<5;i++){
      for(const tab of ['market','food','pass','gear']){
        await page.click('[data-tab='+tab+']')
        await page.waitForTimeout(215)
      }
    }
  })
  await page.click('#close')
  assert.equal((await read()).game.deskCount,1)
  assert.equal((await read()).game.coins,0)
  const desk=await read()
  await measure('P1 reader and dex',5100,async()=>{
    await page.mouse.click(...fromWorld(desk,desk.game.readerScreen,width,height))
    await page.waitForSelector('#workshop[open] [data-entry]:enabled')
  })
  await measure('P1 dex detail',5100,()=>page.click('[data-entry]:enabled'))
  await page.click('[data-back]')
  await measure('Six dex pages',390,async()=>{
    for(let i=0;i<4;i++){
      for(let j=1;j<=6;j++){
        await page.click('[data-dex-page="'+j%6+'"]')
        await page.waitForTimeout(186)
      }
    }
  })
  await page.click('#close')
  assert.equal((await read()).game.quote.coins,0)

  const s=passport(3)
  s.dexCatchCounts={crumb_carp:2,meatball_skipper:2,fondue_ray:2,sunbeam_eel:2}
  s.starCoins=438
  s.unlockedPonds=planets.slice(0,3)
  s.shop={schema:1,basket:[],locked:[],activeChum:null,unlockedPasses:['pass_p1','pass_p2','pass_p3'],
    ordersCompleted:3,orderProgress:0,stardust:3,clueMisses:0}
  await page.evaluate(seed=>localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(seed)),s)
  await visit('sim=1')
  await page.click('#audio')
  await page.waitForTimeout(1400)
  const start=await read()
  assert.equal(start.game.station,3)
  assert(start.game.passes[3].canBuy)
  await measure('P3 idle',5100)
  await measure('Open pass page',5100,()=>page.keyboard.press('p'))
  await measure('Issue P4 on P3',5100,()=>page.click('[data-pass=pass_p4]'))
  assert.equal((await read()).game.coins,18)
  assert.equal(await page.locator('.stamp.issued').count(),1)
  await measure('Travel to P4',5100,()=>page.click('[data-travel=zerog_bubble_crater]'))
  assert.equal((await read()).game.station,4)
  await measure('P4 idle',5100)
  await measure('P4 pass page',5100,()=>page.keyboard.press('p'))
  await page.click('#close')
  const steps=24
  await measure('24 pond changes',300,async()=>{
    for(let i=0;i<steps;i++){
      await page.keyboard.press(']')
      await page.waitForTimeout(630)
      const r=await read()
      assert.equal(r.game.station,1+i%4)
      assert.equal(r.game.worldId,planets[i%4])
      assert.equal(r.game.scenery,r.game.worldId)
      assert(!r.game.travelling && r.activeStencilPonds===1)
      assert.equal(r.game.coins,18)
      assert.deepEqual(r.pond.center,start.pond.center)
      assert.equal(r.pond.radius,start.pond.radius)
    }
  })
  return {fixture:'P1 first catch with locked tank resident, then P3 eligible for P4, no concurrent screenshot or recording',unit:'desktop requestAnimationFrame',firstAudioMs,records}
}
