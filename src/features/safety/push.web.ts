export type Allowed = 'yes' | 'no' | 'ask' | 'never';
export const allowed = async (): Promise<Allowed> => 'never';
export const askPush = allowed;
export const register = async () => {};
export const forget = async () => {};
export const openPhoneSettings = () => {};
export const onTap = (_: (url: string) => void) => () => {};
