// Тишина: место за C. Здесь ничего не меняет стиль, нет счёта дней, серий и напоминаний. Каркас: дыхание и звук, остальное решат Микита и Матвей.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { IconButton, Parts, T, useInsets } from '@/core/ui';
import { Breath } from './Breath';
import { Tone } from './Tone';

const useT = words({ uk: { title: 'Тиша', back: 'Назад', breath: 'Дихання', tone: 'Звук' }, ru: { title: 'Тишина', back: 'Назад', breath: 'Дыхание', tone: 'Звук' } });
export function Quiet() {
  const t = useT(), c = useTheme(), ins = useInsets(), [part, setPart] = useState<'breath' | 'tone'>('breath');
  return (
    <View style={{ flex: 1, backgroundColor: c.back }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: ins.top + 14, paddingBottom: ins.bottom + 20, paddingHorizontal: 16, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><IconButton name="back" label={t.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /><T look="bold" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28 }}>{t.title}</T></View>
        <Parts label={t.title} value={part} options={[{ id: 'breath', name: t.breath }, { id: 'tone', name: t.tone }]} onChange={(v) => setPart(v as 'breath' | 'tone')} />
        {part === 'breath' ? <Breath /> : <Tone />}
      </ScrollView>
    </View>
  );
}
