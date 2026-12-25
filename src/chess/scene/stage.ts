import {
  AddEquation,
  BackSide,
  BoxGeometry,
  type Camera,
  ConstantAlphaFactor,
  CustomBlending,
  DirectionalLight,
  HalfFloatType,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  NoBlending,
  Object3D,
  OneMinusConstantAlphaFactor,
  OrthographicCamera,
  PCFShadowMap,
  type PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { ChessTheme } from '../contract.ts';
import { shadowGrain } from './wood.ts';

/** Pictures that are averaged once nothing moves, each with the lamp and the camera a little aside. */
const SETTLED_SAMPLES = 40;
const LAMP_RADIUS = 1.35;

interface Lighting {
  lamp: { place: [number, number, number]; colour: string; intensity: number };
  room: number;
  exposure: number;
}

const lighting: Record<ChessTheme, Lighting> = {
  light: { lamp: { place: [-7, 10.5, 2.5], colour: '#fff1df', intensity: 2.5 }, room: 0.95, exposure: 1.12 },
  dark: { lamp: { place: [-8, 9, 1.5], colour: '#ffead2', intensity: 3.1 }, room: 0.5, exposure: 1.08 },
};

/** The lamps of a small photo studio. They are only seen as reflections in the lacquer. */
function studio(): Scene {
  const scene = new Scene();
  const box = new BoxGeometry();
  const panel = (size: [number, number, number], place: [number, number, number], brightness: number, tint = '#ffffff') => {
    const material = new MeshBasicMaterial({ color: tint });
    material.color.multiplyScalar(brightness);
    const mesh = new Mesh(box, material);
    mesh.scale.set(...size);
    mesh.position.set(...place);
    scene.add(mesh);
  };
  const walls = new Mesh(box, new MeshBasicMaterial({ color: '#6f655e', side: BackSide }));
  walls.scale.set(24, 14, 24);
  walls.position.y = 5;
  scene.add(walls);
  panel([24, 0.1, 24], [0, -1.9, 0], 0.42, '#d09a74');
  panel([7, 0.1, 5], [-4, 11, -3], 9, '#fff4e6');
  panel([0.1, 7, 2.2], [-11, 5, 2], 7, '#fff6ea');
  panel([0.1, 5, 6], [11, 5, -2], 1.6, '#dfe9ff');
  panel([5, 3, 0.1], [2, 7, -11.5], 5, '#ffffff');
  return scene;
}

/** Points spread evenly over a disc, in an order that covers it from the first few on. */
const onDisc = (index: number): [number, number] => {
  const turn = index * 2.399963;
  const radius = Math.sqrt(((index * 0.6180339) % 1) + 0.0001);
  return [Math.cos(turn) * radius, Math.sin(turn) * radius];
};

const onRing = (index: number): [number, number] => {
  const turn = (index / 3) * Math.PI * 2 + 0.4;
  return [Math.cos(turn) * 0.62, Math.sin(turn) * 0.62];
};

const halton = (index: number, base: number) => {
  let result = 0;
  for (let fraction = 1 / base, rest = index; rest > 0; rest = Math.floor(rest / base), fraction /= base) {
    result += (rest % base) * fraction;
  }
  return result;
};

const fullscreen = (fragmentShader: string) =>
  new ShaderMaterial({
    uniforms: { picture: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });

/**
 * Renders the scene the way a photographer lights a product: a large lamp with soft shadows. While
 * something moves, each frame is drawn once. When everything is still, frames with a shifted lamp
 * are averaged, which gives real penumbras and smooth edges, and then drawing stops.
 */
export class Stage {
  readonly scene = new Scene();
  readonly renderer: WebGLRenderer;
  /** Shifts the picture inside the canvas, in parts of its size, like the shift of a studio lens. */
  readonly shift = new Vector2();
  private readonly lamp = new DirectionalLight();
  private readonly lampPlace = new Vector3();
  private readonly lampOffset = new Vector3();
  private readonly sample = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private readonly average = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private readonly quad = new Mesh(new PlaneGeometry(2, 2));
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly addMaterial = fullscreen(
    'uniform sampler2D picture; varying vec2 vUv; void main() { gl_FragColor = texture2D(picture, vUv); }',
  );
  private readonly showMaterial = fullscreen(/* glsl */ `
    uniform sampler2D picture;
    varying vec2 vUv;
    #include <common>
    #include <dithering_pars_fragment>
    void main() {
      vec4 colour = texture2D(picture, vUv);
      // The shadow on the page has to end before the canvas does.
      vec2 toEdge = min(vUv, 1.0 - vUv) * vec2(textureSize(picture, 0)) / float(textureSize(picture, 0).x);
      float fade = smoothstep(0.0, 0.05, min(toEdge.x, toEdge.y));
      gl_FragColor = vec4(colour.rgb / max(colour.a, 0.0001), colour.a > 0.996 ? 1.0 : colour.a * fade);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <dithering_fragment>
      gl_FragColor.rgb *= gl_FragColor.a;
    }
  `);
  private samples = 0;
  private yaw = 0;

  /** Prepares the shaders without holding up the page. */
  async prepare(camera: PerspectiveCamera): Promise<void> {
    this.renderer.setRenderTarget(this.sample);
    const ready = this.renderer.compileAsync(this.scene, camera);
    this.renderer.setRenderTarget(null);
    await ready;
  }

  constructor() {
    this.renderer = new WebGLRenderer({
      alpha: true,
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: true,
    });
    const { renderer, scene, lamp } = this;
    // Asking for errors waits for the shader compiler, and with it holds up the page.
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.setClearColor(0, 0);

    const generator = new PMREMGenerator(renderer);
    const room = studio();
    scene.environment = generator.fromScene(room, 0.03).texture;
    generator.dispose();
    room.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      part.material.dispose();
    });

    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.radius = 6;
    lamp.shadow.bias = -0.001;
    lamp.shadow.normalBias = 0.045;
    Object.assign(lamp.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 2, far: 26 });
    scene.add(lamp, lamp.target);

    this.addMaterial.blending = CustomBlending;
    this.addMaterial.blendEquation = AddEquation;
    this.addMaterial.blendSrc = ConstantAlphaFactor;
    this.addMaterial.blendDst = OneMinusConstantAlphaFactor;
    this.showMaterial.blending = NoBlending;
    this.showMaterial.dithering = true;
    this.sample.texture.minFilter = LinearFilter;
    this.quad.frustumCulled = false;
  }

  /** The lamps stand on the player's left wherever the player sits. `yaw` is the turn of the camera. */
  setTurn(yaw: number): void {
    this.yaw = yaw;
    this.scene.environmentRotation.y = yaw;
  }

  setTheme(theme: ChessTheme): void {
    const { lamp, room, exposure } = lighting[theme];
    this.lampPlace.set(...lamp.place);
    this.lamp.color.set(lamp.colour);
    this.lamp.intensity = lamp.intensity;
    this.scene.environmentIntensity = room;
    this.renderer.toneMappingExposure = exposure;
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    const { x, y } = this.renderer.getDrawingBufferSize(new Vector2());
    this.sample.setSize(x, y);
    this.average.setSize(x, y);
    this.samples = 0;
  }

  /** Draws a changed scene. With more samples it looks more like the settled picture, and costs more. */
  draw(camera: PerspectiveCamera, samples: 1 | 3): void {
    this.samples = 0;
    while (this.samples < samples) this.addSample(camera, samples === 1 ? [0, 0] : onRing(this.samples));
    this.show();
  }

  /** Draws the unchanged scene a little better. Returns whether there is more to gain. */
  refine(camera: PerspectiveCamera): boolean {
    this.addSample(camera, onDisc(this.samples));
    this.show();
    return this.samples < SETTLED_SAMPLES;
  }

  dispose(): void {
    this.scene.environment?.dispose();
    this.lamp.dispose();
    this.sample.dispose();
    this.average.dispose();
    this.quad.geometry.dispose();
    this.addMaterial.dispose();
    this.showMaterial.dispose();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
  }

  /** Draws the scene with the lamp a little aside and mixes the result into the average. */
  private addSample(camera: PerspectiveCamera, [aside, along]: [number, number]): void {
    const { width, height } = this.sample;
    const index = this.samples;
    this.lamp.position
      .copy(this.lampPlace)
      .add(this.lampOffset.set(aside * LAMP_RADIUS, 0, along * LAMP_RADIUS))
      .applyAxisAngle(Object3D.DEFAULT_UP, this.yaw);
    const [jitterX, jitterY] = index === 0 ? [0, 0] : [halton(index, 2) - 0.5, halton(index, 3) - 0.5];
    camera.setViewOffset(
      width,
      height,
      this.shift.x * width + jitterX,
      this.shift.y * height + jitterY,
      width,
      height,
    );
    shadowGrain.value.set(index * 5.588, index * 3.271);
    this.renderer.setRenderTarget(this.sample);
    this.renderer.clear();
    this.renderer.render(this.scene, camera);

    this.addMaterial.uniforms.picture!.value = this.sample.texture;
    this.addMaterial.blendAlpha = 1 / (index + 1);
    this.pass(this.addMaterial, this.average);
    this.samples += 1;
  }

  private show(): void {
    this.showMaterial.uniforms.picture!.value = this.average.texture;
    this.pass(this.showMaterial, null);
  }

  private pass(material: ShaderMaterial, target: WebGLRenderTarget | null): void {
    const { renderer, quad, quadCamera } = this;
    const { autoClear } = renderer;
    quad.material = material;
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    renderer.render(quad, quadCamera as Camera);
    renderer.setRenderTarget(null);
    renderer.autoClear = autoClear;
  }
}
