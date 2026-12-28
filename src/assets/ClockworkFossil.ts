import { INK, Parts } from './Parts'

/** One jointed, luminous silhouette with a hollow eye and a forked tail.
 * Its origin is the same point on the hook as the living coelacanth. */
export function clockworkFossil(){
  const b=new Parts(true),aqua=0x94ffea,cream=0xfffcd3
  b.ball(aqua,-.757,.042,0,.457,.48,.318,9,6)
  b.ball(INK,-.825,.132,.276,.149,.149,.073,7,4)
  b.ball(cream,-.85,.163,.341,.039,.037,.021,5,3)
  b.stick(cream,-.554,0,0,.96,0,0,.087,.055,7)
  for(let i=0;i<5;i++){
    const x=-.22+.218*i,h=.455-i*.048
    b.stick(aqua,x,0,0,x+.093,h,0,.07,.042,6)
    b.stick(cream,x,0,0,x+.093,-h,0,.07,.042,6)
  }
  for(const i of [-1,1]) b.ball(aqua,1.043,.164*i,0,.137,.352,.092,7,4,0,0,0,-.84*i)
  return b.geometry()
}
