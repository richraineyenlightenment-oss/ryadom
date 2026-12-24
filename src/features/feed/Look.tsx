import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { useFile } from '@/core/data/files';
import { MARK, SHADOW } from '@/core/design/tokens';
import { T, type ThingFile } from '@/core/ui';
import type { Point } from './Replies';

/** Картинка целиком, без рамки и обрезки. Нажал на место, и ответ встанет туда. */
export function Look({ file, alt, width, max, points, point, onPoint }: { file: ThingFile; alt: string; width: number; max: number; points: Point[]; point: Point | null; onPoint?: (p: Point) => void }) {
  const src = useFile('things', file.path), [ratio, setRatio] = useState(file.width && file.height ? file.width / file.height : 1), w = Math.min(width, max * ratio), h = w / ratio;
  const put = (x: number, y: number) => onPoint?.({ file: file.id, x: Math.round((x / w) * 1000) / 1000, y: Math.round((y / h) * 1000) / 1000 });
  const tap = Gesture.Tap().enabled(!!onPoint).onEnd((e) => { runOnJS(put)(e.x, e.y); });
  const dot = (p: Point, text: string, own: boolean) => <View key={text} pointerEvents="none" style={{ position: 'absolute', left: p.x * w - 14, top: p.y * h - 14, width: 28, height: 28, borderRadius: 14, backgroundColor: own ? MARK : '#17130f', borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={13} color="#ffffff">{text}</T></View>;
  return (
    <GestureDetector gesture={tap}>
      <View style={{ width: w, height: h, boxShadow: SHADOW.thing }}>
        <Image source={src} accessibilityLabel={alt} contentFit="contain" transition={150} onLoad={(e) => { if (e.source.width && e.source.height) setRatio(e.source.width / e.source.height); }} style={{ width: w, height: h }} />
        {points.map((p, i) => (p.file === file.id ? dot(p, String(i + 1), false) : null))}{point?.file === file.id ? dot(point, '+', true) : null}
      </View>
    </GestureDetector>
  );
}
