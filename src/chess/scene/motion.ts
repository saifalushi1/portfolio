export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export const rise = (from: number, to: number, t: number) => ease(Math.min(Math.max((t - from) / (to - from), 0), 1));

interface Motion {
  owner: object;
  start: number;
  duration: number;
  update(t: number): void;
  done(): void;
}

/** Movements that are under way. Each belongs to an owner, and a new one replaces the owner's old one. */
export class Motions {
  /** Without movement every change happens at once. */
  still = false;
  private running: Motion[] = [];

  get active(): boolean {
    return this.running.length > 0;
  }

  /** Calls `update` with a time from 0 to 1. Resolves at the end, also when it is cut short. */
  run(owner: object, duration: number, update: (t: number) => void, delay = 0): Promise<void> {
    this.stop(owner);
    if (this.still) {
      update(1);
      return Promise.resolve();
    }
    return new Promise((done) => {
      this.running.push({ owner, start: performance.now() + delay, duration, update, done });
    });
  }

  step(now: number): void {
    for (const motion of [...this.running]) {
      const t = Math.min(Math.max((now - motion.start) / motion.duration, 0), 1);
      motion.update(t);
      if (t === 1) this.end(motion);
    }
  }

  /** Leaves the owner where it is. */
  stop(owner: object): void {
    const motion = this.running.find((candidate) => candidate.owner === owner);
    if (motion) this.end(motion);
  }

  /** Jumps to the end of everything, for when nobody is looking. */
  finish(): void {
    for (const motion of [...this.running]) {
      motion.update(1);
      this.end(motion);
    }
  }

  private end(motion: Motion): void {
    this.running = this.running.filter((candidate) => candidate !== motion);
    motion.done();
  }
}
