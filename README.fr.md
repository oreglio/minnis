# Minnis

**Le carnet manuscrit qui se souvient.** Pour tablettes à encre électronique, à commencer par la Viwoods AiPaper.

[English](README.md)

<p>
<img src="docs/images/day-fr.png" width="32%" alt="Aujourd’hui : reportées, priorités, à faire, réunions, notes et projets, tout à la main">
<img src="docs/images/ultrafocus-fr.png" width="32%" alt="Ultrafocus : une tâche sur un bloc noir, les deux suivantes dessous, et un cadre pour noter vite">
<img src="docs/images/tasks-fr.png" width="32%" alt="Toutes les tâches, par reportées, aujourd’hui, cette semaine et plus tard">
</p>

Tu écris au stylet, comme sur du papier. Minnis fait ce que le papier ne sait pas faire : une ligne écrite une fois se retrouve partout où elle doit être, et ce qui n'est pas fini aujourd'hui t'attend demain.

**[Voir la vidéo d’une minute](https://oreglio.github.io/minnis/#film)** (en anglais, sous-titrée)

**Développé avec l’IA, et fait pour être forké.** Ouvre-le avec ton propre agent de code et fais-en ton carnet : [comment faire](#fais-en-ta-version-avec-tes-agents).

- **Jour, semaine, calendrier.** Tâches, réunions, décisions et notes, de ta main.
- **Rien ne se perd.** Les tâches non faites se reportent toutes seules.
- **Ultrafocus.** Une tâche à l'écran, les suivantes dessous. Une idée passe ? Tu la notes sans quitter la page.
- **Projets, listes, habitudes, plusieurs carnets.**
- **Des pages à ta façon.** Choisis ce que montrent Accueil et Aujourd'hui, et dans quel ordre. 17 polices, et la taille de texte qui te va.
- **Lecture de l'écriture sur la tablette**, pour chercher dans tes notes ou les passer en texte d'un appui. Tes tracés ne partent nulle part pour être lus.
- **Marche sans internet.** Une sauvegarde par jour dans Téléchargements.
- **Synchro en option** vers ton téléphone ou ton navigateur, chiffrée de bout en bout, par un serveur que tu héberges. [Voir la vidéo](https://oreglio.github.io/minnis/#pair) (en anglais, sous-titrée)
- Interface en français, anglais, allemand, espagnol, italien, portugais, néerlandais et tchèque.

## L'essayer dans un navigateur

Il faut Node 22 ou plus récent.

```sh
cd ui
npm ci
npm run build
```

Ouvre ensuite `app/src/main/assets/index.html` : c'est toute l'app, avec des exemples gardés dans ton navigateur.

## L'installer sur une tablette

> [!WARNING]
> **Firmware Viwoods 3.16.16 (Android 16) : ne mets pas encore à jour si tu utilises Minnis.** Un utilisateur signale que Minnis s'y ferme au démarrage, car les apps n'ont plus accès à l'encre rapide. Depuis la 0.46, Minnis vérifie d'abord et démarre sans l'encre rapide, mais personne ne l'a encore essayée sur ce firmware : suis l'[issue 3](https://github.com/oreglio/minnis/issues/3) (en anglais). Déjà à jour ? Ne désinstalle pas Minnis : tes notes sont toujours sur la tablette.

1. **[Télécharge l'APK](https://github.com/oreglio/minnis/releases/latest)**, depuis la tablette ou un ordinateur. Depuis un ordinateur, copie-le sur la tablette en USB.
2. Ouvre-le depuis le gestionnaire de fichiers de la tablette, et autorise les apps de cette source.
3. Si Play Protect bloque, coupe-le le temps d'installer, puis réactive-le.

Pas besoin d'`adb` : certains firmwares Viwoods semblent le bloquer (`not support command`).

**Mises à jour** : à partir de la version 0.44, ouvre Réglages, puis Mises à jour. Minnis demande la dernière version à GitHub, et Android te demande avant de l'installer. Il ne vérifie que quand tu le demandes, sauf si tu choisis une fois par jour. Tu as une version plus ancienne ? Télécharge la 0.44 une fois et installe-la par-dessus : tes notes restent.

Cet APK n'a pas de synchro. Pour la synchro avec ton téléphone, construis la tienne.

### La construire soi-même

Il faut JDK 21 et le SDK Android.

```sh
(cd ui && npm ci)
./gradlew assembleDebug
```

L'APK est dans `app/build/outputs/apk/debug/`. Cette version debug sert à essayer : elle s'installe comme une app à part. **Pour t'en servir tous les jours, construis une version signée** : voir [Building a release](docs/BUILDING.md) (en anglais). Une app que tu as signée ne peut pas remplacer celle téléchargée, ni l'inverse : fais une sauvegarde dans Réglages, désinstalle, puis restaure-la.

| Appareil | État |
|---|---|
| Viwoods AiPaper 10,65″, Android 13 | Utilisé tous les jours, avec l'encre rapide |
| Viwoods AiPaper, firmware 3.16.16 (Android 16) | [Se fermait au démarrage](https://github.com/oreglio/minnis/issues/3) avant la 0.46, d'après un utilisateur ; pas réessayée depuis |
| Autres tablettes Android 10 ou plus (ARM 64 bits) | Devrait marcher avec l'encre ordinaire. Pas essayé : dis-nous |

## Fais-en ta version avec tes agents

Minnis est développé avec l'IA : le code, les tests et cette documentation sont écrits par des agents, dirigés par une personne qui se sert du carnet tous les jours.

Fais un fork et adapte-le. Ouvre le dépôt avec ton propre agent de code, dis-lui ce que ton carnet doit faire, et laisse-le travailler. [AGENTS.md](AGENTS.md) (en anglais) lui indique où sont les choses, comment lancer les tests et quelles règles garder. Si tu héberges ton serveur, ta version arrive ensuite sur ta tablette [sans câble](docs/SELF-HOSTING.fr.md#mettre-à-jour-la-tablette-sans-câble).

## La suite

- [Guide d’auto-hébergement](docs/SELF-HOSTING.fr.md) : installation, vérification, sécurité
- [Contribuer](CONTRIBUTING.md), [architecture](docs/ARCHITECTURE.md) et [format des données](docs/DATA-MODEL.md) (en anglais)

L’historique des versions est dans le [changelog](CHANGELOG.md), en anglais.

## Licence

[Apache 2.0](LICENSE). Les polices sont sous SIL Open Font License. La lecture de l'écriture utilise Google ML Kit, qui n'est pas open source : voir [NOTICE](NOTICE).

Minnis est un projet indépendant, sans lien avec Viwoods.
