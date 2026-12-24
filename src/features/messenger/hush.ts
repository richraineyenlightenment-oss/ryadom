// Связь с общим плеером: голосовое и музыка не звучат разом.
type Stop = () => void;
const own = new Set<Stop>(); let pause: Stop = () => {};
export const hush = {
  /** Остановить музыку перед голосовым или записью. */
  music: () => pause(),
  onMusic(stop: Stop) { own.add(stop); return () => { own.delete(stop); }; },
  /** Подключается один раз в index.ts. */
  wire(stopMusic: Stop, beforeMusic: (fn: Stop) => unknown) { pause = stopMusic; beforeMusic(() => own.forEach((s) => s())); },
};
