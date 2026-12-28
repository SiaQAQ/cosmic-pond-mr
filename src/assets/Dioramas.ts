import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, TubeGeometry, Vector3 } from 'three'
import { CREAM, GOLD, INK, Parts, Paint } from './Parts'
import { MOON, RAMEN, SUN, TAPE } from '../gameplay/Voyage'
import type { PondWorldId } from '../types/contracts'

// Each destination is a different solid miniature. Surfaces are baked once,
// including the curved noodles, embossed crackers and the ribbon of tape.
const TAU=Math.PI*2
const whirl=17,grilled=16,cheese=18,yolk=19

function cord(b:Parts,c:number,r:number,n:number,samples:(t:number)=>Vector3,sides=5){
  const points=Array.from({length:n+1},(_,i)=>samples(i/n))
  b.part(new TubeGeometry(new CatmullRomCurve3(points),n,r,sides,false),c,0,0,0)
}
function medallion(b:Parts,x:number,y:number,z:number,r:number,c:number,lean:number){
  const g=new BufferGeometry(),v=[0,.24,0],idx:number[]=[]
  for(let i=0;i<10;i++){
    const a=TAU*i/10,rad=i%2?.54:1
    v.push(rad*Math.sin(a),0,rad*Math.cos(a))
    idx.push(0,1+i,(i+1)%10+1)
  }
  g.setAttribute('position',new Float32BufferAttribute(v,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  b.part(g,c,x,y,z,r,r,r,lean,0,.08)
}
function atoll(b:Parts,x:number,y:number,z:number,r:number,c:number,top:number){
  b.ball(c,x,y-.54,z,r*.82,.62,r*.76,9,4)
  b.ball(c,x,y-.178,z,r*1.14,.20,r*.93,10,5)
  b.ball(top,x,y-.069,z,r,.118,r*.90,12,5)
}
function sprig(b:Parts,x:number,y:number,z:number,h:number,c:number){
  for(let i=-1;i<=1;i++){
    const dx=x+i*h*.39,dy=y+h*(1-Math.abs(i)*.27)
    b.stick(c,x,y,z,dx,dy,z,h*.125,h*.118,6,false)
    b.ball(c,dx,dy,z,h*.12,h*.13,h*.12,5,3)
    if(i) b.stick(c,dx,dy-.012,z,dx,dy+h*.23,z-.012,h*.13,h*.096,5)
  }
}
function egg(b:Parts,x:number,y:number,z:number,r:number,lean:number){
  b.ball(0xebaf78,x,y-.031,z,r*1.09,.086,r*.872,16,6,0,lean,.13,-.09)
  b.ball(0xfff8de,x,y,z,r*1.1,.089,r*.893,18,6,0,lean,.13,-.09)
  b.ball(0xffae34,x+.018,y+.066,z+.009,r*.58,.077,r*.51,14,6,yolk,lean,.14,-.095)
}
function naruto(b:Parts,x:number,y:number,z:number,r:number){
  for(let j=0;j<10;j++){
    const a=j*TAU/10
    b.ball(0xfff0d7,x+.83*r*Math.sin(a),y,z+.83*r*Math.cos(a),r*.27,.029,r*.27,5,3)
  }
  b.ball(0xfff8e6,x,y+.015,z,r,.032,r,16,5,whirl)
}
function broth(){
  const b=new Parts()
  atoll(b,-.594,-.437,-.309,.27,0xd58455,0xe6bb61)
  atoll(b,-.649,-.56,.372,.215,0xcc8562,0xd4d580)
  atoll(b,.603,-.492,-.249,.243,0xd58455,0x88cd89)
  egg(b,-.585,-.295,-.278,.234,.48)
  egg(b,-.677,-.416,.342,.166,.46)
  naruto(b,.618,-.377,-.226,.145)
  naruto(b,.366,-.572,.53,.112)
  naruto(b,-.036,-.624,-.584,.108)
  for(let k=0;k<6;k++){
    const a=k*.40
    cord(b,k%2?0xffde80:0xffc859,.023,26,t=>new Vector3(
      -.53+1.12*t,-.383-.077*k+.065*Math.sin(6*Math.PI*t+a),
      .604-k*.067+.095*Math.sin(5.5*Math.PI*t+a)-.18*t))
  }
  for(let j=0;j<5;j++){
    cord(b,j%2?0xffe491:0xffbd56,.024,16,t=>new Vector3(
      .37+j*.054+.058*Math.sin(t*TAU*1.8+j*.4),-1.42+1.13*t,-.57+.087*Math.cos(t*TAU*1.2)))
  }
  for(let j=0;j<12;j++){
    const a=j*TAU/12,r=.68+.089*Math.cos(j*11),x=r*Math.sin(a),z=r*Math.cos(a)
    const y=-.235-.35*((j*7)%11)/10
    b.ring(j%2?0x4ab674:0x78c94b,x,y,z,.052,.016,1.14+.24*Math.cos(a),.25,.04,10,4)
    if(j%2)b.ball(0xc8ee8d,x+.046,y+.033,z,.043,.019,.082,6,3,Paint.leaf,0,a,.13)
    b.ball(j%3?0x52a986:0xffc85d,x,-1.47+.23*Math.cos(j),z,.233,.318,.216,8,4)
  }
  return b.geometry()
}

function meatball(b:Parts,x:number,y:number,z:number,r:number){
  b.ball(0xffbd42,x,y-.057,z,r*1.42,.09,r*1.49,11,4,cheese)
  b.ball(0xbe5c3c,x,y,z,r,r*.94,r,14,7,grilled)
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    b.ball(i%2?0xe78756:0xb7503c,x+.68*r*Math.sin(a),y+.597*r,z+.68*r*Math.cos(a),r*.19,r*.19,r*.21,6,3)
  }
}
function cracker(b:Parts,x:number,y:number,z:number,r:number,tilt:number){
  b.box(0xde9557,x,y-.017,z,r,.067,r*.89,.021,.18,tilt)
  b.box(0xffdb8b,x,y+.007,z,r,.061,r*.9,.02,.18,tilt)
  for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
    const dx=r*(Math.cos(tilt)*i+Math.sin(tilt)*j)*.267,dz=r*(Math.cos(tilt)*j-Math.sin(tilt)*i)*.267
    b.ball(0xce8551,x+dx,y+.04-dz*.18,z+dz,.012,.007,.012,5,3)
  }
}
function cheeseBay(){
  const b=new Parts()
  for(let j=0;j<12;j++){
    const a=j*TAU/12+.16,x=.85*Math.sin(a),z=.85*Math.cos(a)
    const y=-.87+.28*Math.cos(3*a)
    atoll(b,x,y,z,.223,0xdb7436,0xffbb39)
    b.ball(0xffcd52,x*.75,y+.107,z*.75,.093,.076,.085,7,4,cheese)
    if(j%2)sprig(b,x*.89,y+.038,z*.89,.155,0xffdf7c)
  }
  meatball(b,-.61,-.374,-.283,.216)
  meatball(b,-.388,-.45,-.453,.141)
  meatball(b,.645,-.382,-.189,.17)
  meatball(b,.524,-.524,.46,.206)
  cracker(b,-.621,-.284,.216,.281,-.36)
  cracker(b,-.456,-.329,.38,.237,.29)
  cracker(b,.454,-.516,-.544,.249,.27)
  for(let i=0;i<16;i++){
    const a=i*TAU/16+.083,r=.77+.069*Math.sin(i*3.1)
    b.ball(i%4?0xffc235:0xffda73,r*Math.sin(a),-.18-.034*(i%3),r*Math.cos(a),.06,.049,.059,8,4,cheese)
  }
  return b.geometry()
}

