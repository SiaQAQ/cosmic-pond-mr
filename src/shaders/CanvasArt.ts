import { CanvasTexture, DataTexture, LinearFilter, Texture } from 'three'

/** In CPU-only unit tests a texture with matching dimensions is sufficient.
 * In WebGL the artwork is baked once and updated only on state changes. */
export class CanvasArt {
  readonly texture:Texture
  readonly ctx:CanvasRenderingContext2D|null
  constructor(width:number,height:number) {
    if(width>512 || height>512) throw RangeError('Atlas exceeds 512 px')
    if(typeof document==='undefined'){
      this.texture=new DataTexture(null,width,height)
      this.ctx=null
    } else {
      const canvas=document.createElement('canvas')
      canvas.width=width
      canvas.height=height
      this.ctx=canvas.getContext('2d')
      this.texture=new CanvasTexture(canvas)
    }
    this.texture.minFilter=LinearFilter
    this.texture.magFilter=LinearFilter
    this.texture.generateMipmaps=false
  }
  refresh(){ this.texture.needsUpdate=true }
}
