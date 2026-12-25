import { Vector4 } from 'three';

/** Every piece that can stand on the board or beside it. */
export const MAX_PIECES = 32;

/**
 * The soft darkening around the foot of each piece, worked out from its size and place. It follows a
 * piece that is lifted, which a baked shadow could not do.
 */
export class PieceShadows {
  /** x, z, lift and foot radius. */
  readonly places = { value: Array.from({ length: MAX_PIECES }, () => new Vector4(0, 0, 0, 0)) };
  readonly heights = { value: new Float32Array(MAX_PIECES) };
  readonly count = { value: 0 };

  get uniforms() {
    return { piecePlaces: this.places, pieceHeights: this.heights, pieceCount: this.count };
  }
}

export const occlusionShader = /* glsl */ `
  uniform vec4 piecePlaces[${MAX_PIECES}];
  uniform float pieceHeights[${MAX_PIECES}];
  uniform int pieceCount;

  /** Share of the sky that an upright cylinder hides from a point on the ground. */
  float hiddenBy(float away, float radius, float bottom, float top) {
    float gap = max(away - radius, 0.0);
    float wide = asin(min(radius / max(away, radius), 1.0)) / PI;
    float near = gap * gap + 0.0004;
    float beside = wide * (top * top / (near + top * top) - bottom * bottom / (near + bottom * bottom));
    float beneath = radius * radius / (radius * radius + bottom * bottom * 5.0);
    return mix(beneath, beside, smoothstep(radius * 0.8, radius * 1.02, away));
  }

  float opennessAmongPieces(vec2 place) {
    float open = 1.0;
    for (int i = 0; i < pieceCount; i++) {
      vec4 piece = piecePlaces[i];
      float away = distance(place, piece.xy);
      if (away > 2.2) continue;
      float height = pieceHeights[i];
      float foot = hiddenBy(away, piece.w, piece.z, piece.z + 0.14);
      float body = hiddenBy(away, piece.w * 0.5, piece.z, piece.z + height);
      open *= 1.0 - min(max(foot, body) + body * 0.35, 0.96) * (1.0 - smoothstep(1.2, 2.2, away));
    }
    return open;
  }
`;
