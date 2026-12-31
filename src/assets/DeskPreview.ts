import { Group, CircleGeometry, CylinderGeometry, Mesh, ShaderMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clockTime, outputColor, caustic } from '../shaders/ToyFlatCelShader'
import { Parts, PINE, MINT, CREAM, GOLD, ROSE } from './Parts'
import { toyMesh } from './Handheld'
import { focusUniforms } from '../shaders/FocusMode'
import type { Vec3Tuple } from '../types/contracts'

/** Opaque turntable plus one translucent, open-topped glass and water mesh. */
export class DeskPreview extends Group {
  protected readonly base:ReturnType<typeof toyMesh>
  private t=0
  private r=1
  get targetScale(){return this.r}
  constructor(values=focusUniforms()){
    super()
    this.visible=false
    this.name='Desk preview'
    const base=new Parts(true)
    base.stick(PINE,0,0,0,0,.034,0,.254,.27,24)
    base.stick(CREAM,0,.032,0,0,.092,0,.271,.25,24)
    base.stick(0x83deea,0,.093,0,0,.099,0,.223,.223,24)
    base.ring(MINT,0,.342,0,.228,.012,Math.PI/2,0,0,26,4)
    base.ring(0xc9fff4,0,.301,0,.223,.003,Math.PI/2,0,0,20,3)
    for(let i=0;i<6;i++) {
      const a=i*2.39
      base.ball(i%2?0xa9d1db:0xffe59d,.16*Math.cos(a),.105,.16*Math.sin(a),.026,.018,.02,6,3)
      if(i%2===0) base.ball(MINT,.17*Math.cos(a),.133,.16*Math.sin(a),.017,.041,.013,6,3,0,.33,a,.42)
    }
    for(let i=0;i<3;i++) {
      const angle=(i-1)*.321
      base.ball(([GOLD,ROSE,MINT] as const)[i]!,Math.sin(angle)*.265,.065,Math.cos(angle)*.265,.023,.023,.023,8,4)
    }
    const walls=new CylinderGeometry(.227,.227,.253,36,1,true)
    const surface=new CircleGeometry(.224,36).rotateX(-Math.PI/2).translate(0,.084,0)
    const tank=new Mesh(mergeGeometries([walls,surface]),new ShaderMaterial({
      name:'Aquarium glass',transparent:true,depthWrite:false,uniforms:{uTime:clockTime,uFocusDim:values.uFocusDim},
      vertexShader:`
        varying vec3 p,n,viewDir;
        void main(){
          p=position;
          n=normalMatrix*normal;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          viewDir=-mv.xyz;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        uniform float uTime,uFocusDim;
        varying vec3 p,n,viewDir;
        ${caustic}
        void main(){
          vec3 col=vec3(.41,.886,.969);
          float alpha=.075;
          if(abs(p.y-.084)<.00001 && length(p.xz)<.225){
            col=mix(col,vec3(.94,1.,1.),.66*caustic(p.xz*1.65,uTime));
            alpha=.144+smoothstep(.19,.227,length(p.xz))*.31;
          }else{
            float f=1.-abs(dot(normalize(n),normalize(viewDir)));
            alpha+=.4*f*f;
            float gleam=(1.-smoothstep(.0,.04,abs(p.x+.138)))*smoothstep(-.105,-.069,p.y)*(1.-smoothstep(.066,.099,p.y));
            col=mix(col,vec3(.952,1.,.992),gleam);
            alpha+=.29*gleam;
          }
          col*=1.-.55*uFocusDim;
          ${outputColor}
        }`,
    }))
    walls.dispose()
    surface.dispose()
    tank.position.y=.218
    tank.renderOrder=3
    this.base=toyMesh(base)
    this.base.material.defines.DESK_FOCUS=1
    this.base.material.uniforms.uFocusDim=values.uFocusDim
    this.add(this.base,tank)
  }
  place(point:Vec3Tuple,radius:number) {
    this.position.fromArray(point)
    this.r=Math.min(1.3,Math.max(.82,radius/.28))
    this.visible=true
    this.t=0
    this.update(0)
  }
  update(dt:number) {
    if(!this.visible) return
    this.t=Math.min(1,this.t+dt*2.8)
    this.scale.setScalar(this.r*Math.max(.01,1-(1-this.t)**3))
  }
}
