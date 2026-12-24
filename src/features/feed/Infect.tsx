import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { useMood } from '@/core/design/theme';
import { useWorld } from '@/core/ui';

/** Мир автора на экране, пока экран на виду. Если соседний экран снял мир при закрытии, ставит обратно; под чужим экраном молчит. */
export function Infect({ author }: { author: string }) { return useIsFocused() ? <Hold author={author} /> : null; }
function Hold({ author }: { author: string }) {
  const world = useWorld(author), now = useMood((s) => s.world), infect = useMood((s) => s.infect);
  useEffect(() => { if (now !== world) infect(world, 0.5); }, [world, now, infect]);
  useEffect(() => () => infect(null, 0), [infect]);
  return null;
}
