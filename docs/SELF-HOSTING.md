# Self-hosting guide

*[En français](SELF-HOSTING.fr.md)*

Minnis works without a server. You only need one to read your notebook on a phone or a computer. There is no Minnis cloud: you run the server, and your notes go nowhere else.

1. [What you need](#1-what-you-need)
2. [Install](#2-install)
3. [Check](#3-check)
4. [Connect the tablet and the phone](#4-connect-the-tablet-and-the-phone)
5. [Security](#5-security)
6. [Maintenance](#6-maintenance)
7. [Troubleshooting](#7-troubleshooting)

```
tablet  ── encrypted ──▶  HTTPS proxy (Caddy)  ──▶  Minnis server  ──▶  SQLite file
phone   ◀─ encrypted ───         443                 not exposed         encrypted items
```

## 1. What you need

- A Linux machine that stays on, with [Docker](https://docs.docker.com/engine/install/) and Compose. The Minnis server is limited to 256 MB of memory.
- A domain name, such as `planner.example.com`, with a DNS record pointing to the machine.
- Ports 80 and 443 open. Nothing else.
- Node 22+ and Python 3 to build the web page, and what [Building](BUILDING.md) asks for to build the app. This can be another computer.

HTTPS is required: browsers refuse to decrypt on a plain HTTP page.

## 2. Install

**Get the code and build the web page**

```sh
git clone https://github.com/oreglio/minnis.git && cd minnis
(cd ui && npm ci && npm run build)
python3 web/build.py
```

**Choose a sign-up code.** It decides which tablets may open a vault. The server only stores its fingerprint.

```sh
cd web
CODE=$(openssl rand -hex 24)
echo "Keep this in your password manager: $CODE"
(umask 077; {
  echo "FOLIO_CODE_HASH=$(printf %s "$CODE" | openssl dgst -sha256 -r | cut -d' ' -f1)"
  echo "MINNIS_DOMAIN=planner.example.com"
} > .env)
```

**Start**

```sh
mkdir -p maj
docker compose up -d --build --wait
```

Caddy gets the HTTPS certificate by itself, and renews it.

### You already have a reverse proxy

Run only the `app` service (`docker compose up -d --build --wait app`) and send your proxy to its port 8080, over a Docker network or `127.0.0.1`. Four things matter:

| Setting | Value | Why |
|---|---|---|
| Largest request body | 10 MB | A first upload is sent in pieces of up to 8 MB. nginx allows 1 MB by default. |
| Read timeout | 60 s | Live updates keep a request open for 25 seconds. |
| Address | A whole domain, not `/minnis` | The page uses paths from the root. |
| Response headers | Leave them alone | The server sets its own security headers. |

## 3. Check

From any computer, not from the server itself:

```sh
python3 tools/check-server.py https://planner.example.com
```

It checks the certificate, the redirect to HTTPS, closed ports, security headers, refusals without the right key, large uploads and live updates. With the sign-up code, it also opens a test vault, writes to it, reads it back, then deletes it. Your notes are never touched. It takes about 30 seconds and should end with `Everything is fine.`

Run it again after each update or proxy change.

## 4. Connect the tablet and the phone

1. Put the address and the code in `keystore/sync.properties`:

   ```properties
   url=https://planner.example.com
   code=the sign-up code
   ```

2. Build and install the app: see [Building](BUILDING.md).
3. On the tablet, open **Settings**, then **Sync**, and turn it on.
4. Scan the QR code with your phone. On a computer, open your address and type the code shown under the QR code.

**Do not share this APK or attach it to a public release:** it contains your sign-up code.

## 5. Security

### How your notes are protected

- The tablet creates a random 128-bit secret. The encryption key and the reading rights are derived from it.
- Each item is encrypted on the tablet with AES-256-GCM, then sent. The phone decrypts it in the browser.
- The secret goes from the tablet to the phone in the QR code. It sits after the `#` of the address, a part browsers do not send to servers.
- Only the tablet has the right to write. A phone can read, and leave encrypted requests (tick, add) that the tablet applies.
- The server stores fingerprints of the access keys, not the keys.
- The container runs as a normal user, with a read-only system, no Linux capabilities and no published port.

### What it does not protect against

Know these limits before you put private notes on it:

- **Someone who controls your server** cannot read the stored notes. But they could change the web page, and a changed page could steal the key the next time you open it. Your server must stay yours.
- **The QR code is a key.** Anyone who photographs it can read everything. So can anyone holding your unlocked phone.
- **The server sees some traces:** IP addresses, times, and the number and size of items. Minnis writes no access log, and neither does the Caddy setup provided here. Your host may.
- **The tablet's own storage** is protected by Android and your screen lock, not by Minnis.
- **No outside audit** has been done. The code is short and open: [`server.py`](../web/server.py), [`ui/src/web/vault/`](../ui/src/web/vault/) and [`Vault.kt`](../app/src/main/java/app/folio/carnet/Vault.kt) hold most of it.

### Secure the machine

- [ ] Log in with SSH keys only (`PasswordAuthentication no`).
- [ ] Turn on automatic security updates (`unattended-upgrades` on Debian and Ubuntu).
- [ ] Open only 22, 80 and 443 in your host's firewall. Docker bypasses `ufw` for the ports it publishes, so do not rely on `ufw` alone.
- [ ] Do not add a `ports:` line to the `app` service.
- [ ] Keep `web/.env` and `keystore/` out of Git. They already are in `.gitignore`.
- [ ] Turn on two-factor login at your host and your domain registrar.

### If something leaks

| What | What to do |
|---|---|
| The QR code, or a lost phone | On the tablet: **Settings**, **Sync**, change the code. Every linked device loses access and the old vault is deleted from the server. Scan the new code. |
| The sign-up code or the APK | Create a new code (step 2), restart, rebuild the app. The leaked code only allowed opening new vaults, never reading yours. |
| The server | Turn off sync on the tablet, reinstall the machine, then start again with a new sign-up code and a new QR code. Your notes are still on the tablet. |

## 6. Maintenance

### Update the server

Read the changes, then:

```sh
git pull
(cd ui && npm ci && npm run build) && python3 web/build.py
cd web && docker compose pull https && docker compose build --pull && docker compose up -d --wait
```

The data is kept. Then run the check again.

### Update the tablet over the air

Your server also delivers new versions of the app: no cable, no store.

1. Create `keystore/deploy.env`, with the SSH address of your server and the folder that holds `docker-compose.yml`:

   ```sh
   HOTE=you@your-server
   DOSSIER=/path/to/minnis/web
   ```

2. Raise `versionCode` and `versionName` in `app/build.gradle.kts`.
3. Build, sign, then offer the version with a line about what is new:

   ```sh
   tools/apk.sh
   tools/publier.sh "What is new"
   ```

A dot appears next to **Settings** on the tablet. Open **Updates** and confirm: Android asks before installing, and your notes stay. The app only accepts a version signed with your key, and only a tablet linked to your server can download it.

### Back up

The tablet holds the original and makes its own daily backup: copy that one somewhere safe first. The server only holds an encrypted copy, which is useless without the tablet or a linked phone. If you still want to keep it:

```sh
cd web
docker compose exec -T app python -c "import sqlite3; sqlite3.connect('/data/coffre.db').execute(\"VACUUM INTO '/data/copy.db'\")"
docker compose cp app:/data/copy.db ./minnis-$(date +%F).db
docker compose exec -T app rm /data/copy.db
```

### Lost server

Install a new one at the same address with the same sign-up code. On the tablet, change the sync code: everything is sent again.

### Stop

Turn off sync on the tablet first: this deletes the vault from the server. Then run `docker compose down`. Adding `-v` also deletes the volumes, for good.

## 7. Troubleshooting

| What you see | Likely cause |
|---|---|
| Certificate error | The DNS record does not point here yet, or port 80 is closed. See `docker compose logs https`. |
| `no such file or directory: dist` | The web page is not built: run `python3 web/build.py`. |
| No Sync in Settings | The app was built without `keystore/sync.properties`. |
| The tablet says the server refuses (403) | The code in the app does not match `FOLIO_CODE_HASH`. |
| Refused with 413 | Your proxy limits the body size: allow 10 MB. |
| The phone updates only once a minute | Your proxy cuts long requests: allow 60 seconds. |
| "The server no longer knows this vault" | The server's data was lost. Change the code on the tablet. |

Minnis used to be called Folio. The `FOLIO_` settings and some file names keep that name so existing servers still work.

Found a security problem? Please report it privately, through the **Security** tab of the repository, not in a public issue.
