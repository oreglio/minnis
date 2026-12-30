# Self-hosting sync

The server stores encrypted items and serves the reading page. The key stays on your devices: it travels from the tablet to the phone in the QR code, never through the server.

You need a machine with Docker, ports 80 and 443 open, and a domain name pointing to it.

## 1. Build the web page

On your computer or on the server, with Node 22+ and Python 3:

```sh
(cd ui && npm ci && npm run build)
python3 web/build.py
```

## 2. Choose a sign-up code

It decides which tablets may open a vault. The server only knows its fingerprint.

```sh
cd web
CODE=$(openssl rand -hex 24)
echo "Keep this for the app: $CODE"
echo "FOLIO_CODE_HASH=$(printf %s "$CODE" | openssl dgst -sha256 -r | cut -d' ' -f1)" > .env
echo "MINNIS_DOMAIN=planner.example.com" >> .env
```

## 3. Start

```sh
mkdir -p maj
docker compose up -d --build --wait
curl https://planner.example.com/api/ok
```

The answer should be `{"ok":true}`. Caddy gets the HTTPS certificate by itself.

## 4. Build the app with this address

Put the address and the code in `keystore/sync.properties`, then build: see [Building a release](BUILDING.md). On the tablet, open Settings, then Sync, and scan the QR code with your phone.

## Good to know

- **Backups:** your notes live on the tablet, which has the last word. The server only holds an encrypted copy, in the `data` Docker volume.
- **Updating:** pull the new code, then run steps 1 and 3 again. The volume is kept.
- **Names:** Minnis used to be called Folio. The `FOLIO_` settings keep that name so existing servers still work.
