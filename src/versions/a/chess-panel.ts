import type { ChessHandle } from '../../chess/contract.ts';

/** Starts the game once the page has loaded and the board is near, and moves it into the large view and back. */
export async function setUpChess(section: HTMLElement) {
  const part = <T extends HTMLElement = HTMLElement>(name: string) =>
    section.querySelector<T>(`[data-chess-${name}]`)!;

  const place = part('place');
  const game = part('game');
  const dialog = part<HTMLDialogElement>('dialog');

  await pageLoaded();
  await near(place);

  let handle: ChessHandle;
  try {
    const { mountChess } = await import('../../chess/index.ts');
    handle = await mountChess(game, { theme: 'dark', size: 'compact' });
  } catch (error) {
    console.error(error);
    part('message').hidden = false;
    return;
  }

  part('still').hidden = true;
  const open = part<HTMLButtonElement>('open');
  open.hidden = false;

  open.addEventListener('click', () => {
    // Keeps the page behind the dialog where it is while the board is away.
    place.style.minHeight = `${place.offsetHeight}px`;
    dialog.showModal();
    part('large').append(game);
    handle.setSize('large');
  });

  part('close').addEventListener('click', () => dialog.close());

  dialog.addEventListener('close', () => {
    place.append(game);
    handle.setSize('compact');
    place.style.minHeight = '';
  });
}

const pageLoaded = () =>
  new Promise<void>((resolve) => {
    const whenIdle = () =>
      'requestIdleCallback' in window ? requestIdleCallback(() => resolve(), { timeout: 2000 }) : setTimeout(resolve, 200);
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });
  });

const near = (element: HTMLElement) =>
  new Promise<void>((resolve) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        observer.disconnect();
        resolve();
      },
      { rootMargin: '300px' },
    );
    observer.observe(element);
  });
