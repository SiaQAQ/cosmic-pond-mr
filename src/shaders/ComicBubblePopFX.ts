import {
  InstancedBufferAttribute, InstancedMesh, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three'
import { CanvasArt } from './CanvasArt'
import { outputColor } from './ToyFlatCelShader'

const WORDS=['BOOP!','YOINK!','SPLASH!','?!','POP!'] as const
const fills=['#ffda67','#ff9e92','#83e2d6','#e2c6fc','#fff8c7']
const count=36
function bake(){
  const atlas=new CanvasArt(512,512)
  const c=atlas.ctx
  if(!c) return atlas
  for(let i=0;i<8;i++){
    c.save()
    c.translate(i%2*256+128,Math.floor(i*.5)*128+64)
    if(i<5) {
      c.fillStyle=fills[i]!
      c.strokeStyle='#fff9e7'
      c.lineWidth=7
      c.lineJoin='round'
      c.beginPath()
      c.roundRect(-114,-49,228,86,42)
      c.moveTo(-26,30)
      c.lineTo(-45,53)
      c.lineTo(1,30)
      c.stroke()
      c.fill()
      c.textBaseline='middle'
      c.textAlign='center'
      c.fillStyle='#284756'
      c.font='italic 1000 55px Arial Rounded MT Bold, Arial, sans-serif'
      c.fillText(WORDS[i]!,-3,-1,193)
    }else if(i===5) {
      c.fillStyle='#b9fffa'
      c.beginPath()
      c.ellipse(0,0,66,54,0,0,Math.PI*2)
      c.fill()
      c.fillStyle='white'
      c.beginPath()
      c.ellipse(-23,-21,17,11,-.5,0,Math.PI*2)
      c.fill()
    }else{
      c.beginPath()
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,r=j%2?16:56
        c.lineTo(Math.cos(a)*r*1.52,Math.sin(a)*r)
      }
      c.closePath()
      c.fillStyle=i===6?'#ffda69':'#fff7dd'
      c.fill()
    }
    c.restore()
  }
  atlas.refresh()
  return atlas
}

class Pop {
  readonly pos=new Vector3()
  readonly velocity=new Vector3()
  age=1
  life=0
  size=0
  tile=0
  angle=0
  add(tile:number,x:number,y:number,z:number,size:number,life:number) {
    this.pos.set(x,y,z)
    this.size=size
    this.tile=tile
    this.life=life
    this.age=0
    this.angle=(Math.random()-.5)*.24
    this.velocity.setScalar(0)
  }
}

/** Fixed event pool. A single instanced, alpha-blended draw contains the
 * words as well as their fountain of droplets and short-lived sparkles. */
export class ComicBubblePopFX {
  private readonly pool=Array.from({length:count},()=>new Pop())
  private cursor=3
  private word=0
  private info=new InstancedBufferAttribute(new Float32Array(count*4),4)
  readonly mesh:InstancedMesh
  constructor(){
    const g=new PlaneGeometry(1,1)
    g.setAttribute('tileInfo',this.info)
    this.mesh=new InstancedMesh(g,new ShaderMaterial({
      name:'Comic Bubble Pop',transparent:true,depthWrite:false,
      uniforms:{uSheet:{value:bake().texture}},
      vertexShader:`
        attribute vec4 tileInfo;
        varying vec2 vUV;
        varying float vAlpha;
        uniform sampler2D uSheet;
        void main(){
          float k=tileInfo.x,a=tileInfo.w;
          vUV=(vec2(mod(k,2.),3.-floor(k*.5))+uv)*vec2(.5,.25);
          vAlpha=tileInfo.z;
          vec4 mv=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          vec2 shape=k<5.?vec2(1.,.50):vec2(1.42,.90);
          mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*shape)*tileInfo.y;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        varying vec2 vUV;
        varying float vAlpha;
        uniform sampler2D uSheet;
        void main(){
          vec4 c=texture2D(uSheet,vUV);
          float alpha=c.a*vAlpha;
          vec3 col=c.rgb;
          ${outputColor}
        }`,
    }),count)
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    this.mesh.renderOrder=5
  }
  say(text:typeof WORDS[number],point:Vector3,size=.29){
    const p=this.pool[this.word]!
    this.word=(this.word+1)%3
    p.add(WORDS.indexOf(text),point.x,point.y+.073,point.z,size,.98)
    p.velocity.y=.166
  }
  burst(point:Vector3,stars=false,total=13,force=1){
    for(let i=0;i<total;i++){
      const p=this.pool[this.cursor++]!
      if(this.cursor===count) this.cursor=3
      const a=i*2.399963, speed=(.126+Math.random()*.37)*force
      p.add(stars?6+i%2:5,point.x,point.y+.015,point.z,(.027+Math.random()*.059)*force,.38+Math.random()*.34)
      p.velocity.set(Math.cos(a)*speed,(.57+Math.random()*.84)*force,Math.sin(a)*speed)
    }
  }
  clear(){
    for(let i=0;i<count;i++) this.pool[i]!.age=1
    this.mesh.visible=false
  }
  update(dt:number){
    let n=0
    const m=this.mesh.instanceMatrix.array
    for(let i=0;i<count;i++){
      const p=this.pool[i]!
      if(p.age>=p.life) continue
      p.age+=dt
      const u=Math.min(1,p.age/p.life)
      if(p.tile>=5) p.velocity.y-=dt*2.7
      p.pos.addScaledVector(p.velocity,dt)
      const scale=u<.15?Math.sin(u*12.69)*1.12:u<.27?1.06-.06*(u-.15)/.12:1
      const alpha=Math.min(1,(1-u)*4.8)
      m[n*16+12]=p.pos.x
      m[n*16+13]=p.pos.y
      m[n*16+14]=p.pos.z
      this.info.setXYZW(n,p.tile,p.size*scale*(.47+.53*alpha),alpha,p.angle)
      n++
    }
    this.mesh.visible=n>0
    this.mesh.count=n
    if(n){
      this.info.needsUpdate=true
      this.mesh.instanceMatrix.needsUpdate=true
    }
  }
}
