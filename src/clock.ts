let hiddenMs = 0;
let hiddenSince: number | undefined;

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenSince ??= performance.now();
  } else if (hiddenSince !== undefined) {
    hiddenMs += performance.now() - hiddenSince;
    hiddenSince = undefined;
  }
});

/** A millisecond clock that stands still while the page is hidden. */
export function visibleNow(): number {
  return (hiddenSince ?? performance.now()) - hiddenMs;
}
