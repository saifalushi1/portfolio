import { Color, FrontSide, MeshPhysicalMaterial, type MeshPhysicalMaterialParameters, ShaderChunk, Vector2 } from 'three';

/** A species of timber, as the shader needs it. One unit is the width of a square. */
export interface Timber {
  light: string;
  dark: string;
  /** Growth rings per unit. */
  rings: number;
  /** How strongly the late growth stands out, from 0 to 1. */
  contrast: number;
  /** Depth of the fine dark pores, from 0 to 1. */
  pores: number;
}

export const timbers = {
  boxwood: { light: '#eecb99', dark: '#bc8651', rings: 9, contrast: 0.4, pores: 0.07 },
  ebony: { light: '#2a1d17', dark: '#0d0908', rings: 13, contrast: 0.7, pores: 0.35 },
  maple: { light: '#dabd94', dark: '#b99562', rings: 6, contrast: 0.34, pores: 0.14 },
  walnut: { light: '#69442e', dark: '#362116', rings: 7, contrast: 0.62, pores: 0.45 },
} satisfies Record<string, Timber>;

/**
 * Solid wood: the colour of any point inside a trunk that grew along y. Turning or cutting a shape
 * out of it gives the right pattern on every face without a picture to stretch over it.
 */
export const woodShader = /* glsl */ `
  struct Timber { vec3 light; vec3 dark; float rings; float contrast; float pores; };

  float woodHash(ivec3 cell) {
    uvec3 q = uvec3(cell) * uvec3(1597334673u, 3812015801u, 2798796415u);
    return float((q.x ^ q.y ^ q.z) * 1597334673u) * (1.0 / 4294967295.0);
  }

  float woodNoise(vec3 p) {
    vec3 base = floor(p);
    vec3 t = p - base;
    t = t * t * (3.0 - 2.0 * t);
    ivec3 c = ivec3(base);
    vec4 near = vec4(woodHash(c), woodHash(c + ivec3(1, 0, 0)), woodHash(c + ivec3(0, 1, 0)), woodHash(c + ivec3(1, 1, 0)));
    vec4 far = vec4(woodHash(c + ivec3(0, 0, 1)), woodHash(c + ivec3(1, 0, 1)), woodHash(c + ivec3(0, 1, 1)), woodHash(c + ivec3(1, 1, 1)));
    vec4 plane = mix(near, far, t.z);
    vec2 line = mix(plane.xy, plane.zw, t.y);
    return mix(line.x, line.y, t.x);
  }

  /** Detail finer than a pixel fades to its average, so that it never shimmers. */
  float woodDetail(vec3 p, vec3 scale) {
    vec3 q = p * scale;
    float footprint = max(length(dFdx(q)), length(dFdy(q)));
    return mix(woodNoise(q), 0.5, smoothstep(0.5, 1.4, footprint));
  }

  vec3 woodColour(vec3 p, Timber timber) {
    float drift = woodNoise(p * vec3(1.7, 0.45, 1.7)) * 0.30 + woodNoise(p * vec3(6.0, 1.1, 6.0)) * 0.05;
    float radius = (length(p.xz - vec2(1.35, 0.55)) + drift) * timber.rings;
    float phase = fract(radius);
    float edge = clamp(fwidth(radius), 0.02, 0.5);
    float late = smoothstep(0.25, 0.92, phase) * (1.0 - smoothstep(1.0 - edge, 1.0, phase));
    late = mix(late, 0.42, smoothstep(0.3, 0.9, fwidth(radius)));
    late *= 0.55 + 0.75 * woodHash(ivec3(int(floor(radius)), 7, 3));
    float fibre = woodDetail(p, vec3(34.0, 1.6, 34.0));
    float pore = smoothstep(0.66, 0.92, woodDetail(p, vec3(95.0, 5.0, 95.0)));
    float cloud = woodNoise(p * vec3(2.3, 0.8, 2.3) + 11.0);
    float tone = late * timber.contrast + (fibre - 0.5) * 0.34 + (cloud - 0.5) * 0.3;
    vec3 colour = mix(timber.light, timber.dark, clamp(tone + 0.12, 0.0, 1.0));
    return colour * (1.0 - pore * timber.pores);
  }
`;

export const timberUniform = ({ light, dark, ...rest }: Timber) => ({
  value: { light: new Color(light), dark: new Color(dark), ...rest },
});

interface ShaderPatch {
  uniforms: Record<string, { value: unknown }>;
  vertexHead: string;
  vertexBody: string;
  fragmentHead: string;
  /** Changes \`diffuseColor\` and may read \`roughnessFactor\` later. */
  colour: string;
  /** An expression for how open the point is to the light around it. */
  openness: string;
}

/** Moves the grain of the shadow filter. A new place for every averaged picture makes the grain vanish. */
export const shadowGrain = { value: new Vector2() };

const shadowChunk = ShaderChunk.shadowmap_pars_fragment.replaceAll(
  'interleavedGradientNoise( gl_FragCoord.xy )',
  'interleavedGradientNoise( gl_FragCoord.xy + shadowGrain )',
);

/** A lacquered material whose colour and openness come from shader code. */
export function lacquered(parameters: MeshPhysicalMaterialParameters, patch: ShaderPatch): MeshPhysicalMaterial {
  // The lamp must meet the front of a piece, or it would shine in under the foot.
  const material = new MeshPhysicalMaterial({ shadowSide: FrontSide, ...parameters });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, patch.uniforms, { shadowGrain });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${patch.vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${patch.vertexBody}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${woodShader}\n${patch.fragmentHead}`)
      .replace('#include <shadowmap_pars_fragment>', `uniform vec2 shadowGrain;\n${shadowChunk}`)
      .replace('#include <color_fragment>', patch.colour)
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `
          float openness = ${patch.openness};
          reflectedLight.indirectDiffuse *= openness;
          reflectedLight.indirectSpecular *= openness * openness;
          reflectedLight.directDiffuse *= mix(0.6, 1.0, openness);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= openness * openness;
          #endif
        `,
      )
      // A highlight on a sharp edge can be thousands of times brighter than its surroundings, which
      // would leave a white speck in the picture.
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = min(gl_FragColor.rgb, 2.0);');
  };
  material.customProgramCacheKey = () => patch.colour + patch.openness;
  return material;
}

/** Wood for a mesh with an `openness` attribute, cut from a trunk that stands along its own y axis. */
export function pieceWood(timber: Timber, parameters: MeshPhysicalMaterialParameters): MeshPhysicalMaterial {
  return lacquered(parameters, {
    uniforms: { timber: timberUniform(timber) },
    vertexHead: 'attribute float openness; varying float vOpenness; varying vec3 vWood;',
    vertexBody: 'vOpenness = openness; vWood = position;',
    fragmentHead: 'uniform Timber timber; varying float vOpenness; varying vec3 vWood;',
    colour: 'diffuseColor.rgb = woodColour(vWood, timber);',
    openness: 'vOpenness',
  });
}
