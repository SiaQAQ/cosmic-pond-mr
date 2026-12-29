import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {build} from 'vite'
import assert from 'node:assert/strict'

// Standalone local build step. The game has no second camera or offscreen
// WebGL pass. Each 510² sheet serves both DOM and the headset canvas.
const source=`
import {WebGLRenderer,Mesh,Scene,OrthographicCamera,Box3,Vector3} from 'three'
import {FISH_CATALOG_SUMMARY} from '/src/types/contracts.ts'
import {ToyFlatCelShader} from '/src/shaders/ToyFlatCelShader.ts'
import {ProceduralToyFishBuilder} from '/src/assets/ProceduralToyFishBuilder.ts'
window.bake=()=>{
  const renderer=new WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.1,65)
  const material=ToyFlatCelShader(false,true)
  const cell=170,sheets=[],atlas=document.createElement('canvas'),ctx=atlas.getContext('2d')
  atlas.width=atlas.height=cell*3
  ctx.imageSmoothingQuality='high'
  renderer.setSize(510,510)
  renderer.setClearColor(0,0)
  camera.position.z=16
  for(const [i,spec] of FISH_CATALOG_SUMMARY.entries()){
    if(i%9===0)ctx.clearRect(0,0,510,510)
    const mesh=new Mesh(ProceduralToyFishBuilder(spec),material)
    scene.add(mesh)
    const eel=spec.bodyArchetype==='capsule_eel',flat=spec.bodyArchetype==='flat_pancake'
    const yaw=spec.pond==='any'?.23:eel?.89:spec.bodyArchetype==='octo_blob'?.29:.56
    mesh.rotation.set(flat?.39:.18,yaw+(i%3)*.035,i%2?-.08:.071)
    const box=new Box3().setFromObject(mesh,true),size=box.getSize(new Vector3())
    const k=1.838/Math.max(size.x,size.y)
    mesh.position.copy(box.getCenter(new Vector3())).multiplyScalar(-k)
    mesh.scale.setScalar(k)
    renderer.render(scene,camera)
    const x=i%3*cell,y=Math.floor(i%9/3)*cell
    ctx.drawImage(renderer.domElement,x,y,cell,cell)
    const pixels=ctx.getImageData(x,y,cell,cell).data
    let visible=0
    for(let n=3;n<pixels.length;n+=4)if(pixels[n]>128)visible++
    if(visible<1500||visible>25500)throw Error(spec.id+' invalid coverage '+visible)
    if(i%9===8||i+1===FISH_CATALOG_SUMMARY.length)sheets.push(atlas.toDataURL('image/webp',.96))
    scene.remove(mesh)
    mesh.geometry.dispose()
  }
  material.dispose()
  renderer.dispose()
  return sheets
}`
const result=await build({configFile:false,logLevel:'error',plugins:[{
  name:'fish-portraits',resolveId:id=>id==='pond-icons'?id:null,load:id=>id==='pond-icons'?source:null,
}],build:{write:false,target:'esnext',rollupOptions:{input:'pond-icons',output:{format:'iife'}}}})
const executablePath=[process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p))
const browser=await chromium.launch({executablePath,headless:true})
try{
  const page=await browser.newPage()
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())})
  await page.addScriptTag({content:result.output[0].code})
  const sheets=await page.evaluate(()=>window.bake())
  assert.equal(sheets.length,4)
  for(const [id,data] of sheets.entries()){
    assert(data.startsWith('data:image/webp;base64,'))
    const bytes=Buffer.from(data.split(',')[1],'base64')
    await writeFile('src/interface/fish-'+id+'.webp',bytes)
    console.log('Sheet',id,bytes.length,'bytes')
  }
}finally{await browser.close()}
