import { CylinderGeometry, Group, Mesh, OrthographicCamera, Vector3 } from 'three'
import { FISH_CATALOG_SUMMARY } from '../types/contracts'
import { POND_STAGES, RARITY_NAME, pondFish } from '../gameplay/Angling'
import { FIRST_CATCH, fishGeometry } from '../assets/ProceduralToyFishBuilder'
import { glove, PlanetTuner, ToyFishingRod, toyMesh } from '../assets/Handheld'
import { Parts, CREAM, Paint } from '../assets/Parts'
import { ToyFlatCelShader } from '../shaders/ToyFlatCelShader'

const colors=[0xffb49b,0xc1aaed,0x88c8ef,0x70dacc,0xffcf70,0xffbb66,0x72cabb,0xffbd70,0xf5a7c7]
const names=['歪皇冠长脚呆王鱼','蘑菇头八爪啵','彗星泡泡鳅','薄荷月饼鲽','露珠小跑鱼','溏心温泉拉面大鳗','迷你星球调频仪','糖果玩具钓竿','飘丢的粉色烤面包机']
const sizes=[.219,.23,.198,.229,.244,.196,2.1,1.07,.27]
const headings=[-.52,.33,-.74,.56,-.56,.97,-.24,-.26,.38]
const racks=POND_STAGES.slice(0,5).map((s,i)=>i===0?FIRST_CATCH.slice(0,6):[
  ...pondFish(s.id).slice().reverse(),FISH_CATALOG_SUMMARY[29+i]!,
])
racks.push(FISH_CATALOG_SUMMARY.filter(f=>f.pond==='any'))
const labels=['传说','稀有','稀有','普通','普通','传说','左手','右手','奇物']

function makeDisplay(index:number) {
  const b=new Parts(), stand=new Group(), model=new Group()
  const color=colors[index]!
  b.stick(color,0,-.071,0,0,-.019,0,.446,.466,48)
  b.part(new CylinderGeometry(1,1.024,1,48),CREAM,0,.001,0,.455,.04,.455,0,0,0,Paint.podium)
  const base=toyMesh(b)
  base.rotation.x=.32
  base.position.y=-.307
  let fish, planet
  if(index<6 || index===8){
    fish=new Mesh(fishGeometry(FIRST_CATCH[index===8?6:index]!),ToyFlatCelShader(false,true))
    fish.renderOrder=3
    model.add(fish)
  } else if(index===6){
    const tuner=PlanetTuner()
    planet=tuner.planet
    model.add(tuner.root,glove(-1))
    model.children.forEach(o=>o.position.y-=.036)
  } else {
    const rod=ToyFishingRod()
    model.add(rod.root,glove(1))
    model.children.forEach(o=>o.position.add(new Vector3(.06,-.247,.157)))
  }
  model.scale.setScalar(sizes[index]!)
  stand.add(base,model)
  const label=document.createElement('button')
  label.className='specimen'
  label.innerHTML='<span>'+labels[index]+'</span>'+names[index]
  document.getElementById('labels')!.append(label)
  return {stand,model,fish,planet,label,base,yaw:headings[index]!}
}

