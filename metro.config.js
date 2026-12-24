const { existsSync } = require('node:fs');
const { join, sep } = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Личные фото и бит Микиты не лежат в репозитории. Если они есть в assets/personal, показываем их вместо рисованных замен.
const open = join(__dirname, 'assets') + sep, own = join(__dirname, 'assets', 'personal') + sep;
const before = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const found = (before ?? context.resolveRequest)(context, name, platform);
  if (process.env.NO_PERSONAL || found.type !== 'assetFiles') return found;
  return { ...found, filePaths: found.filePaths.map((f) => (f.startsWith(open) && !f.startsWith(own) && existsSync(own + f.slice(open.length)) ? own + f.slice(open.length) : f)) };
};
module.exports = config;
