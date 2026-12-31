import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { readdir, stat, readFile, mkdir, writeFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import assert from 'node:assert/strict'

// Vite's TS loader runs locally in middleware mode. No socket or GPU is needed.
const vite=await createServer({configFile:false,appType:'custom',logLevel:'error',
  server:{middlewareMode:true,hmr:false,watch:null,ws:false},optimizeDeps:{noDiscovery:true}})
const load=name=>vite.ssrLoadModule('/src/'+name+'.ts')
const textures=new Set()
function stats(...models) {
  let triangles=0,calls=0
  for(const root of models) root.traverse(node=>{
    if(!node.isMesh) return
    assert(!node.castShadow)
    const g=node.geometry, material=node.material
    assert(!Array.isArray(material),'multi-material meshes require explicit draw accounting')
    const n=(g.index??g.getAttribute('position')).count
    triangles+=n/3*(node.isInstancedMesh?node.count:1)
    calls++
    if(material.transparent && material.side===2 && !material.forceSinglePass) calls++
    for(const u of Object.values(material.uniforms??{})) if(u.value?.isTexture) textures.add(u.value)
    for(const prop of Object.values(material)) if(prop?.isTexture) textures.add(prop)
  })
  return {triangles,calls}
}
const measurements={}
function check(label,count,limit) {
  assert(Number.isFinite(count) && count>0 && count<=limit,label+' exceeds budget: '+count+'/'+limit)
  measurements[label]={count,limit}
  console.log('PASS',label,count+'/'+limit)
}
async function sizeOf(dir){
  let bytes=0
  for(const e of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,e.name)
    if(e.isDirectory()) bytes+=await sizeOf(path)
    else {
      assert(['.css','.html','.js','.svg'].includes(extname(path)),'Unmeasured static asset: '+path)
      bytes+=(await stat(path)).size
    }
  }
  return bytes
}
try {
  const {PERF_BUDGETS:B,FISH_CATALOG_SUMMARY,POND_WORLD_IDS}=await load('types/contracts')
  const {M35_LIMITS}=await load('types/contracts-m35')
  const {BoopBot}=await load('assets/BoopBot')
  const {HeldTools,glove,ToyFishingRod}=await load('assets/Handheld')
  const {ProceduralToyFishBuilder}=await load('assets/ProceduralToyFishBuilder')
  const {Drawing}=await load('spatial/Drawing')
  const {LivingRoom}=await load('sim/LivingRoom')
  const {DeskPreview}=await load('assets/DeskPreview')
  const {FishingSession}=await load('gameplay/FishingSession')
  const {SpatialUI}=await load('interface/SpatialUI')
  const {PerspectiveCamera}=await import('three')
  const draw=new Drawing(()=>{}), tools=new HeldTools()
  const {pond,desk,guide}=draw
  const {left,right,tuner}=tools
  const game=new FishingSession(draw,tools,new PerspectiveCamera())
  const ui=new SpatialUI(game)
  game.body.use(FISH_CATALOG_SUMMARY.reduce((a,b)=>ProceduralToyFishBuilder(a).index.count>ProceduralToyFishBuilder(b).index.count?a:b))
  const play=[pond,desk,guide,left,right,game.world,ui]
  const room=new LivingRoom(draw.focus.uniforms)
  assert.deepEqual(stats(draw.focus.curtain),{calls:1,triangles:2})
  assert.equal(draw.focus.curtain.material.uniforms.uFocusDim,draw.focus.uniforms.uFocusDim)
  assert.equal(stats(room).calls,2,'one floor and one furnished room with ceiling')
  assert.equal(stats(game.market.mesh).calls,1,'market and dex must share one quad')
  const sheet=game.market.mesh.material.uniforms.uSheet.value.image
  check('Shared BoopMart and dex canvas (px)',Math.max(sheet.width,sheet.height),512)
  // The UI pages sample four local colour + alpha atlases in HTML and
  // draw the same portraits onto uSheet. Check their actual WebP headers.
  const sourceSheets=(await readdir('src/interface')).filter(file=>/^fish-\d+\.webp$/.test(file)).sort()
  assert.equal(sourceSheets.length,Math.ceil(FISH_CATALOG_SUMMARY.length/9))
  for(const name of sourceSheets){
    const data=await readFile(join('src/interface',name))
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X')
    assert(data[20]&16,name+' needs transparency')
    const width=data.readUIntLE(24,3)+1,height=data.readUIntLE(27,3)+1
    assert.equal(width,height)
    assert.equal(width%3,0)
    check(name+' (px)',width,512)
  }
  for (const [label,model,max] of [
    ['Left glove',glove(-1),850],['Right glove',glove(1),850],
    ['Planet tuner',tuner.root,800],['Rod',ToyFishingRod().root,950],['Reef incl. fish',pond,16000],['Desk assembly',new DeskPreview(),1800],['BoopBot',new BoopBot(),700],
  ]) check(label,stats(model).triangles,max)
  check('Desk + reader',stats(new DeskPreview()).triangles+desk.terminal.index.count/3,1800)
  assert.equal(stats(desk).calls,3,'shared base and terminals, fish, glass')
  // Include both the packed stowed part (hidden when fishing) and the
  // moving float plus all 11 ribbon segments in the 950-triangle limit.
  check('Packed rod + both floats + working line',stats(ToyFishingRod().root,game.rig).triangles,950)
  for(const f of FISH_CATALOG_SUMMARY) {
    check(f.id,ProceduralToyFishBuilder(f).index.count/3,550)
    const tank=Array.from({length:8},(_,i)=>({instanceId:'audit-'+i,speciesId:f.id,weightKg:f.baseWeightKg,quirk:'none'}))
    desk.fill(tank)
  }
  const {FOSSIL}=await load('gameplay/CatchBody')
  check('Glowing fossil',FOSSIL.index.count/3,550)
  // Both eyes, full stroke and FX buffers, every desk slot and tool,
  // including temporarily hidden geometry. The scenery changes mid-morph.
  game.fx.mesh.count=60
  pond.openOrMovePond([0,0,0],1,POND_WORLD_IDS[0])
  pond.update(.5)
  for(const [index,world] of POND_WORLD_IDS.slice(0,5).entries()){
    const stage='P'+(index+1)
    pond.switchPondWorld(world)
    pond.update(.45)
    game.actors.setWorld(world)
    assert.equal(pond.reef.worldId,world)
    check(stage+' pond incl. actors and full school',stats(pond,game.actors).triangles,16000)
    for(const [name,models] of [['MR',[...play,draw.focus.curtain]],['VR fallback',[...play,room]]]){
      const {triangles,calls}=stats(...models)
      check(stage+' '+name+' stereo calls',calls*2,name==='MR'?M35_LIMITS.mr:M35_LIMITS.vr)
      check(stage+' '+name+' stereo triangles',triangles*2,B.MR_MAX_TRIANGLES)
    }
  }
  let maxDimension=0
  for(const tex of textures) maxDimension=Math.max(maxDimension,tex.image.width,tex.image.height)
  check('Max texture dimension (px)',maxDimension,B.MAX_TEXTURE_DIMENSION)
  check('All dist bytes',await sizeOf('dist'),B.MAX_TOTAL_ASSET_BYTES)
  const pkg=JSON.parse(await readFile('package.json','utf8'))
  assert.deepEqual(Object.keys(pkg.dependencies),['three'])
  const offlineSHA256=createHash('sha256').update(await readFile('dist/星塘开洞.html')).digest('hex')
  await mkdir('docs/captures/m36',{recursive:true})
  const report={offlineSHA256,limits:M35_LIMITS,measurements}
  await writeFile('docs/captures/m36/assets.json',JSON.stringify(report,null,2)+'\n')
} finally { await vite.close() }