export class AssetShowcase extends Group {
  readonly camera=new OrthographicCamera(-1,1,1,-1,.1,1000)
  private displays=Array.from({length:9},(_,i)=>makeDisplay(i))
  private heading=0
  private rack=0
  private readonly shelf=document.getElementById('shelf')!
  private pitch=0
  private focus=-1
  private size=0
  private drag=false
  private startX=0
  private startY=0
  private prevX=0
  private prevY=0
  private back=document.querySelector<HTMLButtonElement>('#all')!
  private oddity=document.querySelector<HTMLButtonElement>('#oddity')!
  constructor(canvas:HTMLCanvasElement) {
    super()
    this.camera.position.z=500
    this.displays.forEach((s,i)=>{
      this.add(s.stand)
      s.label.onclick=()=>this.select(i)
    })
    this.oddity.hidden=false
    this.oddity.onclick=()=>this.select(8)
    this.back.onclick=()=>this.select(-1)
    this.shelf.hidden=false
    this.shelf.innerHTML=['蘑菇','拉面','芝士','月球','磁带','奇物'].map((n,i)=>
      '<button data-rack="'+i+'" aria-pressed="'+(i===0)+'">'+n+'</button>').join('')
    this.shelf.onclick=e=>{
      const button=(e.target as Element).closest('button')
      if(button)this.choose(Number(button.dataset.rack))
    }
    window.addEventListener('keydown',e=>{
      if(e.code==='Escape')this.select(-1)
      if(e.code==='ArrowRight')this.choose((this.rack+1)%6)
      if(e.code==='ArrowLeft')this.choose((this.rack+5)%6)
    })
    canvas.onpointerdown=e=>{
      this.drag=true
      canvas.setPointerCapture(e.pointerId)
      this.startX=this.prevX=e.clientX
      this.startY=this.prevY=e.clientY
    }
    canvas.onpointermove=e=>{
      if(!this.drag) return
      this.heading+=(e.clientX-this.prevX)*.013
      this.pitch=Math.max(-1.28,Math.min(1.28,this.pitch+(e.clientY-this.prevY)*.008))
      this.prevX=e.clientX
      this.prevY=e.clientY
    }
    canvas.onpointerup=e=>{
      this.drag=false
      if(Math.hypot(e.clientX-this.startX,e.clientY-this.startY)>6) return
      for(const [i,d] of this.displays.entries()){
        if(!d.stand.visible) continue
        if(Math.hypot(d.stand.position.x-e.clientX,d.stand.position.y-innerHeight+e.clientY)<this.size*.57){
          this.select(i)
          break
        }
      }
    }
    canvas.onpointercancel=()=>{this.drag=false}
  }
  private choose(index:number){
    this.rack=index
    const list=racks[index]!
    for(const button of this.shelf.querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(Number(button.dataset.rack)===index))
    }
    for(let i=0;i<6;i++){
      const d=this.displays[i]!,spec=list[i]!
      d.fish!.geometry=fishGeometry(spec)
      const eel=spec.bodyArchetype==='capsule_eel'
      d.model.scale.setScalar(index?eel?.207:spec.pond==='any'?.264:.231:sizes[i]!)
      const yaw=spec.pond==='any'?.19:eel?.88:.51
      d.yaw=index?yaw*(i%2?-1:1):headings[i]!
      d.label.className='specimen '+spec.rarity
      d.label.innerHTML='<span>'+RARITY_NAME[spec.rarity]+'</span>'+spec.nameZh
    }
    document.getElementById('subtitle')!.textContent=index===0?'玩具陈列':index===5?'乱入奇物':POND_STAGES[index]!.name
    this.select(-1)
  }
  private select(i:number) {
    this.focus=i===this.focus?-1:i
    this.back.hidden=this.focus<0
    this.oddity.hidden=this.focus>=0||this.rack!==0
    this.shelf.hidden=this.focus>=0
    this.pitch=this.heading=0
    this.resize()
  }
  resize(){
    const w=innerWidth,h=innerHeight,c=this.camera
    c.left=0
    c.bottom=0
    c.top=h
    c.right=w
    c.updateProjectionMatrix()
    const count=this.rack?6:8,cols=this.focus>=0?1:w/h>1.16?count/2:2,rows=this.focus>=0?1:count/cols
    const head=h<620?80:103, bottom=this.focus<0?(h<620?65:98):44
    const space=Math.min(w*.93/cols,(h-head-bottom)/rows)
    this.size=space*.8
    const dx=Math.min((w-26)/cols,1.25*space),dy=(h-head-bottom)/rows
    this.displays.forEach((d,i)=>{
      const x=w/2+((i%cols)-(cols-1)/2)*dx
      const y=head+dy*(this.focus>=0?.46:Math.floor(i/cols)+.445)
      d.stand.visible=this.focus<0 ? i<count : this.focus===i
      d.label.hidden=!d.stand.visible
      d.label.style.left=x+'px'
      d.label.style.top=(y+this.size*.558)+'px'
      d.stand.position.set(x,h-y,0)
      d.stand.scale.setScalar(this.size)
    })
  }
  update(t:number) {
    for(let i=0;i<this.displays.length;i++){
      const d=this.displays[i]!
      if(!d.stand.visible) continue
      d.model.rotation.set((i===5?.26:.11)+this.pitch,this.heading+d.yaw+.12*Math.sin(t*.83+i),i===7?.465:Math.sin(t*1.6+i)*.047)
      d.model.position.y=.056+.022*Math.sin(t*1.7+i)
      if(d.fish) d.fish.material.uniforms.uWigglePhase!.value=t*4+i
      if(d.planet) d.planet.rotation.y=t*.66
    }
  }
}