function crater(b:Parts,x:number,y:number,z:number,r:number){
  atoll(b,x,y-.057,z,r,0x9484ce,0xc0adf3)
  b.ball(0x675498,x,y-.008,z,r*.72,.033,r*.72,12,4)
  b.ring(0xe4d7fb,x,y+.006,z,r*.708,r*.143,Math.PI/2,0,0,15,6)
  b.ball(0x9486ca,x,y+.007,z,r*.52,.028,r*.52,12,4)
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    b.ball(i%2?0xa898da:0xd9c8fb,x+.9*r*Math.sin(a),y-.036,z+.86*r*Math.cos(a),r*.183,r*.16,r*.177,6,3)
  }
}
function moonCrater(){
  const b=new Parts()
  crater(b,-.55,-.295,-.263,.328)
  crater(b,.543,-.329,.305,.278)
  crater(b,.59,-.426,-.336,.215)
  crater(b,-.639,-.521,.335,.245)
  crater(b,-.113,-.862,.64,.257)
  crater(b,.073,-.858,-.69,.303)
  for(let i=0;i<12;i++){
    const a=TAU*i/12+.065,x=.797*Math.sin(a),z=.797*Math.cos(a)
    const y=-1.24+.283*Math.cos(3*a)
    b.ball(0x8c79c1,x,y-.18,z,.194,.38,.26,7,5)
    b.ball(0xdac0ed,x,y,z,.191,.167,.172,8,4)
    if(i%2) sprig(b,x*.94,y+.09,z*.93,.257,i%3?0x92ece5:0xff9aba)
    for(let j=0;j<2;j++){
      const u=a+.208*j,r=.32+.32*j
      medallion(b,r*Math.sin(u),-.225-((i*3+j)%7)*.127,r*Math.cos(u),j?.066:.035,
        i%3?0xffdf75:0xffffc9,.61*Math.cos(u))
    }
  }
  // An explorer left a striped flag on the far ridge.
  b.stick(CREAM,.482,-.449,-.421,.453,-.137,-.421,.011,.011)
  b.ball(GOLD,.453,-.133,-.421,.02,.02,.02,6,4)
  b.box(0xff809d,.542,-.208,-.421,.175,.094,.018,.009,.14,0,.085)
  medallion(b,.527,-.2,-.402,.034,GOLD,1.44)
  return b.geometry()
}

