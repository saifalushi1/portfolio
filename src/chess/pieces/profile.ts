/** A point of an outline. `r` is the distance from the axis of the piece, `y` the height. */
export interface ProfilePoint {
  r: number;
  y: number;
  normalR: number;
  normalY: number;
}

const SAMPLES_PER_CURVE = 11;

/**
 * Half the outline of a turned piece, drawn from the foot up to the axis at the top, the way a wood
 * turner marks it on a template. Curves shade smoothly and corners stay sharp.
 */
export class Profile {
  readonly points: ProfilePoint[] = [];
  private r: number;
  private y: number;

  constructor(r: number, y: number) {
    this.r = r;
    this.y = y;
  }

  line(r: number, y: number): this {
    return this.sample(1, (t) => [this.r + (r - this.r) * t, this.y + (y - this.y) * t]);
  }

  /** A curve that leaves towards the first control point and arrives from the second. */
  curve(r1: number, y1: number, r2: number, y2: number, r: number, y: number): this {
    const { r: r0, y: y0 } = this;
    const blend = (a: number, b: number, c: number, d: number, t: number) => {
      const s = 1 - t;
      return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
    };
    return this.sample(SAMPLES_PER_CURVE, (t) => [blend(r0, r1, r2, r, t), blend(y0, y1, y2, y, t)]);
  }

  /** A half round moulding. A negative bulge makes a hollow. */
  bead(r: number, y: number, bulge = 0.5): this {
    const { r: r0, y: y0 } = this;
    const [middleR, middleY] = [(r0 + r) / 2, (y0 + y) / 2];
    const [alongR, alongY] = [(r - r0) / 2, (y - y0) / 2];
    return this.sample(SAMPLES_PER_CURVE, (t) => {
      const angle = Math.PI * t;
      const [along, out] = [-Math.cos(angle), Math.sin(angle) * bulge * 2];
      return [middleR + alongR * along + alongY * out, middleY + alongY * along - alongR * out];
    });
  }

  private sample(count: number, at: (t: number) => [number, number]): this {
    const step = 1e-3;
    for (let index = 0; index <= count; index++) {
      const t = index / count;
      const [r, y] = at(t);
      const [beforeR, beforeY] = at(Math.max(t - step, 0));
      const [afterR, afterY] = at(Math.min(t + step, 1));
      const length = Math.hypot(afterR - beforeR, afterY - beforeY) || 1;
      this.points.push({
        r: Math.max(r, 0),
        y,
        normalR: (afterY - beforeY) / length,
        normalY: (beforeR - afterR) / length,
      });
    }
    const last = this.points.at(-1)!;
    this.r = last.r;
    this.y = last.y;
    return this;
  }
}
