import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { auditTactile } from './audit-tactile.mjs'

// Deterministic engine samples in quiet water. The browser suites cover
// actual inputs and each planet's interruptions separately.
const vite=await createServer({configFile:false,appType:'custom',logLevel:'error',
  server:{middlewareMode:true,hmr:false,watch:null,ws:false},optimizeDeps:{noDiscovery:true}})
const load=name=>vite.ssrLoadModule('/src/'+name+'.ts')
const round=n=>+n.toFixed(4)
const limits=(r,prop)=>[Math.min(...r.map(x=>x[prop])),Math.max(...r.map(x=>x[prop]))]
try{
  const { FishingLoopEngine }=await load('gameplay/FishingLoopEngine')
  const { FISH_CATALOG_SUMMARY,POND_WORLD_IDS }=await load('types/contracts')
  const { OPEN_WATER }=await load('gameplay/Angling')
  const worlds=POND_WORLD_IDS.slice(0,5)
  const natives=FISH_CATALOG_SUMMARY.filter(f=>worlds.includes(f.pond))
  assert.equal(natives.length,25)
  function prepare(def,hz,tier=1,chum){
    const engine=new FishingLoopEngine(()=>.14)
    engine.rodTier=tier
    engine.chum=chum
    const rules={...OPEN_WATER,worldId:def.pond}
    engine.setPond(0,0,0,1,def.pond)
    engine.castLine([.2,1.3,1],[0,0,0],def.pond)
    for(let i=0;i<6*hz&&engine.getPhase()!=='bite_window';i++)engine.update(1/hz,rules)
    assert(engine.trySetHook(.6))
    // Control the species without changing line tension or catch progress.
    engine.fish=def
    function step(rate,motor=false){
      engine.applyReelInput(rate*2*Math.PI/hz,motor,1/hz)
      engine.update(1/hz,rules)
    }
    return {engine,step,rules}
  }
  const tests=[]
  for(const def of natives){
    for(const mode of ['crank','motor']){
      for(const hz of [72,90]){
        for(const tier of [1,2,3,4])for(const chum of [undefined,'calm_mint_drops']){
          const {engine,step}=prepare(def,hz,tier,chum)
          let n=0,turns=0
          while(engine.attached&&n<14*hz){
            step(mode==='crank'&&engine.getLineTension()<.73?1:0,mode==='motor')
            n++
            turns+=engine.signedTurns
          }
          assert.equal(engine.getPhase(),'popped_into_room')
          tests.push({fish:def.id,group:def.rarity==='common'?'common':'rare+',mode,hz,tier,chum:chum??null,
            turns:round(turns),seconds:round(n/hz),cycle:round(engine.period),pull:round(engine.pullSeconds),rest:round(engine.period-engine.pullSeconds)})
        }
      }
    }
  }
  const summary=[]
  for(const group of ['common','rare+'])for(const tier of [1,2,3,4])for(const mode of ['crank','motor']){
    const s=tests.filter(x=>x.group===group&&x.tier===tier&&x.mode===mode)
    const turns=limits(s,'turns'),seconds=limits(s,'seconds')
    assert(turns[0]>=(group==='common'?6:8) && turns[1]<=(group==='common'?8:12))
    assert(seconds[0]>=6&&seconds[1]<=12)
    summary.push({group,tier,mode,n:s.length,turns,seconds})
    console.log(group,tier,mode,s.length,turns,seconds)
  }
  const warnings=[]
  for(const pond of worlds)for(const hz of [30,60,72,90,120]){
    const {engine,rules,step}=prepare(natives.filter(f=>f.pond===pond).sort((a,b)=>b.fightStrength-a.fightStrength)[0],hz)
    if(pond===worlds[2])rules.sunScreamState='screaming'
    let yellow=-1,red=-1
    for(let i=0;i<9*hz&&engine.attached;i++){
      step(2.4)
      if(yellow<0&&engine.getLineTension()>=.48)yellow=i
      if(red<0&&engine.getLineTension()>=.78)red=i
    }
    assert.equal(engine.getPhase(),'line_snapped')
    assert(yellow>=0&&red>yellow)
    const seconds=(red-yellow)/hz
    assert(seconds>=1.8&&seconds<=2.5)
    warnings.push({pond,hz,seconds:round(seconds)})
  }
  const cycle=limits(tests,'cycle'),pull=limits(tests,'pull'),rest=limits(tests,'rest'),yellow=limits(warnings,'seconds')
  assert(cycle[0]>=3.5&&cycle[1]<=5&&pull[0]>=1.5&&pull[1]<=2&&rest[0]>=2&&rest[1]<=3)
  assert.equal(tests.length,800)
  assert.equal(warnings.length,25)
  const folder='docs/captures/m36'
  await mkdir(folder,{recursive:true})
  const report={
    method:'25 natives × 2 inputs × 2 frame rates × 4 rods × plain or calm food. Crank 1 turn/s, rest above .73 or use motor. No interruptions.',
    warningMethod:'Strongest native per pond at 2.4 turns/s, tier 1 without braces or food. Screaming P3 and forward time P5.',
    tactile:await auditTactile(load),pull,rest,cycle,yellow,summary,warnings,tests,
  }
  await writeFile(folder+'/feel.json',JSON.stringify(report,null,2)+'\n')
  console.log('PASS',tests.length,'fights,',warnings.length,'overloads. Pull, rest, cycle, yellow',pull,rest,cycle,yellow)
}finally{await vite.close()}
