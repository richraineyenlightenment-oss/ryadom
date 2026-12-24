import type { ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';
import { words } from '../i18n';
import { Empty } from './screen';

const useT = words({ uk: { title: 'Цей екран зламався', text: 'Твої речі та розмови на місці. Відкрий його ще раз.', again: 'Відкрити ще раз' }, ru: { title: 'Этот экран сломался', text: 'Твои вещи и разговоры на месте. Открой его ещё раз.', again: 'Открыть ещё раз' } });
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const t = useT(); console.error(error);
  return <View style={{ flex: 1, justifyContent: 'center', padding: 16, backgroundColor: '#000000' }}><Empty title={t.title} text={t.text} action={t.again} onPress={retry} /></View>;
}
