import assert from 'node:assert/strict'
import { passport,planets } from './world-evidence.mjs'

// A legacy eight-resident tank isolates very rare props and opposite size
// records. No console inventory commands, time changes or production flags.
export async function oddityEvidence({page,visit,read,shoot}){
  const seed=passport()
  const records=[
    ['rubber_carp',.18],['mini_angler_toy',.15],
    ['dew_guppy',.18,'just_woke_up','mini_gold'],['dew_guppy',.42,'shiny_pastel','giant_gold'],
    ['pink_toaster',1.7,'static_fuzzy'],['lonely_sock',.06,'monday_blues'],
    ['tiny_ufo_mug',.35,'socially_anxious'],['expired_ticket',.01],
  ].map(([speciesId,weightKg,quirk='none',crown='none'],i)=>({
    speciesId,weightKg,crown,quirk,caughtInPond:planets[0],instanceId:'toy-'+i,
  }))
  seed.m2.tank=records
  for(const f of records){
    seed.aquariumFishSpecies.push(f.speciesId)
    seed.dexCatchCounts[f.speciesId]=(seed.dexCatchCounts[f.speciesId]??0)+1
    seed.bestCatchBySpecies[f.speciesId]=f
  }
  await visit('sim=1')
  await page.evaluate(s=>localStorage.setItem('cosmic-pond-mr.v1',JSON.stringify(s)),seed)
  await visit('sim=1')
  const game=async()=>(await read()).game
  const body=b=>page.waitForFunction(b=>window.pondReport().game.body===b,b,{timeout:5000})
  const key=k=>page.keyboard.press(k)
  const shot=(name,ms)=>shoot('sim_'+name,1,false,ms)
  const take=async i=>{
    await key('k')
    await page.locator('[data-fish]').first().click()
    await body('held')
    assert.deepEqual((await game()).pendingFish,records[i])
  }
  await page.click('#audio')
  await key('t')
  await shot('oddity_tank',770)
  assert.equal((await game()).deskCount,8)
  await take(0)
  await page.waitForTimeout(740)
  await key('g')
  await shot('squeak',35)
  await key('t')
  await body('hidden')
  await take(1)
  await shot('angler',685)
  await key('b')
  await body('to_basket')
  await shot('angler_dive',430)
  await body('hidden')
  assert.deepEqual((await game()).shop.basket,[records[1]])
  for(const [i,name] of [[2,'mini_crown'],[3,'giant_crown']]){
    await take(i)
    await shot(name,570)
    assert((await page.locator('#mass').textContent()).includes(i===2?'掌心迷你冠':'巨无霸金冠'))
    assert((await game()).speech.length>0)
    await key('t')
    await body('hidden')
  }
  await page.reload()
  await page.waitForFunction(()=>window.pondReport?.().fps>0)
  const final=await game()
  assert.equal(final.storage,'ok')
  assert.equal(final.pending,null)
  assert.deepEqual(final.shop.basket,[records[1]])
  assert.equal(final.tankFish.length,7)
  assert.deepEqual(final.dex,seed.dexCatchCounts)
  assert.equal(final.voyage.stamps.dew_guppy,1|2|16|64)
  assert.equal(final.coins,seed.starCoins)
  const ids=[...final.tankFish,...final.shop.basket].map(f=>f.instanceId)
  assert.deepEqual(ids.sort(),records.map(f=>f.instanceId).sort())
  console.log('PASS six oddities, squeak, return dive, both crown sizes, eight distinct instances after reload')
}
