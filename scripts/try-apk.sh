#!/bin/bash
# Ставит APK на эмулятор, входит тестером и пишет, что видно на экране. Зовёт действие «Проба Android».
set -u
app=com.projectcr.app
say() { echo "::notice title=$1::$(tr '\n' ' ' | cut -c1-3500)"; }
words() { for _ in 1 2 3 4 5; do adb exec-out uiautomator dump /dev/tty 2>/dev/null > screen.xml; grep -q '<node' screen.xml && break; sleep 2; done; grep -oE '(text|content-desc)="[^"]+"' screen.xml | sed -E 's/^[^"]*"//; s/"$//' | awk '!seen[$0]++' | paste -sd '|'; }
alive() { adb shell pidof $app > /dev/null; }
fail() { adb logcat -d -b crash | tail -40 | say "Падение"; adb logcat -d ReactNativeJS:V '*:S' | tail -30 | say "Журнал JS"; echo "::error::$1"; exit 1; }

"$(ls -d "$ANDROID_HOME"/build-tools/* | tail -1)"/aapt2 dump badging app-release.apk | grep -E "^package|^application-label:|dkVersion|^uses-permission|native-code" | say "Файл"
adb install -r app-release.apk || fail "Не установился"
adb logcat -c; adb shell monkey -p $app -c android.intent.category.LAUNCHER 1 > /dev/null; sleep 25
alive || fail "Закрылся при запуске"
words | say "Вход"; adb exec-out screencap -p > enter.png
spot=$(grep -oE '<node[^>]*(text|content-desc)="Вой[а-я]* как тестер"[^>]*>|<node[^>]*(text|content-desc)="Уві[а-яʼії]* як тестер"[^>]*>' screen.xml | head -1 | grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | paste -sd ' ')
if [ -n "$spot" ]; then read -r x1 y1 x2 y2 <<< "$spot"; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2)); sleep 12; fi
alive || fail "Закрылся после входа"
words | say "После входа"; adb exec-out screencap -p > inside.png
adb logcat -d ReactNativeJS:W AndroidRuntime:E '*:S' | tail -20 | say "Предупреждения"
[ -n "$spot" ] || fail "Не нашёл кнопку входа"
