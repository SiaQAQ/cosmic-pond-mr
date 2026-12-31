import assert from 'node:assert/strict'
import {build} from 'vite'
import {resolve} from 'node:path'
import {writeFile} from 'node:fs/promises'

// Bundle the observer only in memory. It uses the game's real materials,
// cabinet, collision-aware opening action and projection, with its own
// camera. No scripts or debug setters are injected into the shipping build.
export async function desktopEvidence({browser,base,path,results,save}){
  const buildResult=await build({configFile:false,logLevel:'error',build:{
    target:'esnext',write:false,assetsInlineLimit:1000000,
    rollupOptions:{input:resolve('scripts/desktop-view.mjs'),output:{inlineDynamicImports:true}},
  }})
  const script=buildResult.output.find(f=>f.type==='chunk')
  assert(script && !script.imports.length)
  const page=await browser.newPage({viewport:{width:1600,height:960}})
  const errors=[]
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.addInitScript(seed=>localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(seed)),save)
  const url=base+'observer'
  await page.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',
    body:'<!doctype html><meta charset="utf-8"><body><script type="module">'+script.code.replaceAll('</script','<\\/script')+'</script>'}))
  await page.goto(url)
  await page.waitForFunction(()=>window.captureObserver!==undefined,null,{timeout:8000})
  for(const key of ['market_front','market_side','dex_front','dex_side','focus_before','focus_after']){
    const {png,report}=await page.evaluate(key=>window.captureObserver(key),key)
    const name='desktop_space_'+key
    assert(report.webgl2 && report.stencil && report.withinBudget && report.drawCalls>0)
    if(!key.startsWith('focus')){
      const m=report.game.market
      assert.equal(m.tab,key.split('_')[0])
      assert(m.clearance>=.08 && m.scale>=.56 && m.scale<=.60)
      assert(m.position[1]-m.scale/2-report.deskHeight>=.08)
    }
    await writeFile(resolve(path,name+'.png'),Buffer.from(png.split(',')[1],'base64'))
    results[name]=report
    console.log(name,report.game.market?.clearance??report.luminance)
  }
  const a=results.desktop_space_focus_before,b=results.desktop_space_focus_after
  assert.equal(a.game.focusDim,0)
  assert.equal(b.game.focusDim,1)
  assert.deepEqual(a.pose,b.pose)
  for(const [key,expected] of [['reader',.45],['tank',.45],['floor',.55],['pond',1]]){
    const ratio=b.luminance[key].mean/a.luminance[key].mean
    console.log('luma after/before',key,ratio)
    assert(Math.abs(ratio-expected)<(key==='pond'?.12:.066),key+' '+ratio)
  }
  // Probe the curtain on its own. Lit geometry could otherwise hide a
  // dark fragment in the aperture and give a false positive visually.
  const tests=b.maskProbes=await page.evaluate(()=>window.verifyFocusMask())
  assert.equal(tests.length,12)
  for(const p of tests){
    assert(p.calls===1 && p.triangles===2 && p.clear>0 && p.top>0 && p.floor>0)
    assert.equal(p.maxInteriorAlpha,0,'MR column must not occlude the rim or a high P4 water pocket')
    assert(p.plateau>200 && p.feather>150 && Math.abs(p.maxAlpha/255-.45)<.003)
  }
  console.log('PASS',tests.length,'asymmetric eye projections,',tests.reduce((n,t)=>n+t.clear,0),'uncovered MR column samples')
  assert.deepEqual(errors,[])
  await page.close()
}
