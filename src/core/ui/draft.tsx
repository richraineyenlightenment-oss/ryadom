import { Screen } from './screen';
import { Glass } from './kit';
import { T } from './text';

/** Заготовка экрана. Направление заменяет её настоящим. */
export const Draft = ({ title, text, tab }: { title: string; text: string; tab?: boolean }) => <Screen title={title} back={!tab} tab={tab}><Glass><T>{text}</T></Glass></Screen>;
