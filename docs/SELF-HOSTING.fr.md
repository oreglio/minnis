# Guide d'auto-hébergement

*[In English](SELF-HOSTING.md)*

Minnis marche sans serveur. Il en faut un seulement pour lire ton carnet sur un téléphone ou un ordinateur. Il n'y a pas de cloud Minnis : le serveur est à toi, et tes notes ne vont nulle part ailleurs.

1. [Ce qu'il faut](#1-ce-quil-faut)
2. [Installer](#2-installer)
3. [Vérifier](#3-vérifier)
4. [Relier la tablette et le téléphone](#4-relier-la-tablette-et-le-téléphone)
5. [Sécurité](#5-sécurité)
6. [Entretien](#6-entretien)
7. [En cas de problème](#7-en-cas-de-problème)

```
tablette   ── chiffré ──▶  proxy HTTPS (Caddy)  ──▶  serveur Minnis  ──▶  fichier SQLite
téléphone  ◀─ chiffré ───         443                 non exposé          éléments chiffrés
```

## 1. Ce qu'il faut

- Une machine Linux toujours allumée, avec [Docker](https://docs.docker.com/engine/install/) et Compose. Le serveur Minnis est limité à 256 Mo de mémoire.
- Un nom de domaine, par exemple `carnet.exemple.fr`, dont le DNS pointe vers la machine.
- Les ports 80 et 443 ouverts. Rien d'autre.
- Node 22+ et Python 3 pour construire la page web, et ce que demande [Building](BUILDING.md) pour construire l'app. Un autre ordinateur convient.

Le HTTPS est obligatoire : les navigateurs refusent de déchiffrer sur une page en simple HTTP.

## 2. Installer

**Récupérer le code et construire la page web**

```sh
git clone https://github.com/oreglio/minnis.git && cd minnis
(cd ui && npm ci && npm run build)
python3 web/build.py
```

**Choisir un code d'inscription.** Il décide quelles tablettes peuvent ouvrir un coffre. Le serveur n'en garde que l'empreinte.

```sh
cd web
CODE=$(openssl rand -hex 24)
echo "À garder dans ton gestionnaire de mots de passe : $CODE"
(umask 077; {
  echo "FOLIO_CODE_HASH=$(printf %s "$CODE" | openssl dgst -sha256 -r | cut -d' ' -f1)"
  echo "MINNIS_DOMAIN=carnet.exemple.fr"
} > .env)
```

**Démarrer**

```sh
mkdir -p maj
docker compose up -d --build --wait
```

Caddy obtient le certificat HTTPS tout seul, et le renouvelle.

### Tu as déjà un reverse proxy

Lance seulement le service `app` (`docker compose up -d --build --wait app`) et dirige ton proxy vers son port 8080, par un réseau Docker ou par `127.0.0.1`. Quatre points comptent :

| Réglage | Valeur | Pourquoi |
|---|---|---|
| Taille maximale d'une requête | 10 Mo | Le premier envoi part en morceaux de 8 Mo au plus. nginx accepte 1 Mo par défaut. |
| Délai de lecture | 60 s | Le temps réel garde une requête ouverte 25 secondes. |
| Adresse | Un domaine entier, pas `/minnis` | La page utilise des chemins depuis la racine. |
| En-têtes de réponse | Ne pas y toucher | Le serveur pose ses propres en-têtes de sécurité. |

## 3. Vérifier

Depuis n'importe quel ordinateur, mais pas depuis le serveur :

```sh
python3 tools/check-server.py https://carnet.exemple.fr
```

Le script contrôle le certificat, le passage en HTTPS, les ports fermés, les en-têtes de sécurité, les refus sans la bonne clé, les gros envois et le temps réel. Avec le code d'inscription, il ouvre aussi un coffre d'essai, y écrit, le relit, puis l'efface. Il ne touche jamais à tes notes. Il dure environ 30 secondes et doit finir par `Everything is fine.`

Relance-le après chaque mise à jour ou changement de proxy.

## 4. Relier la tablette et le téléphone

1. Mets l'adresse et le code dans `keystore/sync.properties` :

   ```properties
   url=https://carnet.exemple.fr
   code=le code d'inscription
   ```

2. Construis et installe l'app : voir [Building](BUILDING.md).
3. Sur la tablette, ouvre **Réglages**, puis **Synchro**, et active-la.
4. Scanne le QR code avec ton téléphone. Sur un ordinateur, ouvre ton adresse et tape le code affiché sous le QR code.

**Ne partage pas cet APK et ne le joins pas à une version publique :** il contient ton code d'inscription.

## 5. Sécurité

### Comment tes notes sont protégées

- La tablette crée un secret aléatoire de 128 bits. La clé de chiffrement et les droits de lecture en découlent.
- Chaque élément est chiffré sur la tablette en AES-256-GCM, puis envoyé. Le téléphone le déchiffre dans le navigateur.
- Le secret passe de la tablette au téléphone par le QR code. Il se trouve après le `#` de l'adresse, une partie que les navigateurs n'envoient pas aux serveurs.
- Seule la tablette a le droit d'écrire. Un téléphone peut lire, et déposer des demandes chiffrées (cocher, ajouter) que la tablette applique.
- Le serveur garde l'empreinte des clés d'accès, pas les clés.
- Le conteneur tourne sous un utilisateur ordinaire, avec un système en lecture seule, sans privilège Linux ni port publié.

### Ce que ça ne protège pas

À savoir avant d'y mettre des notes privées :

- **Quelqu'un qui contrôle ton serveur** ne peut pas lire les notes qui y sont gardées. Mais il pourrait modifier la page web, et une page modifiée pourrait voler la clé à ta prochaine visite. Ton serveur doit rester à toi.
- **Le QR code est une clé.** Qui le photographie peut tout lire. Qui tient ton téléphone déverrouillé aussi.
- **Le serveur voit quelques traces :** adresses IP, heures, nombre et taille des éléments. Minnis ne tient aucun journal d'accès, et le Caddy fourni ici non plus. Ton hébergeur, peut-être.
- **Le stockage de la tablette** est protégé par Android et ton verrouillage d'écran, pas par Minnis.
- **Aucun audit extérieur** n'a été fait. Le code est court et ouvert : l'essentiel est dans [`server.py`](../web/server.py), [`ui/src/web/vault/`](../ui/src/web/vault/) et [`Vault.kt`](../app/src/main/java/app/folio/carnet/Vault.kt).

### Sécuriser la machine

- [ ] Connexion SSH par clé seulement (`PasswordAuthentication no`).
- [ ] Mises à jour de sécurité automatiques (`unattended-upgrades` sur Debian et Ubuntu).
- [ ] Seulement 22, 80 et 443 ouverts dans le pare-feu de l'hébergeur. Docker contourne `ufw` pour les ports qu'il publie : ne compte pas sur `ufw` seul.
- [ ] Pas de ligne `ports:` ajoutée au service `app`.
- [ ] `web/.env` et `keystore/` hors de Git. Ils sont déjà dans `.gitignore`.
- [ ] Double authentification chez ton hébergeur et ton vendeur de domaine.

### Si quelque chose fuit

| Quoi | Que faire |
|---|---|
| Le QR code, ou un téléphone perdu | Sur la tablette : **Réglages**, **Synchro**, **Changer le code**. Tous les appareils reliés perdent l'accès et l'ancien coffre est effacé du serveur. Scanne le nouveau code. |
| Le code d'inscription ou l'APK | Crée un nouveau code (étape 2), redémarre, reconstruis l'app. Le code perdu permettait seulement d'ouvrir de nouveaux coffres, jamais de lire le tien. |
| Le serveur | Arrête la synchro sur la tablette, réinstalle la machine, puis repars avec un nouveau code d'inscription et un nouveau QR code. Tes notes sont toujours sur la tablette. |

## 6. Entretien

### Mettre à jour le serveur

Lis les changements, puis :

```sh
git pull
(cd ui && npm ci && npm run build) && python3 web/build.py
cd web && docker compose pull https && docker compose build --pull && docker compose up -d --wait
```

Les données sont gardées. Relance ensuite la vérification.

### Mettre à jour la tablette sans câble

Ton serveur distribue aussi les nouvelles versions de l'app : ni câble, ni magasin d'applications.

1. Crée `keystore/deploy.env`, avec l'adresse SSH de ton serveur et le dossier qui contient `docker-compose.yml` :

   ```sh
   HOTE=toi@ton-serveur
   DOSSIER=/chemin/vers/minnis/web
   ```

2. Augmente `versionCode` et `versionName` dans `app/build.gradle.kts`.
3. Construis, signe, puis propose la version avec une ligne sur ce qui change :

   ```sh
   tools/apk.sh
   tools/publier.sh "Ce qui est nouveau"
   ```

Un point apparaît à côté de **Réglages** sur la tablette. Ouvre **Mises à jour** et confirme : Android demande avant d'installer, et tes notes restent. L'app n'accepte qu'une version signée avec ta clé, et seule une tablette reliée à ton serveur peut la télécharger.

### Sauvegarder

L'original est sur la tablette, qui fait sa propre sauvegarde chaque jour : copie d'abord celle-là en lieu sûr. Le serveur n'a qu'une copie chiffrée, inutilisable sans la tablette ou un téléphone relié. Pour la garder quand même :

```sh
cd web
docker compose exec -T app python -c "import sqlite3; sqlite3.connect('/data/coffre.db').execute(\"VACUUM INTO '/data/copy.db'\")"
docker compose cp app:/data/copy.db ./minnis-$(date +%F).db
docker compose exec -T app rm /data/copy.db
```

### Serveur perdu

Installes-en un nouveau à la même adresse avec le même code d'inscription. Sur la tablette, change le code de synchro : tout est renvoyé.

### Arrêter

Arrête d'abord la synchro sur la tablette : le coffre est alors effacé du serveur. Puis `docker compose down`. Avec `-v`, les volumes sont effacés aussi, pour de bon.

## 7. En cas de problème

| Ce que tu vois | Cause probable |
|---|---|
| Erreur de certificat | Le DNS ne pointe pas encore ici, ou le port 80 est fermé. Voir `docker compose logs https`. |
| `no such file or directory: dist` | La page web n'est pas construite : `python3 web/build.py`. |
| Pas de Synchro dans les réglages | L'app a été construite sans `keystore/sync.properties`. |
| La tablette dit que le serveur refuse (403) | Le code de l'app ne correspond pas à `FOLIO_CODE_HASH`. |
| Refus 413 | Ton proxy limite la taille des requêtes : autorise 10 Mo. |
| Le téléphone ne se met à jour que chaque minute | Ton proxy coupe les longues requêtes : autorise 60 secondes. |
| « Le serveur ne connaît plus ce coffre » | Les données du serveur ont été perdues. Change le code sur la tablette. |

Minnis s'appelait Folio. Les réglages `FOLIO_` et quelques fichiers gardent ce nom pour que les serveurs existants marchent toujours.

Tu as trouvé une faille ? Signale-la en privé, par l'onglet **Security** du dépôt, pas dans un ticket public.
