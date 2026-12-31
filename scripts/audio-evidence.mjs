import { passport } from './world-evidence.mjs'
import assert from 'node:assert/strict'

// Monitor the game's final gain on a parallel, unconnected analysis branch.
// No microphone, OS volume changes, replacement audio engine or game hooks.
export async function audioEvidence(page,offlineURL){
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    // Compare the actual scheduled one-shot bot sounds, before the final
    // gain. Ignore the looping generator used for water and spray.
    const start=AudioBufferSourceNode.prototype.start
    let first=null,match=0
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer&&!this.loop){
        const clip=this.buffer.getChannelData(0)
        if(!first)first=clip.slice()
        else if(first.length===clip.length&&first.every((s,i)=>s===clip[clip.length-i-1]))match=clip.length
      }
      return start.apply(this,args)
    }
    window.matchedReversal=()=>match
    let peak=0,overall=0,frames=0,buses=0,context
    AudioNode.prototype.connect=function(...args){
      const result=connect.apply(this,args)
      if(args[0] instanceof AudioDestinationNode){
        buses++
        context=this.context
        const meter=context.createAnalyser()
        // Keep short squeaks in the window across a delayed WebGL frame.
        meter.fftSize=8192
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
      const snapshot={buses,state:context?.state,time:context?.currentTime,sampleRate:context?.sampleRate,frames,peak,overall}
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
    assert(muted?sample.peak<1e-6:sample.peak>.001,label+' '+JSON.stringify(sample))
    peaks[label]=sample.peak
    console.log('PASS',label,sample.peak.toFixed(5))
  }
  await page.goto(offlineURL)
  await page.waitForFunction(()=>window.pondReport?.().fps>0)
  assert.equal((await read()).buses,0,'audio must wait for a user gesture')
  await page.waitForTimeout(1000)
  await page.click('#audio')
  await measure('open',880)
  await page.keyboard.down('Space')
  await phase('charging_cast')
  await measure('slingshot_charge',573)
  await page.keyboard.up('Space')
  await phase('bobber_flying')
  await measure('cast',395)
  await phase('waiting_bite')
  await measure('splash',570)
  await phase('bite_window')
  await measure('bite',630)
  await page.keyboard.press('Space')
  await phase('reeling_fight')
  await measure('hook',520)
  // After the hook voice has left the analyser, let the fish work
  // against a completely still, slack line. No wheel events yet.
  await page.waitForTimeout(100)
  await read()
  await measure('pull_drag_slap',478)
  const tug=await page.evaluate(()=>window.pondReport().game)
  assert(tug.struggling && tug.spray>0 && tug.tension<.48)
  await page.waitForFunction(()=>!window.pondReport().game.struggling)
  await page.waitForTimeout(430)
  await read()
  await measure('silentRest',220,true)
  await page.mouse.move(790,480)
  await page.mouse.wheel(0,173)
  await page.waitForFunction(()=>window.pondReport().game.ratchets>0)
  await measure('ratchet',170)
  // 8192-sample analyser history can otherwise include the previous tooth.
  // Wait for buffered forward input to finish, flush, then prove a quiet
  // interval before sending the reverse gesture.
  await page.waitForFunction(()=>window.pondReport().game.reelSpeed===0)
  await page.waitForTimeout(360)
  await read()
  await page.waitForTimeout(130)
  const quietBeforeUnwind=(await read()).peak
  assert(quietBeforeUnwind<1e-6,'residual audio before reverse '+quietBeforeUnwind)
  console.log('PASS silence before reverse',quietBeforeUnwind)
  await page.mouse.wheel(0,-153)
  await page.waitForFunction(()=>window.pondReport().game.payingOut)
  await measure('unwind',211)
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const start=performance.now()
    const wheel=()=>{
      if(performance.now()-start>12000){reject(Error('No tension warning'));return}
      if(window.pondReport().game.tension>=.8){resolve();return}
      document.querySelector('#world').dispatchEvent(new WheelEvent('wheel',{deltaY:115,cancelable:true}))
      requestAnimationFrame(wheel)
    }
    wheel()
  }))
  await page.waitForTimeout(73)
  await read()
  await measure('strain',165)
  await page.keyboard.down('a')
  await page.waitForFunction(()=>window.pondReport().game.progress>.65)
  await measure('motor',0)
  await body('leaping')
  await page.keyboard.up('a')
  await measure('pop',675)
  await body('dangling')
  await page.keyboard.press('g')
  await body('held')
  await measure('unhook',685)
  await page.keyboard.press('t')
  await phase('idle')
  await measure('tank',725)
  await page.keyboard.press('k')
  await measure('market',730)
  await page.click('[data-fish]')
  await body('held')
  await measure('take',530)
  await page.keyboard.press('b')
  await phase('idle')
  await measure('basket',550)
  await page.keyboard.press('k')
  await page.waitForTimeout(710)
  await read()
  await page.click('[data-sell-fish]')
  await measure('sale',700)
  await page.click('#close')
  await page.click('#audio')
  await page.waitForTimeout(520)
  await read()
  await page.keyboard.press('Space')
  await phase('waiting_bite')
  await measure('mutedCastAndSplash',440,true)
  await page.keyboard.press('b')
  await phase('idle')
  await page.click('#audio')
  await measure('unmute',620)
  await page.mouse.move(800,227)
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>window.pondReport().game.charge>=.99)
  await page.keyboard.up('Space')
  // Discard the louder launch whistle before measuring the rim tap.
  await page.waitForTimeout(501)
  await read()
  await page.waitForFunction(()=>window.pondReport().game.shot.bumped)
  await measure('soft_rim',139)
  await page.keyboard.press('b')
  await phase('idle')
  const main=await read()
  // The repeated cash earning / unlock flow is independently exercised in
  // endurance.mjs. A second isolated audio case starts on an eligible ticket.
  await page.evaluate(()=>{
    const key='cosmic-pond-mr.v1'
    const s=JSON.parse(localStorage.getItem(key))
    s.starCoins=145
    s.dexCatchCounts={dew_guppy:2,mint_moon:1,orchid_octo:1,crooked_king:1}
    localStorage.setItem(key,JSON.stringify(s))
  })
  await page.reload()
  await page.waitForFunction(()=>window.pondReport?.().fps>0)
  await page.keyboard.press('k')
  await page.click('[data-tab="pass"]')
  await page.waitForTimeout(680)
  await read()
  await page.click('[data-pass="pass_p2"]')
  await measure('stamp',780)
  await page.click('[data-tab="food"]')
  await page.click('[data-food="bubble_chum"].buy')
  await measure('sprinkle',710)
  const shop=await read()
  const runAt=async n=>{
    await page.evaluate(s=>localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(s)),passport(n))
    await page.reload()
    await page.waitForFunction(()=>window.pondReport?.().fps>0)
    await page.click('#audio')
    await page.waitForTimeout(730)
    await read()
  }
  await runAt(3)
  await page.waitForFunction(()=>window.pondReport().game.gimmick.cue==='inhale')
  await measure('inhale',790)
  await page.waitForFunction(()=>window.pondReport().game.gimmick.cue==='scream')
  await measure('scream',950)
  const cheese=await read()
  await runAt(4)
  await page.keyboard.press('q')
  await measure('boop_wave',545)
  const orbit=await read()
  await runAt(5)
  await page.keyboard.press('k')
  await measure('forward_gibberish',650)
  await page.click('#close')
  await page.waitForFunction(()=>window.pondReport().game.gimmick.timeReversed)
  await measure('reverse',680)
  const matchedReversal=await page.evaluate(()=>window.matchedReversal())
  assert(matchedReversal>16000,'bot audio clip was not reversed sample for sample')
  const {buses,sampleRate,overall}=await read()
  console.log('PASS',matchedReversal,'bot audio samples play in exact reverse order')
  const chicken=passport()
  chicken.m2.pending={instanceId:'test-squeak',speciesId:'rubber_carp',weightKg:.18,
    quirk:'none',crown:'none',caughtInPond:chicken.selectedPond}
  await page.evaluate(s=>localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(s)),chicken)
  await page.reload()
  await page.waitForFunction(()=>window.pondReport?.().fps>0)
  await page.click('#audio')
  await body('dangling')
  await page.keyboard.press('g')
  await body('held')
  await page.waitForTimeout(1400)
  await read()
  await page.keyboard.press('g')
  await measure('squeeze_chicken',615)
  const peak=Math.max(overall,main.overall,shop.overall,cheese.overall,orbit.overall,(await read()).overall)
  assert(peak<1)
  return {source:'offline HTML',method:'AnalyserNode sample peaks at final gain',eligibleFixture:['stamp','sprinkle'],
    worldFixtures:[3,4,5],handFixture:'rubber_carp',buses,sampleRate,overall:peak,matchedReversal,quietBeforeUnwind,peaks}
}
