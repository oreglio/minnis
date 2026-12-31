#!/bin/sh
# Prepares the APK anyone can download, from a fresh clone of the public repository: no sync server, no
# sign-up code, and a key of its own. Sends nothing: tools/release.sh, then the command it prints.
set -eu; cd "$(dirname "$0")/.."; HERE=$PWD; umask 077
V=$(sed -n 's/.*versionName = "\(.*\)"/\1/p' app/build.gradle.kts); BT="${ANDROID_HOME:-$HOME/Library/Android/sdk}/build-tools/36.1.0"; O="$HOME/Downloads/minnis-$V-public.apk"
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT; trap 'exit 1' HUP INT TERM
git clone -q --depth 1 https://github.com/oreglio/minnis.git "$D/src"; cd "$D/src"
[ ! -e keystore ] && grep -q "versionName = \"$V\"" app/build.gradle.kts || { echo "REFUSÉ : le dépôt public n'est pas en $V"; exit 1; }
printf 'sdk.dir=%s\n' "${ANDROID_HOME:-$HOME/Library/Android/sdk}" > local.properties
(cd ui && npm ci --silent); ./gradlew assembleRelease -q -Pupdates.url=https://api.github.com/repos/oreglio/minnis/releases/latest
cp app/build/outputs/apk/release/app-release-unsigned.apk "$D/a.apk"
export P=$(sed -n 's/^password=//p' "$HERE/keystore/public.properties")
"$BT/zipalign" -f -p 4 "$D/a.apk" "$D/b.apk"
"$BT/apksigner" sign --ks "$HERE/keystore/public.jks" --ks-pass env:P --min-sdk-version 21 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$D/b.signed.apk" "$D/b.apk"
"$BT/apksigner" verify --min-sdk-version 21 "$D/b.signed.apk" > /dev/null
# Looks inside every file of the APK for anything private. Only "nothing found" (1) lets it through.
# In one stream: extracted on a Mac, two names that differ only by case would overwrite each other.
flux() { unzip -p "$1" > "$D/in"; unzip -l "$1" >> "$D/in"; }
M="$D/mots"
for k in password code url; do sed -n "s/^[[:space:]]*$k[[:space:]]*[=:][[:space:]]*//p" "$HERE/keystore/keystore.properties" "$HERE/keystore/public.properties" "$HERE/keystore/sync.properties" | tr -d '\r' | grep . >> "$M"; done
propre() { rc=0; LC_ALL=C grep -aq "$@" "$D/in" || rc=$?; [ "$rc" -eq 1 ] || { echo "REFUSÉ : contenu privé, ou contrôle impossible"; exit 1; }; }
# The check must see something in the private APK, which holds the sign-up code
T="$HOME/Downloads/minnis-$V.apk"; flux "$T"; LC_ALL=C grep -aqF -f "$M" "$D/in" || { echo "REFUSÉ : le contrôle ne voit rien dans $T"; exit 1; }
flux "$D/b.signed.apk"
# Whatever the case, except the name of a method in a library, someThing, which happens to spell a private word
rc=0; LC_ALL=C grep -aoiE -f "$HERE/keystore/prive.txt" "$D/in" > "$D/vus" || rc=$?; [ "$rc" -le 1 ] && ! grep -qvE '^[a-z]+([A-Z][a-z]+)+$' "$D/vus" || { echo "REFUSÉ : mot privé, ou contrôle impossible"; exit 1; }
propre -F -f "$M"; propre -F -e "$(dirname "$HOME")/" -e "$(id -un)"
cp "$D/b.signed.apk" "$O"; chmod 644 "$O"
echo "prêt : $O"; echo "gh release create v$V \"$O#Minnis $V (APK)\" -R oreglio/minnis --title \"Minnis $V\" --notes-file <notes>"
