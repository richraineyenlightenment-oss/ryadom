// Ссылка вела в никуда: вещь убрали, адрес набран с ошибкой.
import { router } from 'expo-router';
import { words } from '@/core/i18n';
import { Empty, Screen } from '@/core/ui';

const useWords = words({
  uk: { title: 'Тут нічого немає', text: 'Посилання застаріло або в ньому помилка.', home: 'До сьогоднішніх речей' },
  ru: { title: 'Здесь ничего нет', text: 'Ссылка устарела, или в ней ошибка.', home: 'К сегодняшним вещам' },
});
export default function NotFound() { const t = useWords(); return <Screen><Empty title={t.title} text={t.text} action={t.home} onPress={() => router.replace('/')} /></Screen>; }
