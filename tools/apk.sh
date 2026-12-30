#!/bin/sh
# Construit l'APK à donner : ajoute aussi l'ancienne signature (v1), que certains installateurs réclament.
set -e; cd "$(dirname "$0")/.."; ./gradlew assembleRelease -q
BT="${ANDROID_HOME:-$HOME/Library/Android/sdk}/build-tools/36.1.0"; V=$(sed -n 's/.*versionName = "\(.*\)"/\1/p' app/build.gradle.kts); O="$HOME/Downloads/minnis-$V.apk"
export P=$(sed -n 's/^password=//p' keystore/keystore.properties)
"$BT/apksigner" sign --ks keystore/folio.jks --ks-pass env:P --min-sdk-version 21 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$O" app/build/outputs/apk/release/app-release.apk
"$BT/zipalign" -c 4 "$O"; "$BT/apksigner" verify -v --min-sdk-version 21 "$O" | grep "v[123] scheme"; echo "$O"
