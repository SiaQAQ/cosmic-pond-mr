import {
  BackSide, BufferGeometry, DoubleSide, EqualStencilFunc, Float32BufferAttribute, Mesh,
  PlaneGeometry, ShaderMaterial, Vector4, type Material,
} from 'three'
import { caustic, clockTime, outputColor } from './ToyFlatCelShader'

export function insidePond<T extends Material>(m:T) {
  m.stencilWrite=true
  m.stencilFunc=EqualStencilFunc
  m.stencilRef=1
  m.stencilWriteMask=0
  return m
}

const vertex=/* glsl */`
varying vec3 p;
void main(){
  p=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

// The open lip, pool and bottom share one watertight lathed surface.
export function BasinShader() {
  return insidePond(new ShaderMaterial({
    name:'Lagoon depth',side:BackSide,uniforms:{uTime:clockTime},vertexShader:vertex,
    fragmentShader:/* glsl */`
      varying vec3 p;
      uniform float uTime;
      ${caustic}
      void main(){
        float d=-p.y, r=length(p.xz);
        vec3 col=mix(vec3(.39,.89,.87),vec3(.09,.55,.69),smoothstep(.06,.91,d));
        col=mix(col,vec3(.08,.30,.48),smoothstep(.67,2.25,d));
        float a=atan(p.x,p.z);
        vec2 uv=vec2(a*.95,d);
        float beam=sin(16.*a+2.*d+.21*uTime)+.63*sin(31.*a+3.*d+.38*uTime);
        col+=vec3(.069,.10,.10)*smoothstep(.26,1.34,beam)*smoothstep(.65,1.,r)*(1.-d*.41);
        float pool=caustic(d>2.19?p.xz:uv,uTime);
        col+=vec3(.14,.16,.135)*pool*(.82-.25*d);
        col+=vec3(.16,.095,.07)*smoothstep(1.75,2.19,d)*(1.-r);
        col+=.012*sin(a*40.+d*9.)*smoothstep(.75,1.,r);
        if(d<.09){
          float trim=smoothstep(.02,.047,d);
          col=mix(vec3(.88,.70,.54),vec3(.48,.44,.49),trim*.85);
          col+=.034*sin(d*490.+sin(a*23.))+.09*pow(max(0.,-p.z),2.);
        }
        col+=.29*exp(-abs(d-.092)*145.);
        float alpha=1.;
        ${outputColor}
      }`,
  }))
}

export function StylizedPondWaterShader() {
  return insidePond(new ShaderMaterial({
    name:'StylizedPondWaterShader',transparent:true,depthWrite:false,
    uniforms:{uTime:clockTime,uSonar:{value:0},uRippleCenters:{value:[
      new Vector4(0,0,-12,0),new Vector4(0,0,-12,0),new Vector4(0,0,-12,0),new Vector4(0,0,-12,0),
    ]}},vertexShader:vertex,
    fragmentShader:/* glsl */`
      varying vec3 p;
      uniform float uTime;
      uniform vec4 uRippleCenters[4];
      uniform float uSonar;
      ${caustic}
      void main(){
        vec2 uv=p.xz;
        float t=uTime, r=length(uv);
        float l=sin(14.*uv.x+6.*uv.y+t*1.3)+sin(32.*uv.y+sin(uv.x*10.)-t);
        float foam=smoothstep(.946,1.,r+.012*l);
        float arc=1.-smoothstep(.003,.007,abs(r-.884-.008*l));
        foam=max(foam,arc*smoothstep(.85,1.6,l)*.8);
        float shine=smoothstep(1.73,2.,l)*smoothstep(.27,1.,r);
        float alpha=.046+.064*caustic(uv,t)+.7*foam+.49*shine;
        for(int i=0;i<4;i++){
          vec4 ripple=uRippleCenters[i];
          float age=(t-ripple.z)*.84;
          float d=distance(uv,ripple.xy);
          float wave=1.-smoothstep(.003,.012,abs(d-age*.74));
          alpha+=wave*(1.-smoothstep(.1,1.,age))*ripple.w;
        }
        vec3 col=mix(vec3(.48,.93,.92),vec3(.96,1.,1.),smoothstep(.12,.45,alpha));
        if(uSonar>.0){
          vec2 offset=uv-vec2(-.39,-.245);
          float pulse=.5+.5*sin(uTime*3.);
          float outer=1.-smoothstep(.004,.012,abs(length(offset)-uSonar*(.67+.12*pulse)));
          float star=1.-smoothstep(.039,.047,sqrt(abs(offset.x*offset.y))+.45*length(offset));
          col=mix(col,vec3(1.,.88,.43),max(star,outer));
          alpha+=.85*star+outer*(.42+.32*pulse);
        }
        alpha=min(.91,alpha);
        ${outputColor}
      }`,
  }))
}

// Ring vertices have a separate inner/outer attribute so the band stays 5 cm
// wide on a full-size pond independent of the aperture radius.
export function PastelPortalRimShader(){
  return new ShaderMaterial({
    name:'PastelPortalRimShader',uniforms:{uTime:clockTime,uRadius:{value:1}},
    transparent:true,depthWrite:false,
    vertexShader:/* glsl */`
      uniform float uRadius;
      varying vec2 vDir;
      varying float vOffset;
      void main(){
        vOffset=length(position.xz)>1. ? 1. : -1.;
        vDir=normalize(position.xz);
        vec3 pos=position;
        pos.xz=vDir*(1.+vOffset*.026/max(uRadius,.026));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vDir;
      varying float vOffset;
      uniform float uTime;
      void main(){
        float u=vOffset;
        float a=atan(vDir.y,vDir.x);
        vec3 col=mix(vec3(.57,1.,.945),vec3(.845,.749,1.),.5+.5*sin(a*3.+uTime*.68+1.6*u));
        float edge=smoothstep(.62,.84,abs(u));
        float glint=pow(max(0.,cos(a*5.+uTime*.79)),14.);
        col=mix(col,vec3(.935,1.,1.),min(.95,edge*.83+.42*glint));
        float alpha=.86+.14*edge;
        ${outputColor}
      }`,
  })
}

/** Sloping sun shafts. Their upper ends start below the surface. */
export function lightShafts(){
  const g=new BufferGeometry(), coords:number[]=[], uv:number[]=[], idx:number[]=[]
  for(let i=0;i<7;i++){
    const x=-.82+i*.244, z=-.34+.23*Math.cos(i*13.8)
    const w=i%3?.036:.105
    coords.push(x-w,-.103,z,x+w,-.103,z,x+.53+3*w,-1.98,z+.54,x+.53-3*w,-1.98,z+.54)
    uv.push(0,1,1,1,1,0,0,0)
    const j=i*4
    idx.push(j,j+1,j+2,j,j+2,j+3)
  }
  g.setAttribute('position',new Float32BufferAttribute(coords,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  const material=insidePond(new ShaderMaterial({
    name:'Sunbeams',side:DoubleSide,transparent:true,depthWrite:false,uniforms:{uTime:clockTime},
    vertexShader:/* glsl */`
      varying vec2 vUv;
      uniform float uTime;
      void main(){
        vec3 p=position;
        vUv=uv;
        p.x+=.048*sin(p.z*3.+uTime*.75);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vUv;
      void main(){
        float alpha=.145*(1.-smoothstep(.19,.5,abs(vUv.x-.5)))*vUv.y*(1.-smoothstep(.93,1.,vUv.y));
        vec3 col=vec3(.78,1.,.983);
        ${outputColor}
      }`,
  }))
  material.forceSinglePass=true
  return new Mesh(g,material)
}

// Pre-baked camera-facing quads avoid the implementation-dependent point size limit.
export function airPearls(){
  const g=new PlaneGeometry(1,1,1,1)
  const material=insidePond(new ShaderMaterial({
    name:'Air pearls',transparent:true,depthWrite:false,uniforms:{uTime:clockTime},
    vertexShader:/* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vFade;
      void main(){
        float i=float(gl_InstanceID);
        float a=i*2.39996, r=.23+.66*fract(i*.618);
        float f=fract(i*.345+uTime*(.083+.039*fract(i*.78)));
        vec3 p=vec3(r*cos(a)+.045*sin(i+6.*f),-1.68+f*1.73,r*sin(a));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=position.xy*(.012+.045*pow(fract(i*.2568),2.));
        vUv=uv*2.-1.;
        vFade=smoothstep(0.,.17,f)*(1.-smoothstep(.94,1.,f));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vUv;
      varying float vFade;
      void main(){
        float r=length(vUv);
        float ring=smoothstep(.65,.86,r)*(1.-smoothstep(.86,1.,r));
        float dotLight=1.-smoothstep(.14,.28,length(vUv-vec2(-.34,.38)));
        vec3 col=vec3(.86,1.,.99);
        float alpha=(.08*(1.-smoothstep(.8,1.,r))+.74*ring+.96*dotLight)*vFade;
        ${outputColor}
      }`,
  }))
  return {g,material}
}
