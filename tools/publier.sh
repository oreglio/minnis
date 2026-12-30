#!/bin/sh
# Propose une version à la tablette : tools/publier.sh "Première nouveauté" "Deuxième" (après tools/apk.sh)
set -e; cd "$(dirname "$0")/.."; . keystore/deploy.env; D=${DOSSIER:-/opt/carnet}/maj/minnis; [ $# -gt 0 ] || { echo "il manque les nouveautés"; exit 1; }
V=$(sed -n 's/.*versionName = "\(.*\)"/\1/p' app/build.gradle.kts); A="$HOME/Downloads/minnis-$V.apk"; BT="${ANDROID_HOME:-$HOME/Library/Android/sdk}/build-tools/36.1.0"
C=$("$BT/aapt2" dump badging "$A" | sed -n "s/^package: name='app.minnis' versionCode='\([0-9]*\)' versionName='$V'.*/\1/p"); [ -n "$C" ] || { echo "APK inattendu"; exit 1; }
"$BT/apksigner" verify --min-sdk-version 29 "$A"; unzip -p "$A" assets/index.html | cmp - app/src/main/assets/index.html
J=$(python3 - "$A" "$C" "$V" "$@" <<'P'
import sys,json,hashlib,os
a,c,v,*n=sys.argv[1:]; print(json.dumps({"code":int(c),"name":v,"notes":n,"size":os.path.getsize(a),"sha":hashlib.sha256(open(a,'rb').read()).hexdigest()},ensure_ascii=False))
P
)
ssh "$HOTE" "mkdir -p $D && chmod 755 $D"
scp -q "$A" "$HOTE:$D/minnis-$C.apk"
# Le fichier d'abord, l'annonce ensuite, d'un seul coup ; les anciennes versions sont retirées
printf '%s' "$J" | ssh "$HOTE" "mkdir -p $D && cd $D && cat > .maj && chmod 644 .maj minnis-$C.apk && mv .maj maj.json && find . -name 'minnis-*.apk' ! -name 'minnis-$C.apk' -delete && ls -l"
echo "proposée : $V ($C)"
