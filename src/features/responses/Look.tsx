import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { useFile } from '@/core/data/files';
import { MARK, SHADOW } from '@/core/design/tokens';
import { T, type ThingFile } from '@/core/ui';
import type { ImageSpot } from './place';

const DARK = '#17130f';
/** Картинка целиком, без рамки и обрезки. Нажал на место, и отклик встанет туда. */
export function Look({ file, alt, width, max, points = [], point, onPoint }: { file: ThingFile; alt: string; width: number; max: number; points?: ImageSpot[]; point?: ImageSpot | null; onPoint?: (p: ImageSpot) => void }) {
  const src = useFile('things', file.path), [ratio, setRatio] = useState(file.width && file.height ? file.width / file.height : 1), w = Math.min(width, max * ratio), h = w / ratio;
  const unit = (v: number) => Math.min(1, Math.max(0, Math.round(v * 1000) / 1000)), put = (x: number, y: number) => onPoint?.({ file: file.id, x: unit(x / w), y: unit(y / h), ...(point?.r ? { r: point.r } : {}) });
  const tap = Gesture.Tap().enabled(!!onPoint).onEnd((e) => { runOnJS(put)(e.x, e.y); });
  const dot = (p: ImageSpot, text: string, own: boolean) => {
    const color = own ? MARK : DARK, r = (p.r ?? 0) * w;
    return (
      <View key={text || 'own'} pointerEvents="none" style={{ position: 'absolute', left: p.x * w, top: p.y * h }}>
        {r ? <><View style={{ position: 'absolute', left: -r, top: -r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 5, borderColor: '#ffffff' }} /><View style={{ position: 'absolute', left: 1 - r, top: 1 - r, width: r * 2 - 2, height: r * 2 - 2, borderRadius: r, borderWidth: 3, borderColor: color }} /></> : null}
        {r && !text ? null : <View style={{ position: 'absolute', left: -14, top: -14, width: 28, height: 28, borderRadius: 14, backgroundColor: color, borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={13} color="#ffffff">{text}</T></View>}
      </View>
    );
  };
  return (
    <GestureDetector gesture={tap}>
      <View style={{ width: w, height: h, overflow: 'hidden', boxShadow: SHADOW.thing }}>
        <Image source={src} accessibilityLabel={alt} contentFit="contain" transition={150} onLoad={(e) => { if (e.source.width && e.source.height) setRatio(e.source.width / e.source.height); }} style={{ width: w, height: h }} />
        {points.map((p, i) => (p.file === file.id ? dot(p, String(i + 1), false) : null))}{point?.file === file.id ? dot(point, points.length ? '+' : '', true) : null}
      </View>
    </GestureDetector>
  );
}
