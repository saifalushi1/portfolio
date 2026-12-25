import type { Color, PieceSymbol, Square } from 'chess.js';
import { type Group, type Material, type Mesh, PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import {
  type BoardInput,
  type BoardMove,
  type BoardView,
  type Marks,
  type PlacedPiece,
  placeOf,
  squareAt,
} from '../board-view.ts';
import type { ChessSize, ChessTheme } from '../contract.ts';
import { listenToPointer } from '../pointer.ts';
import { BOARD_HALF, Board, FRAME_HALF } from './board.ts';
import { WIDE, frameBoard } from './framing.ts';
import { Motions, ease, rise } from './motion.ts';
import { PieceShadows } from './occlusion.ts';
import { ChessSet, pieceSizes, shapePieces } from './set.ts';
import { Stage } from './stage.ts';
import { Trays } from './tray.ts';

const FIELD_OF_VIEW = 18;
const elevations: Record<ChessSize, number> = { compact: 1.06, large: 0.98 };
const SELECTED_LIFT = 0.17;
const CARRIED_LIFT = 0.42;
const SLOW_FRAME = 36;

interface Actor {
  type: PieceSymbol;
  color: Color;
  group: Group;
  wood: Mesh;
  /** The surface shared with the other pieces, to return to after a fade. */
  sharedWood: Material | Material[];
}

export interface SceneOptions {
  theme: ChessTheme;
  size: ChessSize;
  side: Color;
  input: BoardInput;
  /** Called when the graphics card has dropped the picture. The scene is of no use after that. */
  onLost(): void;
}

/** Shapes the pieces, builds the scene in `host` and resolves when the first picture can be drawn. */
export async function createScene(host: HTMLElement, options: SceneOptions, signal: AbortSignal): Promise<BoardView> {
  // First, because it fails straight away in a browser without WebGL.
  const stage = new Stage();
  const small = matchMedia('(pointer: coarse)').matches;
  const meshes = await shapePieces(small ? { segments: 44, cell: 0.016 } : { segments: 64, cell: 0.012 }, signal).catch(
    (error: unknown) => {
      stage.dispose();
      throw error;
    },
  );
  const scene = new SceneView(host, stage, new ChessSet(meshes), options);
  try {
    await scene.prepare();
    signal.throwIfAborted();
    return scene;
  } catch (error) {
    scene.dispose();
    throw error;
  }
}

class SceneView implements BoardView {
  private readonly shadows = new PieceShadows();
  private readonly board: Board;
  private readonly trays = new Trays(this.shadows);
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 4, 130);
  private readonly motions = new Motions();
  private readonly standing = new Map<Square, Actor>();
  private readonly taken: Actor[] = [];
  /** Pieces on their way out of the picture. */
  private readonly leaving = new Set<Actor>();
  private readonly observers: { disconnect(): void }[] = [];
  private readonly listening: AbortController;
  private readonly calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly raycaster = new Raycaster();
  private marks: Marks = { targets: new Map() };
  private carried: Square | undefined;
  private size: ChessSize;
  private side: Color;
  private yaw: number;
  private distance = 30;
  private wide = false;
  private pixelRatio = Math.min(devicePixelRatio, 2);
  private onScreen = true;
  /** Drawing before the shaders are ready would hold up the whole page until they are. */
  private prepared = false;
  private frameRequest = 0;
  private changed = true;
  private settled = false;
  private lastFrame = 0;
  private slowFrames = 0;
  private samples: 1 | 3 = matchMedia('(pointer: coarse)').matches ? 1 : 3;

  constructor(
    private readonly host: HTMLElement,
    private readonly stage: Stage,
    private readonly set: ChessSet,
    options: SceneOptions,
  ) {
    this.size = options.size;
    this.side = options.side;
    this.yaw = options.side === 'w' ? 0 : Math.PI;
    this.board = new Board(this.shadows, getComputedStyle(host).fontFamily, this.side);
    this.trays.group.visible = this.wide;
    stage.scene.add(this.board.group, this.trays.group);
    stage.setTheme(options.theme);

    const canvas = stage.renderer.domElement;
    canvas.className = 'chess-canvas';
    canvas.ariaHidden = 'true';
    this.listening = listenToPointer(host, this, options.input);
    const { signal } = this.listening;
    canvas.addEventListener('webglcontextlost', () => options.onLost(), { signal });
    document.addEventListener('visibilitychange', () => document.hidden && this.motions.finish(), { signal });
    const applyCalm = () => (this.motions.still = this.calmQuery.matches);
    this.calmQuery.addEventListener('change', applyCalm, { signal });
    applyCalm();

    const resize = new ResizeObserver(() => this.fit());
    resize.observe(host);
    const visible = new IntersectionObserver(([entry]) => {
      this.onScreen = entry?.isIntersecting ?? true;
      if (this.onScreen) this.schedule();
      else this.motions.finish();
    });
    visible.observe(host);
    this.observers.push(resize, visible);
  }

  async prepare(): Promise<void> {
    this.fit();
    // Every kind of surface has to be in the scene for its shader to be prepared.
    const samples = (['w', 'b'] as const).map((color) => this.set.piece('p', color).group);
    this.stage.scene.add(...samples);
    await this.stage.prepare(this.camera);
    this.stage.scene.remove(...samples);
    this.prepared = true;
    this.host.append(this.stage.renderer.domElement);
  }

  show(pieces: PlacedPiece[], taken: Omit<PlacedPiece, 'square'>[]): void {
    const wanted = new Map(pieces.map((piece) => [piece.square, piece]));
    for (const [square, actor] of this.standing) {
      const piece = wanted.get(square);
      if (piece?.type === actor.type && piece.color === actor.color) continue;
      this.remove(actor);
      this.standing.delete(square);
    }
    for (const { square, type, color } of pieces) {
      if (this.standing.has(square)) continue;
      const actor = this.add(type, color, square);
      actor.group.position.copy(this.spot(square));
      this.standing.set(square, actor);
    }

    const matches = taken.length === this.taken.length && taken.every(({ type }, index) => type === this.taken[index]?.type);
    if (!matches) {
      for (const actor of this.taken.splice(0)) this.remove(actor);
      for (const { type, color } of taken) this.taken.push(this.add(type, color));
    }
    this.arrangeTaken();
    this.invalidate();
  }

  async play(move: BoardMove): Promise<void> {
    const { from, to, taken, promotion, rook } = move;
    const actor = this.standing.get(from);
    if (!actor) return;
    const victim = taken && this.standing.get(taken.square);
    if (victim) {
      this.standing.delete(taken.square);
      this.taken.push(victim);
      void this.leave(victim, this.taken.length - 1);
    }
    this.standing.delete(from);
    this.standing.set(to, actor);
    const steps = [this.travel(actor, this.spot(to), { delay: victim ? 150 : 0 })];
    const castled = rook && this.standing.get(rook.from);
    if (castled) {
      this.standing.delete(rook.from);
      this.standing.set(rook.to, castled);
      // The rook goes round the king on the player's side.
      steps.push(this.travel(castled, this.spot(rook.to), { delay: 260, bow: move.color === 'w' ? 0.95 : -0.95 }));
    }
    await Promise.all(steps);

    if (promotion) {
      const promoted = this.add(promotion, move.color, to);
      this.standing.set(to, promoted);
      void this.fade(actor, 'out', 1.1);
      await this.fade(promoted, 'in', 1.1);
    }
  }

  async takeBack({ from, to, type, color, taken, promotion, rook }: BoardMove): Promise<void> {
    let actor = this.standing.get(to);
    if (!actor) return;
    if (promotion) {
      this.remove(actor);
      actor = this.add(type, color, from);
      actor.group.position.copy(this.spot(to));
    }
    this.standing.delete(to);
    this.standing.set(from, actor);
    const steps = [this.travel(actor, this.spot(from))];
    const castled = rook && this.standing.get(rook.to);
    if (castled) {
      this.standing.delete(rook.to);
      this.standing.set(rook.from, castled);
      steps.push(this.travel(castled, this.spot(rook.from), { delay: 120, bow: color === 'w' ? 0.95 : -0.95 }));
    }
    const victim = taken && this.taken.pop();
    if (victim) {
      this.standing.set(taken.square, victim);
      this.leaving.delete(victim);
      if (this.wide) steps.push(this.travel(victim, this.spot(taken.square), { delay: 160, height: 0.9 }));
      else {
        victim.group.position.copy(this.spot(taken.square));
        steps.push(this.fade(victim, 'in', 0.6, 160));
      }
    }
    await Promise.all(steps);
  }

  hurry(): void {
    this.motions.finish();
  }

  mark(marks: Marks): void {
    const { lastMove, selected, targets, check, cursor } = marks;
    const last = [lastMove?.from, lastMove?.to];
    for (let index = 0; index < 64; index++) {
      const [file, rank] = [index % 8, index >> 3];
      const square = squareAt(file, rank)!;
      const target = targets.get(square);
      this.board.setMark(file, rank, {
        lastMove: last.includes(square) ? 1 : 0,
        target: target === 'takes' ? 1 : target === 'free' ? 0.5 : 0,
        selected: selected === square ? 1 : 0,
        check: check === square ? 1 : 0,
      });
    }
    this.board.setCursor(cursor && placeOf(cursor));

    const before = this.marks.selected;
    this.marks = marks;
    if (before !== selected) {
      if (before) this.raise(before, 0);
      if (selected) this.raise(selected, SELECTED_LIFT);
    }
    this.invalidate();
  }

  turn(side: Color): void {
    if (side === this.side) return;
    this.side = side;
    this.board.turn(side);
    const from = this.yaw;
    const to = side === 'w' ? 0 : Math.PI;
    void this.motions.run(this.camera, 1100, (t) => {
      this.yaw = from + (to - from) * ease(t);
      // The corners of the board reach further out half way round.
      this.placeCamera(1 + 0.34 * Math.sin(Math.PI * ease(t)));
    });
    this.arrangeTaken();
    this.invalidate();
  }

  setTheme(theme: ChessTheme): void {
    this.stage.setTheme(theme);
    this.invalidate();
  }

  setSize(size: ChessSize): void {
    this.size = size;
    this.fit();
  }

  dispose(): void {
    this.motions.finish();
    cancelAnimationFrame(this.frameRequest);
    // A frame asked for by the end of a movement must not come after this.
    this.onScreen = false;
    this.listening.abort();
    for (const observer of this.observers) observer.disconnect();
    this.board.dispose();
    this.trays.dispose();
    this.set.dispose();
    this.stage.renderer.domElement.remove();
    this.stage.dispose();
  }

  // Pointer

  squaresAt(x: number, y: number): Square[] {
    this.aim(x, y);
    const { ray } = this.raycaster;
    const hits: { square: Square; distance: number }[] = [];
    const point = new Vector3();
    const plane = new Plane(new Vector3(0, 1, 0), 0);
    for (const [square, { type, group }] of this.standing) {
      const { radius, height } = pieceSizes[type];
      // A piece is close enough to a wide foot with a slim body on it.
      for (let level = 0.08; level < height; level += 0.12) {
        plane.constant = -(group.position.y + level);
        if (!ray.intersectPlane(plane, point)) continue;
        const width = level < 0.22 ? radius : radius * 0.62;
        if (Math.hypot(point.x - group.position.x, point.z - group.position.z) > width) continue;
        hits.push({ square, distance: ray.origin.distanceTo(point) });
        break;
      }
    }
    hits.sort((a, b) => a.distance - b.distance);
    const squares = hits.map(({ square }) => square);
    plane.constant = 0;
    if (ray.intersectPlane(plane, point)) {
      const under = squareAt(Math.floor(point.x + BOARD_HALF), Math.floor(BOARD_HALF - point.z));
      if (under && !squares.includes(under)) squares.push(under);
    }
    return squares;
  }

  carry(square: Square, x: number, y: number): void {
    const actor = this.standing.get(square);
    if (!actor) return;
    this.carried = square;
    this.aim(x, y);
    // The pointer holds the piece by its waist.
    const waist = CARRIED_LIFT + pieceSizes[actor.type].height * 0.45;
    const point = this.raycaster.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -waist), new Vector3());
    if (!point) return;
    this.motions.stop(actor);
    const reach = FRAME_HALF + 0.4;
    actor.group.position.set(
      Math.min(Math.max(point.x, -reach), reach),
      CARRIED_LIFT,
      Math.min(Math.max(point.z, -reach), reach),
    );
    this.invalidate();
  }

  letGo(square: Square): void {
    this.carried = undefined;
    const actor = this.standing.get(square);
    if (actor) void this.travel(actor, this.spot(square, this.marks.selected === square ? SELECTED_LIFT : 0));
  }

  // Pieces

  private add(type: PieceSymbol, color: Color, square?: Square): Actor {
    const { group, wood } = this.set.piece(type, color);
    group.rotation.y = this.facing(type, color, square);
    this.stage.scene.add(group);
    return { type, color, group, wood, sharedWood: wood.material };
  }

  private remove(actor: Actor): void {
    this.motions.stop(actor);
    this.endFade(actor);
    this.leaving.delete(actor);
    this.stage.scene.remove(actor.group);
  }

  /** Knights look along their rank, because their heads are only told apart from other pieces in profile. */
  private facing(type: PieceSymbol, color: Color, square?: Square): number {
    const ahead = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
    const file = square ? placeOf(square).file : 0;
    if (type !== 'n') return ahead + ((file * 7 + 3) % 5) * 0.35;
    const inwards = file < 4 ? -1 : 1;
    return ahead + inwards * 1.36 * (color === 'w' ? 1 : -1);
  }

  /** The middle of a square, give or take what a hand leaves. */
  private spot(square: Square, lift = 0): Vector3 {
    const { file, rank } = placeOf(square);
    const stray = (seed: number) => (((file * 31 + rank * 17 + seed) % 7) / 7 - 0.43) * 0.03;
    return new Vector3(file - 3.5 + stray(1), lift, 3.5 - rank + stray(4));
  }

  private raise(square: Square, lift: number): void {
    const actor = this.standing.get(square);
    if (!actor || this.carried === square) return;
    const from = actor.group.position.clone();
    const to = this.spot(square, lift);
    void this.motions.run(actor, 170, (t) => {
      actor.group.position.lerpVectors(from, to, ease(t));
    });
    this.invalidate();
  }

  /** Lifts a piece, carries it over and sets it down. It leans into the movement like held by a hand. */
  private travel(
    actor: Actor,
    to: Vector3,
    { delay = 0, bow = 0, height }: { delay?: number; bow?: number; height?: number } = {},
  ): Promise<void> {
    const { group } = actor;
    const from = group.position.clone();
    const way = Math.hypot(to.x - from.x, to.z - from.z);
    if (way < 0.02 && Math.abs(to.y - from.y) < 0.001) return Promise.resolve();
    const lift = height ?? (actor.type === 'n' && way > 1.5 ? 1.05 : Math.min(0.2 + way * 0.16, 0.5));
    const duration = Math.min(330 + way * 75, 850);
    const top = Math.max(from.y, to.y) + lift;
    const lean = Math.min(way * 0.05, 0.13);
    const [alongX, alongZ] = way > 0 ? [(to.x - from.x) / way, (to.z - from.z) / way] : [0, 0];
    const turn = group.rotation.y;
    this.invalidate();
    return this.motions.run(
      actor,
      duration,
      (t) => {
        const across = rise(0.1, 0.86, t);
        const up = rise(0, 0.36, t);
        const down = rise(0.6, 1, t);
        const height = from.y + (top - from.y) * up;
        group.position.set(
          from.x + (to.x - from.x) * across,
          height + (to.y - height) * down,
          from.z + (to.z - from.z) * across + bow * Math.sin(Math.PI * across),
        );
        const tilt = lean * Math.sin(Math.PI * 2 * across) * (1 - down);
        group.rotation.set(alongZ * tilt, turn, -alongX * tilt, 'YXZ');
        if (t === 1) group.rotation.set(0, turn, 0);
      },
      delay,
    );
  }

  /** A taken piece goes to the tray beside the board, or out of the picture where there is no room. */
  private async leave(actor: Actor, index: number): Promise<void> {
    if (this.wide) {
      await this.travel(actor, this.trayPlace(actor.color, index), { height: 1 });
      return;
    }
    this.leaving.add(actor);
    const { position } = actor.group;
    const from = position.clone();
    const outwards = (from.x < 0 ? -1 : 1) * 1.3;
    const wood = this.startFade(actor);
    await this.motions.run(actor, 520, (t) => {
      position.set(from.x + outwards * ease(t), from.y + rise(0, 0.55, t) * 0.85, from.z);
      wood.opacity = 1 - rise(0.35, 1, t);
    });
    if (!this.leaving.delete(actor)) return;
    this.endFade(actor);
    actor.group.visible = false;
    this.invalidate();
  }

  private fade(actor: Actor, way: 'in' | 'out', height: number, delay = 0): Promise<void> {
    const wood = this.startFade(actor);
    const { position } = actor.group;
    const ground = way === 'in' ? this.spotUnder(actor) : position.clone();
    const update = (t: number) => {
      const away = way === 'in' ? 1 - ease(t) : ease(t);
      position.set(ground.x, ground.y + away * height, ground.z);
      wood.opacity = 1 - away;
    };
    update(0);
    this.invalidate();
    return this.motions.run(actor, 420, update, delay).then(() => {
      if (way === 'in') this.endFade(actor);
      else this.remove(actor);
      this.invalidate();
    });
  }

  private spotUnder(actor: Actor): Vector3 {
    const square = [...this.standing].find(([, standing]) => standing === actor)?.[0];
    return square ? this.spot(square) : actor.group.position.clone();
  }

  private startFade(actor: Actor): Material {
    this.endFade(actor);
    const wood = this.set.fadingWood(actor.color);
    actor.wood.material = wood;
    actor.group.visible = true;
    return wood;
  }

  private endFade({ wood, sharedWood }: Actor): void {
    if (wood.material === sharedWood) return;
    (wood.material as Material).dispose();
    wood.material = sharedWood;
  }

  private trayPlace(color: Color, index: number): Vector3 {
    return this.trays.place(color, this.taken.slice(0, index).filter((actor) => actor.color === color).length);
  }

  private arrangeTaken(): void {
    for (const [index, actor] of this.taken.entries()) {
      if (this.leaving.has(actor)) continue;
      actor.group.visible = this.wide;
      if (this.wide) actor.group.position.copy(this.trayPlace(actor.color, index));
    }
  }

  // Picture

  private fit(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const wide = this.camera.aspect >= WIDE;
    const { distance, shift } = frameBoard(this.camera, elevations[this.size], wide);
    this.distance = distance;
    this.stage.shift.copy(shift);
    this.stage.setSize(width, height, this.pixelRatio);
    this.placeCamera();
    if (wide !== this.wide) {
      this.wide = wide;
      this.trays.group.visible = wide;
      this.motions.finish();
      this.arrangeTaken();
    }
    // The canvas is empty after a change of size, and waiting for the next frame would show that.
    this.drawNow();
    this.invalidate();
  }

  private placeCamera(stepBack = 1): void {
    const elevation = elevations[this.size];
    const distance = this.distance * stepBack;
    const away = Math.cos(elevation) * distance;
    this.camera.position.set(
      Math.sin(this.yaw) * away,
      Math.sin(elevation) * distance,
      Math.cos(this.yaw) * away,
    );
    this.camera.lookAt(0, 0, 0);
    this.stage.setTurn(this.yaw);
  }

  private aim(x: number, y: number): void {
    const { left, top, width, height } = this.host.getBoundingClientRect();
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(
      new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2),
      this.camera,
    );
  }

  private invalidate(): void {
    this.changed = true;
    this.schedule();
  }

  private schedule(): void {
    if (!this.prepared || !this.onScreen || this.frameRequest) return;
    this.frameRequest = requestAnimationFrame((now) => this.frame(now));
  }

  /** Draws while something moves, then improves the still picture for a moment, then stops. */
  private frame(now: number): void {
    this.frameRequest = 0;
    if (this.motions.active) {
      this.motions.step(now);
      this.watchSpeed(now);
      this.changed = true;
    } else this.lastFrame = 0;

    if (this.changed) {
      this.changed = false;
      this.settled = false;
      this.drawNow();
    } else this.settled = !this.stage.refine(this.camera);
    if (!this.settled || this.motions.active) this.schedule();
  }

  private drawNow(): void {
    if (!this.prepared) return;
    const { places, heights, count } = this.shadows;
    let index = 0;
    for (const { type, group } of [...this.standing.values(), ...this.taken]) {
      if (!group.visible) continue;
      const { x, y, z } = group.position;
      const ground = Math.abs(x) > FRAME_HALF ? this.trays.floor : 0;
      places.value[index]!.set(x, z, Math.max(y - ground, 0), pieceSizes[type].radius);
      heights.value[index] = pieceSizes[type].height;
      index += 1;
    }
    count.value = index;
    this.stage.draw(this.camera, this.samples);
  }

  /** Gives up soft shadows and then sharpness when the graphics card cannot keep up with a movement. */
  private watchSpeed(now: number): void {
    if (this.lastFrame && now - this.lastFrame > SLOW_FRAME) this.slowFrames += 1;
    this.lastFrame = now;
    if (this.slowFrames < 12) return;
    this.slowFrames = 0;
    if (this.samples > 1) {
      this.samples = 1;
      return;
    }
    if (this.pixelRatio <= 1) return;
    this.pixelRatio = Math.max(this.pixelRatio * 0.7, 1);
    this.stage.setSize(this.host.clientWidth, this.host.clientHeight, this.pixelRatio);
  }
}
