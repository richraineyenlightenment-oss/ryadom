import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateCreator } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const KEY = 'c1:';
/** Состояние, которое переживает перезапуск. pick выбирает, что хранить. */
export const keep = <T,>(name: string, init: StateCreator<T, [['zustand/persist', unknown]], []>, pick: (s: T) => Partial<T> = (s) => s) =>
  persist(init, { name: KEY + name, storage: createJSONStorage(() => AsyncStorage), partialize: pick as (s: T) => T });
export const disk = { get: (k: string) => AsyncStorage.getItem(KEY + k), set: (k: string, v: string) => AsyncStorage.setItem(KEY + k, v), drop: (k: string) => AsyncStorage.removeItem(KEY + k) };
