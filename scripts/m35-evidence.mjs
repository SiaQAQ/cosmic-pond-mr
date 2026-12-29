import assert from 'node:assert/strict'
import { fromWorld, passport, planets } from './world-evidence.mjs'

// A legacy save in an isolated browser context gives both renderers the
// very same six fish. Sold oddities remain in the book. Never write into a
// user's profile or expose a cheat API on the running game.
export function iconProfile(){
  const s=passport(1,'gummy_worm')
  s.starCoins=846
  s.rodTier=2
  s.keyPartsCollected=[1]
  s.unlockedPonds=planets.slice(0,2)
  const fish=[
    ['dew_guppy',.18,'just_woke_up','mini_gold'],
    ['mint_moon',.41,'socially_anxious'],
    ['orchid_octo',.86,'static_fuzzy'],
    ['comet_loach',.63,'monday_blues'],
    ['crooked_king',2.4,'none'],
    ['dew_guppy',.42,'shiny_pastel','giant_gold'],
    ['pink_toaster',1.7,'static_fuzzy'],['rubber_carp',.18],
    ['lonely_sock',.06,'monday_blues'],['tiny_ufo_mug',.35,'socially_anxious'],
    ['expired_ticket',.01],['mini_angler_toy',.15,'just_woke_up'],
  ].map(([speciesId,weightKg,quirk='none',crown='none'],i)=>({
    speciesId,weightKg,quirk,crown,instanceId:'cards-'+i,caughtInPond:planets[0],
  }))
  for(const f of fish){
    s.dexCatchCounts[f.speciesId]=(s.dexCatchCounts[f.speciesId]??0)+1
    s.bestCatchBySpecies[f.speciesId]=f
  }
  s.m2.tank=fish.slice(3,6)
  s.aquariumFishSpecies=s.m2.tank.map(f=>f.speciesId)
  s.shop={schema:1,basket:fish.slice(0,3),locked:['cards-1'],activeChum:null,
    unlockedPasses:['pass_p1','pass_p2'],ordersCompleted:1,orderProgress:0,stardust:3,clueMisses:0}
  return s
}

export async function iconEvidence({page,visit,read,shoot,width,height}){
  await visit('sim=1')
  const save=iconProfile()
  await page.evaluate(s=>localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(s)),save)
  const check=async()=>{
    const overflow=await page.locator('#workshop').evaluate(root=>{
      const r=root.getBoundingClientRect(),body=root.querySelector('.shop-body')
      return Math.max(-r.left,-r.top,r.right-innerWidth,r.bottom-innerHeight,body.scrollWidth-body.clientWidth)
    })
    assert(overflow<=1,'dialog overflow '+overflow+' px')
  }
  for(const [w,h,prefix] of [[width,height,'desktop'],[390,844,'mobile'],[320,568,'compact']]){
    await page.setViewportSize({width:w,height:h})
    await visit('sim=1')
    const snap=async name=>{
      await check()
      if(prefix!=='compact')await shoot(prefix+'_'+name,1,false,255)
    }
    const state=await read()
    assert.equal(state.game.storage,'ok')
    assert.equal(state.game.deskCount,3)
    assert.equal(state.game.basket,3)
    await page.keyboard.press('t')
    await page.waitForTimeout(740)
    const home=await read()
    assert(home.game.bot[0]<home.game.tank[0] && home.game.tank[0]<home.game.reader[0])
    if(prefix!=='compact')await shoot(prefix+'_reader',1,false,140)
    // Click through the world camera, including the small handset layout.
    await page.mouse.click(...fromWorld(home,home.game.bot,w,h))
    await page.waitForSelector('#workshop[open] #order',{timeout:3500})
    assert.equal(await page.locator('#residents .fish-row').count(),6)
    assert.equal(await page.locator('#residents .favorite [data-sell-fish]:disabled').count(),1)
    assert.equal(await page.locator('#residents .size-medal').count(),2)
    assert.equal(await page.locator('#residents [data-to-tank]').count(),3)
    assert.equal(await page.locator('#residents [data-fish]').count(),3)
    await snap('market')
    await page.click('[data-tab=food]')
    assert.deepEqual(await page.locator('#foods .choose strong').allTextContents(),['快咬粉','稳线球','大鱼粮','闪光屑'])
    assert.deepEqual(await page.locator('#foods .cost').allTextContents(),['★25','★35','★50','★70'])
    await snap('food')
    await page.click('#lures')
    assert.equal(await page.locator('#baits .tile:visible').count(),6)
    await snap('lures')
    await page.click('[data-tab=pass]')
    assert.equal(await page.locator('#passes .ticket').count(),6)
    await snap('pass')
    await page.click('[data-tab=gear]')
    assert.equal(await page.locator('#tracks .tile').count(),2)
    await snap('gear')
    await page.click('#close')
    const desk=await read()
    await page.mouse.click(...fromWorld(desk,desk.game.readerScreen,w,h))
    await page.waitForSelector('#workshop[open] #dex-grid',{timeout:3500})
    assert.equal(await page.locator('[data-dex-page]').count(),6)
    assert.equal(await page.locator('#dex-count').textContent(),'11 / 31')
    assert.equal(await page.locator('[data-entry="0"] .won').count(),2)
    assert.equal(await page.locator('[data-entry="0"] .facets i').count(),2)
    await snap('dex')
    await page.click('[data-entry="0"]')
    const detail=await page.locator('#dex-detail').textContent()
    for(const text of ['露珠小跑鱼','0.18 kg','0.42 kg','大金 ✓','小金 ✓','操场'])assert(detail.includes(text),detail)
    await snap('entry')
    await page.click('[data-back]')
    for(let i=1;i<=5;i++){
      await page.click('[data-dex-page="'+i+'"]')
      const odd=i===5
      assert.equal(await page.locator('#dex-grid [data-entry]').count(),odd?6:5)
      assert.equal(await page.locator('.mystery [data-entry]:disabled .clue').count(),odd?0:5)
      if(i===1||odd)await snap(odd?'oddities':'silhouettes')
    }
    await page.click('#close')
    await page.click('#dex')
    await page.waitForSelector('#workshop[open] #dex-grid')
    await page.keyboard.press('Escape')
    await page.keyboard.press('j')
    await page.waitForSelector('#workshop[open] #dex-grid')
    await page.click('#close')
    const now=await read()
    assert.equal(now.game.coins,save.starCoins)
    assert.equal(now.game.pending,null)
    assert.deepEqual(now.game.shop.locked,save.shop.locked)
    console.log('PASS',w+'×'+h,'left and right terminals, four tabs, six dex pages, both crowns and no overflow')
  }
  await page.setViewportSize({width,height})
}
