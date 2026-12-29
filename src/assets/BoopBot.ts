import { Group, PlaneGeometry, type Vector3 } from 'three'
import { CREAM, GOLD, MINT, Parts, PINE, ROSE } from './Parts'
import { toyMesh } from './Handheld'
import { CanvasArt } from '../shaders/CanvasArt'

export type Mood='hello'|'blink'|'bite'|'happy'|'cry'|'star'|'worry'|'smug'
const FACES:Record<Mood,number>={hello:0,blink:1,bite:2,happy:3,cry:4,star:5,worry:6,smug:7}

function bakeFaces(){
  const atlas=new CanvasArt(512,384)
  const c=atlas.ctx
  if(!c) return atlas
  for(let i=0;i<8;i++){
    c.save()
    c.translate(i%4*128,Math.floor(i/4)*96)
    c.fillStyle='#284655'
    c.fillRect(0,0,128,96)
    c.fillStyle='#ffdc79'
    c.beginPath()
    c.roundRect(4,59,120,33,12)
    c.fill()
    c.fillStyle=c.strokeStyle='#234d53'
    c.lineWidth=2.6
    c.beginPath()
    c.moveTo(11,67)
    c.lineTo(15,67)
    c.lineTo(18,79)
    c.lineTo(29,79)
    c.lineTo(32,70)
    c.lineTo(16,70)
    c.stroke()
    for(const x of [19,28]){
      c.beginPath()
      c.arc(x,83,2,0,Math.PI*2)
      c.fill()
    }
    c.font='900 22px system-ui, sans-serif'
    c.fillText('啵啵商店',35,83,84)
    c.scale(1,.73)
    c.fillStyle='#284655'
    c.fillRect(0,0,128,80)
    c.fillStyle='#355665'
    c.beginPath()
    c.roundRect(4,4,120,71,16)
    c.fill()
    c.fillStyle='#456773'
    c.beginPath()
    c.roundRect(13,9,26,4,3)
    c.fill()
    c.lineCap='round'
    c.lineJoin='round'
    c.lineWidth=5
    for(const side of [-1,1]){
      const x=64+side*27
      c.fillStyle=c.strokeStyle=i===5?'#ffe77b':'#b2ffe5'
      c.beginPath()
      if(i===5){
        for(let n=0;n<10;n++){
          const a=Math.PI*n/5,r=n%2?7:15
          c.lineTo(x+Math.sin(a)*r,36-Math.cos(a)*r)
        }
        c.fill()
      } else if(i===0 || i===2 || i===6){
        const r=i===2 && side===1?10:6
        c.ellipse(x,37,r,i===6?7:11,0,0,Math.PI*2)
        c.fill()
      } else {
        c.moveTo(x-9,38)
        c.quadraticCurveTo(x,i===3?19:i===7?48:38,x+9,38)
        if(i===4){
          c.moveTo(x,38)
          c.lineTo(x,55)
        }
        c.stroke()
      }
      c.beginPath()
      c.fillStyle='#fda1a1'
      c.ellipse(x+side*8,52,7,3,0,0,Math.PI*2)
      c.fill()
    }
    c.strokeStyle='#cffff0'
    c.beginPath()
    if(i===2 || i===6) c.ellipse(64,51,5,6,0,0,Math.PI*2)
    else {
      c.moveTo(55,50)
      c.quadraticCurveTo(64,i===4?39:62,73,50)
    }
    c.stroke()
    c.restore()
  }
  // A single immutable atlas supplies both terminals. The lower-left
  // 192px disc is the collection screen, under the eight expressions.
  c.save()
  c.translate(96,288)
  c.fillStyle='#205f69'
  c.fillRect(-96,-96,192,192)
  c.fillStyle='#367b83'
  c.beginPath()
  c.ellipse(-10,-50,89,44,-.3,0,Math.PI*2)
  c.fill()
  c.fillStyle='#ffae59'
  c.beginPath()
  c.moveTo(-26,-22)
  c.quadraticCurveTo(-78,-70,-63,-24)
  c.quadraticCurveTo(-79,25,-26,-10)
  c.fill()
  c.fillStyle='#ffda65'
  c.beginPath()
  c.ellipse(4,-17,41,31,-.18,0,Math.PI*2)
  c.fill()
  for(const [x,y,r,fill] of [[21,-24,14,'white'],[25,-26,8,'#264651'],[27,-29,3,'white'],
      [53,-43,6,'#adfff2'],[63,-58,4,'#adfff2'],[-9,-49,5,'#ffb566']] as const){
    c.fillStyle=fill
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  c.fillStyle='#ff9677'
  c.beginPath()
  c.ellipse(-13,-12,15,8,-.4,0,Math.PI*2)
  c.fill()
  c.fillStyle='#a5ffde'
  c.font='900 30px system-ui, sans-serif'
  c.textAlign='center'
  c.fillText('宇宙鱼鉴',0,54,132)
  c.restore()
  atlas.refresh()
  return atlas
}

function botModel() {
  const b=new Parts(true)
  b.box(CREAM,0,0,0,.224,.177,.146,.038)
  b.box(0x447381,0,.008,.066,.195,.133,.032,.018)
  b.part(new PlaneGeometry(1,1),0xffffff,0,.008,.083,.176,.11,1,0,0,0,14)
  for(const s of [-1,1]){
    b.stick(PINE,.048*s,.075,0,.085*s,.139,.002,.006,.003,6,false)
    b.ball(s>0?GOLD:ROSE,.085*s,.14,.002,.016,.016,.016,7,4)
    b.ball(MINT,s*.111,0,0,.024,.046,.039,7,4)
    b.ball(PINE,s*.061,-.088,0,.036,.018,.032,6,3)
    b.ball(0xff9f68,s*.034,-.070,.069,.009,.007,.006,5,3)
  }
  b.ball(GOLD,0,-.071,.069,.011,.007,.007,6,3)
  b.stick(PINE,0,-.095,0,0,-.112,0,.039,.025,12)
  const body=toyMesh(b)
  body.material.defines.BOT_SCREEN=1
  body.material.uniforms.uFace={value:0}
  body.material.uniforms.uFaceAtlas={value:bakeFaces().texture}
  return body
}

export class BoopBot extends Group {
  readonly body=botModel()
  private mood:Mood='hello'
  private until=0
  private time=0
  constructor(){
    super()
    this.name='BoopBot'
    this.add(this.body)
    this.body.rotation.x=-.26
  }
  screen(out:Vector3){
    this.body.updateMatrix()
    return this.localToWorld(out.set(0,.008,.083).applyMatrix4(this.body.matrix))
  }
  emote(mood:Mood,seconds=2){
    this.mood=mood
    this.until=this.time+seconds
  }
  update(dt:number){
    this.time+=dt
    const t=this.time
    const face=this.until>t?this.mood:t%3.8<.14?'blink':'hello'
    this.body.material.uniforms.uFace!.value=FACES[face]
    this.body.position.y=.018*Math.sin(t*2.7)+(face==='star'?.024*Math.abs(Math.sin(t*6)):0)
    this.body.rotation.z=.066*Math.sin(t*2.17)+(face==='bite'?.14:0)
  }
}