function cassette(b:Parts,x:number,y:number,z:number,w:number,caseColor:number,alt:number,tilt:number){
  // The label, wheels, hubs and capstan are all physical surfaces.
  const c=Math.cos(tilt),s=Math.sin(tilt)
  const X=(u:number,v:number)=>x+w*(c*u+s*v)
  const Z=(u:number,v:number)=>z+w*(-s*u+c*v)
  function slab(color:number,u:number,v:number,h:number,l:number,d:number,r=0,depth=.027){
    b.box(color,X(u,v),y+h*w,Z(u,v),l*w,depth*w,d*w,r*w,0,tilt)
  }
  slab(INK,0,0,-.045,1,.649,.05,.16)
  slab(caseColor,0,0,.005,.998,.643,.042,.118)
  slab(CREAM,0,-.037,.066,.897,.443,.022)
  slab(alt,0,-.197,.084,.886,.085)
  slab(INK,0,-.018,.085,.653,.181,.013)
  slab(0xb2ddea,0,-.02,.101,.196,.083)
  slab(alt,0,.219,.068,.625,.155,.026,.067)
  for(let k=-1;k<=1;k+=2){
    const xx=X(k*.219,-.018),zz=Z(k*.219,-.018)
    b.stick(CREAM,xx,y+.075*w,zz,xx,y+.119*w,zz,.101*w,.101*w,12)
    b.stick(INK,xx,y+.118*w,zz,xx,y+.121*w,zz,.059*w,.059*w,8)
    for(let i=0;i<6;i++){
      const a=i*TAU/6
      slab(CREAM,k*.219+.062*Math.cos(a),-.018+.062*Math.sin(a),.124,.024,.024,0,.012)
    }
    for(let j=-1;j<=1;j+=2){
      b.stick(INK,X(.447*k,.276*j),y+.045*w,Z(.447*k,.276*j),X(.447*k,.276*j),y+.073*w,Z(.447*k,.276*j),.015*w,.015*w,6)
    }
    slab(INK,.223*k,.22,.105,.052,.045)
  }
  for(let i=0;i<4;i++) slab(i%2?caseColor:CREAM,-.376+i*.061,-.2,.107,.041,.067,0,.014)
}
function retroTape(){
  const b=new Parts()
  cassette(b,-.494,-.337,-.253,.649,0x59d0be,0xff858e,-.255)
  cassette(b,.576,-.433,.275,.546,0xff82aa,0x59d0be,.47)
  cassette(b,.384,-.683,-.572,.492,0xffcd6c,0xa38dda,-.44)
  cassette(b,-.367,-.822,.5,.606,0x9f8ae6,0xffbc65,.345)
  for(let i=0;i<16;i++){
    const a=i*TAU/16,x=.826*Math.sin(a),z=.826*Math.cos(a)
    const y=-1.04+.26*Math.sin(3*a)
    b.box(i%2?0x468caf:0x50cbbb,x,y-.5,z,.291,1.1,.312,.032,0,a,.09)
    b.box(i%2?0xcff6cc:0xffa4aa,x,y+.01,z,.274,.07,.29,0,0,a,.09)
    b.box(i%3?0xffc578:0xff9da7,x*.795,-.272-(i%4)*.144,z*.795,.028,.028,.028,0,a,.153,.44)
  }
  for(let k=0;k<2;k++){
    cord(b,k?0x486076:0x8a5465,.016,35,t=>new Vector3(
      (k?1:-1)*(.792-.49*t+.119*Math.sin(3*TAU*t)),
      -.32-.849*t+.106*Math.sin(2*TAU*t),
      (k?1:-1)*(.294-t+.12*Math.cos(3*TAU*t))),4)
  }
  return b.geometry()
}

const islands=new Map<PondWorldId,BufferGeometry>()
export function diorama(id:PondWorldId,home:BufferGeometry){
  const cached=islands.get(id)
  if(cached) return cached
  const g=id===RAMEN?broth():id===SUN?cheeseBay():id===MOON?moonCrater():id===TAPE?retroTape():home
  if(g!==home)islands.set(id,g)
  return g
}
