import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/core/ui/tabs';

export default function TabsLayout() {
  return <Tabs backBehavior="history" tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}><Tabs.Screen name="index" /><Tabs.Screen name="to/[way]" /><Tabs.Screen name="feed" /><Tabs.Screen name="music" /><Tabs.Screen name="near" /><Tabs.Screen name="talks" /><Tabs.Screen name="me" /></Tabs>;
}
