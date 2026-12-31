import {
  InstancedBufferAttribute, InstancedMesh, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three'
import { CanvasArt } from './CanvasArt'
import { outputColor } from './ToyFlatCelShader'

const WORDS=['BOOP!','YOINK!','SPLASH!','?!','POP!'] as const
const fills=['#ffda67','#ff9e92','#83e2d6','#e2c6fc','#fff8c7']
const count=60
const sweets=[0xff8397,0x77fadb,0xffd770,0xc3acff,0xfbfff4,0x7dd5ff]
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
  tint=0xffffff
  gravity=0
  add(tile:number,x:number,y:number,z:number,size:number,life:number) {
    this.pos.set(x,y,z)
    this.tint=0xffffff
    this.gravity=tile>=5?2.7:0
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
  private cursor=4
  private word=0
  private live=0
  private info=new InstancedBufferAttribute(new Float32Array(count*4),4)
  private paint=new InstancedBufferAttribute(new Float32Array(count*3),3)
  readonly mesh:InstancedMesh
  constructor(){
    const g=new PlaneGeometry(1,1)
    g.setAttribute('tileInfo',this.info)
    g.setAttribute('paint',this.paint)
    this.mesh=new InstancedMesh(g,new ShaderMaterial({
      name:'Comic Bubble Pop',transparent:true,depthWrite:false,
      uniforms:{uSheet:{value:bake().texture}},
      vertexShader:`
        attribute vec4 tileInfo;
        attribute vec3 paint;
        varying vec4 vPaint;
        varying vec2 vPoint;
        varying vec2 vUV;
        varying float vAlpha;
        varying vec4 vBall;
        varying vec3 vPlane;
        uniform sampler2D uSheet;
        void main(){
          float k=tileInfo.x,a=tileInfo.w;
          vUV=(vec2(mod(k,2.),3.-floor(k*.5))+uv)*vec2(.5,.25);
          vAlpha=tileInfo.z;
          if(k==14.){vUV.x=a;a=0.;}
          vPoint=position.xy*2.;
          vPaint=vec4(paint,k);
          vec4 mv=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          vec2 shape=k<5.?vec2(1.,.50):vec2(1.42,.90);
          vBall=vec4(mv.xyz,tileInfo.y*.5);
          if(k==13.){
            float d=length(mv.xyz);
            vec3 facing=-mv.xyz/max(.0001,d);
            vec3 side=normalize(cross(vec3(0.,1.,.0001),facing));
            vec3 rise=cross(facing,side);
            float ext=tileInfo.y*inversesqrt(max(.002,1.-vBall.w*vBall.w/max(.0001,d*d)));
            mv.xyz+=ext*(side*position.x+rise*position.y);
            vAlpha*=smoothstep(vBall.w+.015,vBall.w+.14,d);
          }
          else if(k==9. || k==16.) mv=modelViewMatrix*vec4(instanceMatrix[3].xyz+vec3(position.x,0.,-position.y)*tileInfo.y,1.);
          else mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*(k<8.?shape:vec2(1.)))*tileInfo.y;
          vPlane=mv.xyz;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        uniform mat4 projectionMatrix;
        varying vec2 vUV;
        varying float vAlpha;
        varying vec4 vBall;
        varying vec3 vPlane;
        varying vec2 vPoint;
        varying vec4 vPaint;
        uniform sampler2D uSheet;
        void main(){
          gl_FragDepth=gl_FragCoord.z;
          float k=vPaint.w, alpha=vAlpha;
          vec3 col=vPaint.rgb;
          if(k==13.){
            // Reconstruct a real sphere separately for each eye. Its front
            // rim stays in front of the fish while the centre remains clear.
            vec3 ray=normalize(vPlane);
            float b=dot(ray,vBall.xyz);
            float disc=b*b-dot(vBall.xyz,vBall.xyz)+vBall.w*vBall.w;
            if(disc<=0.||b<=0.)discard;
            vec3 hit=(b-sqrt(disc))*ray;
            vec3 n=normalize(hit-vBall.xyz);
            vec4 clip=projectionMatrix*vec4(hit,1.);
            gl_FragDepth=.5+.5*clip.z/clip.w;
            float fresnel=1.-abs(dot(n,ray));
            float rim=smoothstep(.57,.84,fresnel);
            vec2 q=vPoint;
            float r=length(q);
            float upper=1.-smoothstep(.011,.026,abs(r-.826));
            upper*=smoothstep(.72,.93,dot(normalize(q+.0001),vec2(-.52,.854)));
            float lower=(1.-smoothstep(.006,.013,abs(r-.877)))*smoothstep(.78,.93,dot(normalize(q+.0001),vec2(.418,-.908)));
            float shine=1.-smoothstep(.064,.094,length((q-vec2(-.385,.532))*vec2(.82,1.04)));
            shine+=1.-smoothstep(.02,.047,length(q-vec2(-.194,.671)));
            float glow=clamp(shine+.91*upper+.89*lower+rim,0.,1.);
            vec3 blue=mix(vec3(.30,.86,.956),vec3(.445,1.,.876),.5+.5*n.y);
            col=mix(blue,vec3(.94,1.,.994),glow);
            col=mix(col,vec3(1.,.803,.956),smoothstep(.23,.89,-n.y)*fresnel*.87);
            alpha*=min(.965,.103+.54*fresnel+.25*pow(fresnel,.38)+.75*glow);
          }else if(k<8.){
            vec4 c=texture2D(uSheet,vUV);
            alpha*=c.a;
            col*=c.rgb;
          }else{
            float r=length(vPoint);
            if(k==14.){
              // A compact power arc beside the rod blank, clear of the grip.
              float u=(atan(vPoint.y,-vPoint.x)+1.24)/2.48;
              float d=abs(r-.78);
              float ang=2.48*vUV.x-1.24;
              float bead=length(vPoint-vec2(-cos(ang),sin(ang))*.78);
              float fill=1.-smoothstep(.030,.064,d);
              float core=1.-smoothstep(.072,.11,bead);
              float band=step(0.,u)*step(u,1.);
              float tick=step(.93,cos(25.13274*u));
              col=mix(vec3(.03,.095,.15),mix(vec3(.65,.8,.82),col,step(u,vUV.x)),fill*band);
              col=mix(col,vec3(1.),max(tick*fill*band*.8,core));
              alpha*=max(band*(1.-smoothstep(.069,.103,d))*.92,1.-smoothstep(.11,.135,bead));
            }else if(k==16.){
              float a=atan(vPoint.y,vPoint.x);
              float foam=r+.068*sin(9.*a)+.028*cos(17.*a);
              float edge=1.-smoothstep(.028,.097,abs(foam-.74));
              float wash=1.-smoothstep(.03,.16,abs(foam-.58));
              col=mix(col,vec3(1.),edge);
              alpha*=edge+.34*wash;
            }else if(k==15.){
              float d=length(vec2(max(0.,abs(vPoint.x)-.40),vPoint.y));
              col=mix(col,vec3(.07,.22,.33),smoothstep(.23,.41,d)*.51);
              col=mix(col,vec3(1.),.43*(1.-smoothstep(.07,.19,d)));
              alpha*=1.-smoothstep(.35,.47,d);
            }else if(k<10.){
              float d=abs(r-.84);
              float ring=1.-smoothstep(.021,.052,d);
              if(k==9.) ring*=smoothstep(-.4,.15,cos(atan(vPoint.y,vPoint.x)*17.));
              alpha*=.89*ring+.31*(1.-smoothstep(0.,.16,d));
            }else if(k==10.){
              alpha*=1.-smoothstep(.85,.96,r);
              float spot=1.-smoothstep(.10,.19,length(vPoint-vec2(-.33,.42)));
              col=mix(col,vec3(1.),.86*spot+.42*smoothstep(.71,.81,r));
              alpha*=.56+.37*max(spot,smoothstep(.56,.73,r));
            }else if(k==11.){
              float d=.72+.18*cos(atan(vPoint.x,vPoint.y)*5.);
              alpha*=1.-smoothstep(d-.08,d,r);
              col+=.25*(1.-smoothstep(.28,.65,r));
            }else{
              alpha*=1.-smoothstep(.74,.87,max(abs(vPoint.x)*2.1,abs(vPoint.y)));
            }
          }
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
      if(this.cursor===count) this.cursor=4
      const a=i*2.399963, speed=(.126+Math.random()*.37)*force
      p.add(stars?6+i%2:5,point.x,point.y+.015,point.z,(.027+Math.random()*.059)*force,.38+Math.random()*.34)
      p.velocity.set(Math.cos(a)*speed,(.57+Math.random()*.84)*force,Math.sin(a)*speed)
    }
  }
  private next(){
    const p=this.pool[this.cursor++]!
    if(this.cursor===count) this.cursor=4
    return p
  }
  halo(point:Vector3,size:number,tank:boolean,full=false){
    const p=this.pool[3]!
    p.add(tank?9:8,point.x,point.y+(tank?.078:0),point.z,size,.06)
    p.tint=full?0xffbe53:tank?0x96ffde:0xfff5cc
    p.angle=0
    p.gravity=0
  }
  drip(point:Vector3){
    const p=this.next()
    p.add(5,point.x+(Math.random()-.5)*.084,point.y-.038,point.z,.012+Math.random()*.013,.36)
    p.velocity.y=-.12
  }
  sprinkle(point:Vector3,flavour:number,radius:number,total=44){
    for(let i=0;i<total;i++){
      const p=this.next(), a=i*2.399963+Math.random()*.26, u=Math.sqrt(Math.random())
      const speed=(.09+.42*u)*radius
      const r=radius*(total===1?u*.79:.13*u)
      const kind=flavour===3?11:flavour===4?(i%2?12:11):10
      p.add(kind,point.x+Math.cos(a)*r,point.y,point.z+Math.sin(a)*r,
        (.045+Math.random()*.062)*Math.min(1.15,radius),.85+Math.random()*.69)
      p.tint=flavour===4?sweets[(total===1?this.cursor:i)%sweets.length]!:flavour===3?0xffca4c:
        flavour===2?0x65efda:i%3===0?0xfff7be:0x9cffee
      p.angle=a
      p.velocity.set(Math.cos(a)*speed,(total===1?.1:.34+Math.random()*.88)*radius,Math.sin(a)*speed)
      p.gravity=total===1?.16:1.55
    }
  }
  /** Long lived visual effects share the same sixty quad budget as bursts. */
  mote(x:number,y:number,z:number,size:number,tile:number,tint:number,alpha:number,angle=0){
    if(this.live>=count)return
    const n=this.live++,m=this.mesh.instanceMatrix.array
    m[n*16+12]=x;m[n*16+13]=y;m[n*16+14]=z
    this.info.setXYZW(n,tile,size,alpha,angle)
    this.paint.setXYZ(n,(tint>>16)/255,((tint>>8)&255)/255,(tint&255)/255)
  }
  clear(){
    this.live=0
    for(let i=0;i<count;i++) this.pool[i]!.life=0
    this.mesh.visible=false
  }
  update(dt:number){
    for(let i=0;i<count;i++){
      const p=this.pool[i]!
      if(p.age>=p.life) continue
      p.age+=dt
      const u=Math.min(1,p.age/p.life)
      p.velocity.y-=dt*p.gravity
      if(p.tile>10) p.angle+=dt*2.4
      p.pos.addScaledVector(p.velocity,dt)
      const scale=u<.15?Math.sin(u*12.69)*1.12:u<.27?1.06-.06*(u-.15)/.12:1
      const alpha=Math.min(1,(1-u)*4.8)
      this.mote(p.pos.x,p.pos.y,p.pos.z,p.size*(i===3?1:scale*(.47+.53*alpha)),p.tile,p.tint,i===3?1:alpha,p.angle)
    }
    const n=this.live
    this.live=0
    this.mesh.visible=n>0
    this.mesh.count=n
    if(n){
      this.paint.needsUpdate=this.info.needsUpdate=true
      this.mesh.instanceMatrix.needsUpdate=true
    }
  }
}
