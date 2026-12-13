import { useSyncExternalStore } from 'react';
import type { Device } from './settings';

// Phones held upright or sideways. Same sizes as in styles.css.
const phone = matchMedia('(max-width: 480px), (max-height: 480px) and (orientation: landscape)');

function subscribe(onChange: () => void) {
  phone.addEventListener('change', onChange);
  return () => phone.removeEventListener('change', onChange);
}

export const useDevice = (): Device =>
  useSyncExternalStore(subscribe, () => (phone.matches ? 'phone' : 'desktop'));
