import { SIDE } from './tone';

export async function tiny(uri: string): Promise<ArrayLike<number> | null> {
  try {
    const img = new window.Image(); img.src = uri; await img.decode();
    // В два шага: сразу в 16 точек браузер берёт выборку, а не среднее.
    let from: CanvasImageSource = img;
    for (const side of [128, 64, 32, SIDE]) { const c = document.createElement('canvas'); c.width = c.height = side; const x = c.getContext('2d')!; x.drawImage(from, 0, 0, side, side); from = c; if (side === SIDE) return x.getImageData(0, 0, SIDE, SIDE).data; }
    return null;
  } catch { return null; }
}
