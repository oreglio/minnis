#!/usr/bin/env bash
# Construit et met en ligne le serveur. Adresse, domaine et fichier compose : keystore/deploy.env (hors de git), voir docs/SELF-HOSTING.md
set -euo pipefail
cd "$(dirname "$0")"
set -a; . ../keystore/deploy.env; set +a
DOSSIER=${DOSSIER:-/opt/carnet} PLATEFORME=${PLATEFORME:-linux/arm64} COMPOSE=${COMPOSE:-docker-compose.yml} IMAGE=${IMAGE:-carnet:latest}
CODE=$(sed -n 's/^[[:space:]]*code[[:space:]]*[=:][[:space:]]*//p' ../keystore/sync.properties | tr -d '\r\n')
[ ${#CODE} -ge 16 ] || { echo "code d'inscription absent ou trop court dans keystore/sync.properties"; exit 1; }
python3 build.py
docker build -q --platform "$PLATEFORME" -t "$IMAGE" .
docker save "$IMAGE" | gzip -1 | ssh "$HOTE" 'gunzip | docker load'
# Seule l'empreinte du code d'inscription part au serveur ; le code reste dans keystore/sync.properties et dans l'app
printf %s "$CODE" | shasum -a 256 | cut -d' ' -f1 | ssh "$HOTE" "mkdir -p $DOSSIER/maj && umask 077 && read -r h && printf 'FOLIO_CODE_HASH=%s\nMINNIS_DOMAIN=%s\n' \"\$h\" '$DOMAINE' > $DOSSIER/.env"
scp -q "$COMPOSE" "$HOTE:$DOSSIER/docker-compose.yml"
ssh "$HOTE" "cd $DOSSIER && docker compose up -d --remove-orphans --wait"
echo "en ligne : https://$DOMAINE"
