Сначала прочитай [CONTRACT.md](CONTRACT.md): кто чем владеет, общие функции, как проверять.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo SDK, Expo Services, or React Native API:

1. Run `npx @expo/agent-cli docs:search <query>`.
2. If the CLI can't find docs for this SDK, use the major version of `expo` in `package.json` to fetch `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

Пакеты ставит `npx expo install <пакет>` (без сети: `EXPO_OFFLINE=1`). Папок `ios/` и `android/` в репозитории нет, их собирает Expo: нативное поведение настраивается в `app.json`.
