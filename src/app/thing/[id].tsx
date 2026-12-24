import { useLocalSearchParams } from 'expo-router';
import { ThingPage } from '@/features/feed';
import { Moves } from '@/features/hub';

export default function ThingRoute() { const { id } = useLocalSearchParams<{ id: string }>(); return <Moves id={id}><ThingPage /></Moves>; }
