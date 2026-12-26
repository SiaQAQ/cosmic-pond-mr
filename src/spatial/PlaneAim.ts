import { Matrix4, Vector3 } from 'three'
import { DESK_Y, surfaceAt } from './FloorDeskCircleRecognizer'

export function insidePolygon(x: number, z: number, vertices: readonly Pick<DOMPointReadOnly, 'x'|'z'>[]) {
  let inside = false
  for (let i=0, j=vertices.length-1; i<vertices.length; j=i++) {
    const a=vertices[i]!, b=vertices[j]!
    if ((a.z>z)!==(b.z>z) && x < (b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) inside = !inside
  }
  return inside
}

export class PlaneAim {
  readonly point: [number,number,number] = [0,0,0]
  private readonly inverse = new Matrix4()
  private readonly local = new Vector3()
  snapped = false
  private best = Infinity
  private height = 0
  private frame!: XRFrame
  private space!: XRReferenceSpace
  private readonly origin = new Vector3()
  private readonly direction = new Vector3()
  private deskOnly = false

  project(o: Vector3, dir: Vector3, y: number) {
    const t = (y-o.y)/dir.y
    if (!Number.isFinite(t) || t <= 0 || t > 8) return false
    this.point[0] = o.x + dir.x*t
    this.point[1] = y
    this.point[2] = o.z + dir.z*t
    return true
  }

  private examine = (plane: XRPlane) => {
    if (plane.orientation !== 'horizontal') return
    const pose = this.frame.getPose(plane.planeSpace,this.space)
    if (!pose) return
    const y = pose.transform.position.y
    const desk = surfaceAt(y) === 'desk_aquarium'
    if (this.deskOnly && !desk) return
    if (!desk && Math.abs(y) > .20) return
    if (desk && (y < .5 || y > 1.25)) return
    const t = (y-this.origin.y)/this.direction.y
    if (t <= 0 || t >= this.best || !Number.isFinite(t)) return
    this.inverse.fromArray(pose.transform.inverse.matrix)
    this.local.copy(this.origin).addScaledVector(this.direction,t).applyMatrix4(this.inverse)
    if (!insidePolygon(this.local.x,this.local.z,plane.polygon)) return
    this.best = t
    this.height = y
    this.snapped = true
  }

  // Detected desk surfaces have their own physical height. A missing hit uses
  // local-floor or a virtual desk just below the user's hand.
  resolve(o: Vector3, dir: Vector3, forceDesk: boolean, frame?: XRFrame, space?: XRReferenceSpace | null) {
    this.snapped = false
    this.height = forceDesk ? Math.max(.5,Math.min(DESK_Y,o.y-.12)) : 0
    this.best = 8
    if (frame && space && dir.y < 0) {
      this.frame = frame
      this.space = space
      this.origin.copy(o)
      this.direction.copy(dir)
      this.deskOnly = forceDesk
      try {
        frame.detectedPlanes?.forEach(this.examine)
      } catch {
        // Some runtimes expose the getter but deny access to the optional feature.
        this.snapped=false
        this.height=forceDesk?Math.max(.5,Math.min(DESK_Y,o.y-.12)):0
      }
    }
    return this.project(o,dir,this.height)
  }
}
