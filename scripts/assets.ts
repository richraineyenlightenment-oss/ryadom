// Список картинок и звуков из assets для require. Запуск после добавления файла: npm run assets
import { readdirSync, writeFileSync } from 'node:fs';
import { join, parse } from 'node:path';

const root = join(import.meta.dirname, '..'), out = ['// Собрано командой npm run assets. Руками не править.', 'export const ASSETS = {'];
for (const dir of ['posters', 'things', 'photos', 'sounds']) for (const f of readdirSync(join(root, 'assets', dir)).sort()) if (!f.startsWith('.')) out.push(`  '${dir}/${parse(f).name}': require('../../../assets/${dir}/${f}') as number,`);
out.push('} as const;', 'export type AssetName = keyof typeof ASSETS;', '');
writeFileSync(join(root, 'src/core/data/assets.gen.ts'), out.join('\n'));
