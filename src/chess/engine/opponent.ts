import type { SearchRequest } from './search.ts';

/** Longer than any search is allowed to take, also on a slow phone. */
const PATIENCE = 6000;

/** The computer player. It thinks in a worker, so that the page never waits for it. */
export class Opponent {
  private worker: Worker | undefined;
  private giveUp: ((reason: Error) => void) | undefined;

  /** Resolves with a move such as `g8f6`. Rejects when it is cancelled or the worker fails. */
  async findMove(request: SearchRequest): Promise<string> {
    this.cancel();
    this.worker ??= new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    const { worker } = this;
    let timer = 0;
    try {
      return await new Promise<string>((resolve, reject) => {
        this.giveUp = reject;
        worker.onmessage = ({ data }: MessageEvent<string | undefined>) => {
          if (data) resolve(data);
          else reject(new Error('The computer found no move'));
        };
        worker.onerror = ({ message }) => reject(new Error(`The computer player failed: ${message}`));
        timer = window.setTimeout(() => reject(new Error('The computer player did not answer')), PATIENCE);
        worker.postMessage(request);
      });
    } catch (error) {
      this.stop();
      throw error;
    } finally {
      clearTimeout(timer);
      this.giveUp = undefined;
    }
  }

  /** A running search cannot hear a message, so its worker is replaced. */
  cancel(): void {
    if (!this.giveUp) return;
    this.stop();
    this.giveUp(new Error('The search was cancelled'));
  }

  stop(): void {
    this.worker?.terminate();
    this.worker = undefined;
  }
}
