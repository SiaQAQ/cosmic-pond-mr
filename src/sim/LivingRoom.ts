import { Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { CREAM, Parts } from '../assets/Parts'
import { toyMesh } from '../assets/Handheld'
import { outputColor } from '../shaders/ToyFlatCelShader'

import { focusUniforms } from '../shaders/FocusMode'

const floorMaterial=(values:ReturnType<typeof focusUniforms>)=>new ShaderMaterial({
  uniforms:{...values},
  name:'Sunlit maple',depthWrite:false,
  vertexShader:`
    varying vec2 floorUV;
    void main(){
      floorUV=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:/* glsl */`
    varying vec2 floorUV;
    uniform vec3 uPondCenter;
    uniform float uPondRadius,uFocusDim;
    float hash(vec2 p) {
      vec3 p3=fract(p.xyx*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    float border(float d,float w){return 1.-smoothstep(w,w+.003,d);}
    void main() {
      vec2 p=floorUV;
      vec2 planks=mat2(.926,.378,-.378,.926)*p;
      vec2 plank=planks/vec2(.215,1.39);
      plank.y+=hash(vec2(floor(plank.x),7.));
      vec2 id=floor(plank), uv=fract(plank);
      vec2 edge=min(uv,1.-uv)*vec2(.215,1.39);
      float seam=min(edge.x,edge.y);
      float block=hash(id+2.);
      vec2 u=uv+block*64.;
      u.x+=.025*sin(6.7*u.y+3.*u.x)+.05*noise(u*vec2(3.,4.));
      float grain=noise(u*vec2(62.,3.))*.49+noise(u*vec2(13.,2.))*.33+.18*noise(u*vec2(153.,22.));
      float line=sin(u.x*46.+3.*noise(u*vec2(9.,3.)));
      vec3 col=mix(vec3(.816,.648,.49),vec3(.961,.815,.634),block);
      col+=.081*(grain-.5)+.013*line;
      col*=1.-.185*border(seam,.0005)+.038*border(seam,.003);
      // Scalloped woven runner with two bands of woven lozenges.
      vec2 rug=mat2(.975,.222,-.222,.975)*(p-vec2(-2.39,-1.34));
      vec2 d=abs(rug)-vec2(.94,1.49);
      float sd=min(max(d.x,d.y),0.)+length(max(d,0.));
      col*=1.-.18*exp(-abs(sd)*29.);
      if(sd<0. || (sd<.056 && d.y<0. && fract(rug.y*67.)<.6)) {
        vec2 tile=abs(fract(rug*5.)-.5);
        float diamond=abs(tile.x+tile.y-.38);
        col=vec3(.98,.921,.803);
        if(sd<-.05 && sd>-.066 || sd<-.12 && sd>-.137) col=vec3(.55,.74,.72);
        if(sd<-.16){
          col=vec3(.885,.817,.704);
          if(diamond<.049) col=vec3(.995,.949,.848);
          if(tile.x+tile.y<.151) col=vec3(.715,.781,.723);
        }
        col+=.015*sin(p.y*737.)+.02*sin(p.x*537.);
      }
      float window=p.x+.63*p.y-.1;
      float sun=smoothstep(-1.97,-1.52,window)*(1.-smoothstep(1.43,2.1,window));
      sun*=.58+.42*smoothstep(.03,.24,abs(window-.64));
      sun*=.52+.48*smoothstep(.05,.26,abs(p.y-.38*p.x+.83));
      col=col*(vec3(.86,.87,.91)+sun*vec3(.216,.195,.163));
      col*=1.-.136*smoothstep(1.9,3.8,length(p));
      col*=1.-.34*exp(-3.1*max(0.,p.y+2.35));
      col*=1.-.33*exp(-max(0.,length(p-vec2(-1.56,-1.37))-.166)*6.);
      col*=1.-.28*exp(-4.6*max(0.,length((p-vec2(2.15,-1.52))*vec2(.73,1.))-.57));
      float distanceToPond=length(p-uPondCenter.xz);
      float shade=smoothstep(1.035*uPondRadius,1.52*uPondRadius+.11,distanceToPond);
      col*=1.-.45*shade*uFocusDim;
      float alpha=1.;
      ${outputColor}
    }`,
})

export class LivingRoom extends Group {
  constructor(values=focusUniforms()) {
    super()
    this.name='Virtual room (hidden in passthrough)'
    const floor=new Mesh(new PlaneGeometry(24,24).rotateX(-Math.PI/2),floorMaterial(values))
    floor.renderOrder=-2
    const b=new Parts()
    // Close the upper edge when looking up at an eye-level panel in VR.
    // Front faces point down, so a high desktop camera can still look in.
    b.part(new PlaneGeometry(8,7),0xfff8ea,0,3.396,0,1,1,1,Math.PI/2)
    for(const i of [-1,1]){
      b.box(0xffeed9,0,1.7,i*3.48,8,3.42,.09)
      b.box(0xfaf2db,0,.09,i*3.412,8,.18,.053)
      b.box(0xfff1de,i*4,1.7,0,.12,3.42,7)
      b.box(0xebd2b0,i*3.935,.07,0,.08,.14,7)
    }
    // A window bay, a seafoam sofa and a ceramic pot give scale in low views.
    b.box(0xfffef5,-1.37,1.42,-3.39,3,2,.07)
    b.box(0xbdebee,-1.37,1.42,-3.33,2.86,1.85,.06)
    b.box(CREAM,-1.37,1.42,-3.28,.07,1.9,.05)
    b.box(CREAM,-1.37,.46,-3.25,3.1,.088,.26)
    for (const x of [1.32,2.78]) {
      b.stick(0xaa704e,x,0,-1.24,x,.19,-1.24,.059,.069)
      b.stick(0xaa704e,x,0,-2.14,x,.19,-2.14,.059,.069)
    }
    b.box(0x78aeaa,2.05,.26,-1.66,1.89,.27,1.14,.11)
    b.box(0x9dd8c8,2.05,.46,-1.62,1.83,.24,1.15,.095)
    b.box(0xa6dac9,2.05,.71,-2.09,1.9,.93,.29,.12)
    b.box(0xa4d5cc,1.19,.52,-1.7,.22,.59,1.14,.10)
    b.box(0xffb3a5,1.47,.84,-1.74,.51,.51,.22,.09,-.22,.25,.24)
    b.stick(0xf7dab2,-1.56,0,-1.37,-1.56,.357,-1.37,.176,.24,20)
    b.stick(CREAM,-1.56,.29,-1.37,-1.56,.35,-1.37,.24,.25,20)
    b.stick(0x906353,-1.56,.35,-1.37,-1.56,.36,-1.37,.221,.221,18)
    for(let i=0;i<11;i++){
      const a=i*2.4,h=.21+.08*Math.sin(i*1.71)
      b.ball(i%2?0x72bd92:0x9fd592,-1.56+.172*Math.sin(a),.5+.09*Math.sin(i),-1.37+.166*Math.cos(a),
        .102,h,.046,7,4,0,.79+.2*Math.cos(i),a,.12)
    }
    const furniture=toyMesh(b)
    furniture.material.defines.ROOM_FOCUS=1
    furniture.material.uniforms.uFocusDim=values.uFocusDim
    furniture.renderOrder=0
    this.add(floor,furniture)
  }
}
