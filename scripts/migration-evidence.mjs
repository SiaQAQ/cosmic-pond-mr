import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

// Real M2, prototype, M2.5, M3 and M3.5 builds in disposable browser profiles.
// No fixture writes. Each older game makes its own
// save through normal play. Only the HTML changes when the page reloads.
const oldBuilds=process.argv.slice(2)
assert(oldBuilds.length>=1 && oldBuilds.length<=5,'Usage: node scripts/migration-evidence.mjs M2.html [prototype.html [M2.5.html [M3.html [M3.5.html]]]]')
const current=await readFile(resolve('dist/星塘开洞.html'))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const executablePath=[process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p && existsSync(p))
assert(executablePath,'Set CHROME_PATH or install Chromium')
const args=process.env.SOFTWARE_GL ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : []
const browser=await chromium.launch({executablePath,headless:true,args})
const evidence={browser:browser.version(),offlineSHA256:sha(current),runs:[]}
try {
  for(const [index,path] of oldBuilds.entries()){
    const source=await readFile(path)
    const name=['M2','prototype','M2.5','M3','M3.5'][index]
    const page=await browser.newPage({viewport:{width:1366,height:900}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const local='http://127.0.0.1/?sim=1'
    let html=source
    await page.route('**/*',route=>{
      if(route.request().url()===local) return route.fulfill({contentType:'text/html; charset=utf-8',body:html})
      return route.abort()
    })
    const ready=()=>page.waitForFunction(()=>window.pondReport?.().fps>0)
    const game=()=>page.evaluate(()=>window.pondReport().game)
    const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cosmic-pond-mr.v1')))
    const wait=(key,value)=>page.waitForFunction(([k,v])=>window.pondReport().game[k]===v,[key,value],{timeout:18000})
      .catch(async err=>{
        const {phase,body,progress,missed,coins}=await game()
        console.error(name,'waiting for',key,value,{phase,body,progress,missed,coins},errors)
        throw err
      })
    const press=key=>page.keyboard.press(key)
    let n=0
    const catchFish=async()=>{
      console.log(name,'cast',++n,'balance',(await game()).coins)
      await press('Space')
      await wait('phase','bite_window')
      await press('Space')
      await wait('phase','reeling_fight')
      await page.keyboard.down('a')
      await wait('body','leaping')
      await page.keyboard.up('a')
      await wait('body',index===0?'bouncing':'dangling')
      await press('g')
      await wait('body','held')
    }
    await page.goto(local)
    await ready()
    assert.equal(await save(),null)
    if(index>=2){
      const basket=async()=>{
        await press('b')
        await wait('phase','idle')
      }
      const sell=async()=>{
        await basket()
        await press('k')
        await page.click('[data-sell-fish]')
        await page.click('#close')
      }
      let count=0
      while(!(await game()).pass.canBuy){
        assert(count++<28,name+' ticket qualification took too long')
        await catchFish()
        await sell()
      }
      const price=(await game()).coins
      await press('k')
      await page.click('[data-tab=pass]')
      await page.click('[data-pass=pass_p2]')
      await page.waitForSelector('.stamp.issued')
      await page.click('#close')
      assert.equal((await game()).coins,price-120)
      await catchFish()
      await press('t')
      await wait('phase','idle')
      await wait('deskCount',1)
      await catchFish()
      await basket()
      await press('k')
      await page.click('[data-lock]')
      await page.click('#close')
      await catchFish()
      const before=await save()
      assert(before.shop.locked.length===1 && before.shop.basket.length===1 && before.m2.pending)
      assert.deepEqual(before.shop.unlockedPasses,['pass_p1','pass_p2'])
      assert.deepEqual(before.unlockedPonds,index===2?['shroomlight_reef']:['shroomlight_reef','cosmic_ramen_bowl'])
      if(index===3)assert(before.voyage && !before.dex)
      if(index===4)assert(before.voyage && before.dex?.schema===1)
      console.log(name,count,'normal catches for a paid stamp, balance',before.starCoins)
      html=current
      await page.reload()
      await ready()
      const loaded=await game()
      assert.equal(loaded.storage,'ok')
      assert.equal(loaded.pending,before.m2.pending.instanceId)
      assert.deepEqual(loaded.tankFish,before.m2.tank)
      assert.deepEqual(loaded.shop,before.shop)
      assert.deepEqual(loaded.unlockedPonds,['shroomlight_reef','cosmic_ramen_bowl'])
      assert.equal(loaded.coins,before.starCoins)
      assert.equal(loaded.voyage.rounds[0],before.shop.ordersCompleted)
      assert.equal(loaded.voyage.partial[0],before.shop.orderProgress)
      assert.deepEqual(loaded.dex,before.dexCatchCounts)
      if(index>=3)assert.deepEqual(loaded.voyage,before.voyage)
      assert.deepEqual(loaded.pendingFish,before.m2.pending)
      assert.equal(loaded.body,'dangling')
      // No rewrite on load. New records are persisted only on normal play.
      assert.deepEqual(await save(),before)
      const weights={...before.dex?.smallestKg}
      for(const f of [...before.m2.tank,...before.shop.basket,before.m2.pending,...Object.values(before.bestCatchBySpecies)]){
        weights[f.speciesId]=Math.min(f.weightKg,weights[f.speciesId]??Infinity)
      }
      assert.deepEqual(loaded.smallestKg,weights)
      await press('g')
      await wait('body','held')
      await basket()
      await press('p')
      assert.equal(await page.locator('[data-pass=pass_p2]').count(),0)
      await page.click('[data-travel=cosmic_ramen_bowl]')
      await wait('travelling',false)
      await page.reload()
      await ready()
      const after=await save()
      assert.equal((await game()).scenery,'cosmic_ramen_bowl')
      assert.deepEqual(after.shop.basket,[...before.shop.basket,before.m2.pending])
      assert.deepEqual(after.shop.locked,before.shop.locked)
      assert.deepEqual(after.m2.tank,before.m2.tank)
      assert.equal(after.m2.pending,null)
      assert.equal(after.voyage.partial[0],before.shop.orderProgress)
      if(index>=3)assert.deepEqual(after.voyage,before.voyage)
      if(index===4)assert.deepEqual(after.dex,before.dex)
      assert.deepEqual(after.dex.smallestKg,weights)
      assert.equal(after.dex.schema,1)
      for(const key of ['baits','fedIds','foodBuffs'])assert.deepEqual(after.m2[key],before.m2[key])
      for(const key of ['unlockedPasses','ordersCompleted','stardust','activeChum','clueMisses'])assert.deepEqual(after.shop[key],before.shop[key])
      for(const field of ['starCoins','keyPartsCollected','dexCatchCounts','bestCatchBySpecies','rodTier','tunerTier','equippedBait'])
        assert.deepEqual(after[field],before[field],field+' changed during travel')
      assert.deepEqual(errors,[])
      evidence.runs.push({name,beforeSHA256:sha(source),normalCatchesToStamp:count,
        balanceBeforeTicket:price,coins:after.starCoins,preserved:before.shop,initialPonds:before.unlockedPonds,
        loadedPonds:loaded.unlockedPonds,selectedPond:after.selectedPond,
        tank:after.m2.tank,pendingBefore:before.m2.pending,basketAfter:after.shop.basket,
        oldFieldsPreserved:true,oldVoyageChecked:index>=3,oldBookChecked:index===4,unchangedBeforeInput:true,book:after.dex,secondCharge:before.starCoins-after.starCoins,errors})
      await page.close()
      console.log('PASS',name,'paid ticket → M3.6, unchanged balance, records, locks, basket, pending catch and playable ramen')
      continue
    }
    await catchFish()
    await press('s')
    if(index){
      await page.click('[data-sell-pending]')
      await page.click('#close')
    }
    await wait('phase','idle')
    assert((await game()).coins>0)
    await catchFish()
    await press('f')
    await wait('phase','idle')
    await wait('deskCount',1)
    await catchFish()
    const before=await save()
    assert(!before.shop)
    assert(before.m2.pending && before.m2.tank.length===1 && before.starCoins>0)
    console.log(name,'earned',before.starCoins,'tank',before.m2.tank[0].speciesId,'pending',before.m2.pending.speciesId)
    html=current
    await page.reload()
    await ready()
    const loaded=await game()
    assert.equal(loaded.storage,'ok')
    assert.equal(loaded.body,'dangling')
    assert.equal(loaded.pending,before.m2.pending.instanceId)
    assert.equal(loaded.coins,before.starCoins)
    assert.deepEqual(loaded.tankFish,before.m2.tank)
    assert.deepEqual(loaded.shop.unlockedPasses,['pass_p1'])
    assert.equal(loaded.basket,0)
    await press('g')
    await wait('body','held')
    await press('b')
    await wait('basket',1)
    await page.reload()
    await ready()
    const after=await save()
    for(const key of ['version','starCoins','selectedPond','unlockedPonds','keyPartsCollected','bossCleared','rodTier',
      'tunerTier','reelMode','equippedBait','dexCatchCounts','bestCatchBySpecies','aquariumFishSpecies']){
      assert.deepEqual(after[key],before[key],name+' '+key)
    }
    for(const key of ['tank','baits','fedIds','foodBuffs']){
      if(before.m2[key]!==undefined) assert.deepEqual(after.m2[key],before.m2[key],name+' m2.'+key)
    }
    assert.equal(after.m2.pending,null)
    assert.deepEqual(after.shop.basket,[before.m2.pending])
    assert.equal((await game()).quote.count,2)
    assert.equal(after.dex.schema,1)
    assert.deepEqual((await game()).smallestKg,after.dex.smallestKg)
    assert.deepEqual(errors,[])
    evidence.runs.push({name,beforeSHA256:sha(source),coins:before.starCoins,catches:before.dexCatchCounts,
      tank:after.m2.tank,pendingBefore:before.m2.pending,basketAfter:after.shop.basket,
      restoredBody:loaded.body,oldFieldsPreserved:true,book:after.dex,unusedPending:null,errors})
    await page.close()
    console.log('PASS',name,'→ M3.6. Verified both original instances, currency, records and reload.')
  }
  await mkdir('docs/captures/m36',{recursive:true})
  await writeFile('docs/captures/m36/migration.json',JSON.stringify(evidence,null,2)+'\n')
}finally{
  await browser.close()
}
