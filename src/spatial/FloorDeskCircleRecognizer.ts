import { PERF_BUDGETS, type CircleDrawResult, type IFloorDeskCircleRecognizer,
  type MRDrawSurface, type Vec3Tuple } from '../types/contracts'

export const DESK_Y = .78
export const STROKE_CAPACITY = 512
export function surfaceAt(y: number): MRDrawSurface {
  return y >= .45 && y <= 1.3 ? 'desk_aquarium' : 'floor_pond'
}
export function pondRadius(r: number) {
  return Math.max(PERF_BUDGETS.MIN_POND_RADIUS_M, Math.min(PERF_BUDGETS.MAX_POND_RADIUS_M, r))
}

/** One horizontal plane per gesture, even if a controller crosses a plane edge. */
export class FloorDeskCircleRecognizer implements IFloorDeskCircleRecognizer {
  readonly points = new Float32Array(STROKE_CAPACITY * 3)
  count = 0
  private surface: MRDrawSurface = 'floor_pond'
  height = 0

  beginStroke(point: Vec3Tuple, surface: MRDrawSurface) {
    this.count = 0
    this.surface = surface
    this.height = surfaceAt(point[1]) === surface && point[1] >= -.2 && point[1] <= 1.3
      ? point[1] : surface === 'floor_pond' ? 0 : DESK_Y
    this.appendPoint(point)
  }

  appendPoint(p: Vec3Tuple) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[2])) return
    const a = this.points
    const last = 3 * (this.count - 1)
    if (this.count && (p[0]-a[last]!)**2 + (p[2]-a[last+2]!)**2 < .000009) return
    // Keep the first point and the full gesture instead of clipping the return arc.
    if (this.count === STROKE_CAPACITY) {
      this.count /= 2
      for (let i=1; i<this.count; i++) {
        a[i*3] = a[i*6]!
        a[i*3+1] = this.height
        a[i*3+2] = a[i*6+2]!
      }
    }
    const i = this.count++ * 3
    a[i] = p[0]
    a[i+1] = this.height
    a[i+2] = p[2]
  }

  finishStroke(snappedToXRPlane: boolean): CircleDrawResult {
    const a = this.points, n = this.count
    let x = 0, z = 0
    for (let i=0; i<n*3; i+=3) {
      x += a[i]!
      z += a[i+2]!
    }
    x /= n || 1
    z /= n || 1
    // Centred least-squares circle fit. A near-straight swipe must not fit
    // a circle kilometres wide and pass the gap test.
    let xx=0, xz=0, zz=0, xq=0, zq=0
    for (let i=0; i<n*3; i+=3) {
      const u=a[i]!-x, v=a[i+2]!-z, q=u*u+v*v
      xx+=u*u
      zz+=v*v
      xz+=u*v
      xq+=u*q
      zq+=v*q
    }
    const d = xx*zz - xz*xz
    const valid = n >= 3 && d > .006 * (xx+zz)**2
    const dx = valid ? .5*(zz*xq-xz*zq)/d : 0
    const dz = valid ? .5*(xx*zq-xz*xq)/d : 0
    const r = Math.sqrt((xx+zz)/(n||1)+dx*dx+dz*dz)
    const gap = n ? Math.hypot(a[0]!-a[(n-1)*3]!,a[2]!-a[(n-1)*3+2]!) : 0
    const reason = r < .22-1e-6 ? 'too_small' : !valid || gap > r+1e-6 ? 'not_closed' : undefined
    return {
      accepted: !reason, reason, surface:this.surface, center:[x+dx,this.height,z+dz],
      radius:this.surface === 'floor_pond' ? pondRadius(r) : Math.min(.46, r),
      snappedToXRPlane,
    }
  }
}
