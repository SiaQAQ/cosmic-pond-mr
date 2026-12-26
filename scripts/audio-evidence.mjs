import assert from 'node:assert/strict'

// Monitor the game's final gain on a parallel, unconnected analysis branch.
// No microphone, OS volume changes, replacement audio engine or game hooks.
export async function audioEvidence(page,offlineURL){
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    let peak=0,overall=0,frames=0,buses=0,context
    AudioNode.prototype.connect=function(...args){
      const result=connect.apply(this,args)
      if(args[0] instanceof AudioDestinationNode){
        buses++
        context=this.context
        const meter=context.createAnalyser()
        meter.fftSize=4096
        const samples=new Float32Array(meter.fftSize)
        connect.call(this,meter)
        function sample(){
          meter.getFloatTimeDomainData(samples)
          for(let i=0;i<samples.length;i++) peak=Math.max(peak,Math.abs(samples[i]))
          overall=Math.max(overall,peak)
          frames++
          requestAnimationFrame(sample)
        }
        sample()
      }
      return result
    }
    window.readAudioMeter=()=>{
      const snapshot={buses,state:context?.state,sampleRate:context?.sampleRate,frames,peak,overall}
      frames=peak=0
      return snapshot
    }
  })
  const read=()=>page.evaluate(()=>window.readAudioMeter())
  const phase=p=>page.waitForFunction(p=>window.pondReport().game.phase===p,p,{timeout:16000})
  const body=b=>page.waitForFunction(b=>window.pondReport().game.body===b,b,{timeout:16000})
  const peaks={}
  async function measure(label,ms,muted=false){
    await page.waitForTimeout(ms)
    const sample=await read()
    assert.equal(sample.buses,1,'expected one shared output')
    assert.equal(sample.state,'running')
    assert(sample.frames>1 && sample.overall<1,'invalid meter or clipped signal')
    assert(muted?sample.peak<1e-6:sample.peak>.001,label+' peak '+sample.peak)
    peaks[label]=sample.peak
    console.log('PASS',label,sample.peak.toFixed(5))
  }
  await page.goto(offlineURL)
  await page.waitForFunction(()=>window.pondReport?.().fps>0)
  assert.equal((await read()).buses,0,'audio must wait for a user gesture')
  await page.click('#audio')
  await measure('open',710)
  await page.keyboard.press('Space')
  await phase('bobber_flying')
  await measure('cast',395)
  await phase('waiting_bite')
  await measure('splash',570)
  await phase('bite_window')
  await measure('bite',630)
  await page.keyboard.press('Space')
  await phase('reeling_fight')
  await measure('hook',520)
  await page.keyboard.down('a')
  await page.waitForFunction(()=>window.pondReport().game.progress>.65)
  await measure('motor',0)
  await body('leaping')
  await page.keyboard.up('a')
  await measure('pop',675)
  await body('bouncing')
  await measure('bounce',340)
  await page.keyboard.press('g')
  await body('held')
  await measure('grabAndChatter',685)
  await page.keyboard.press('s')
  await phase('idle')
  await measure('settle',725)
  await page.click('#audio')
  await page.waitForTimeout(330)
  await read()
  await page.keyboard.press('Space')
  await phase('waiting_bite')
  await measure('mutedCastAndSplash',440,true)
  await page.keyboard.press('b')
  await phase('idle')
  await page.click('#audio')
  await measure('unmute',620)
  const {buses,sampleRate,overall}=await read()
  return {source:'offline HTML',method:'AnalyserNode sample peaks at final gain',buses,sampleRate,overall,peaks}
}
