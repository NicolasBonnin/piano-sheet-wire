export const seconds = (ms: number | undefined) => (ms === undefined ? '–' : `${(ms / 1000).toFixed(2)} s`);

export const percent = (share: number | undefined) =>
  share === undefined ? '–' : `${Math.round(share * 100)}%`;

export const whole = (value: number) => value.toLocaleString('en-US');
