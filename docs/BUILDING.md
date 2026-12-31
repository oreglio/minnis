# Building a release

You need Node 22+, JDK 21 and the Android SDK (set `ANDROID_HOME`).

## 1. Create your signing key, once

```sh
mkdir -p keystore
keytool -genkeypair -keystore keystore/folio.jks -alias folio -keyalg RSA -keysize 4096 -validity 10000
```

Use the same password for the store and the key, then write it in `keystore/keystore.properties`:

```
password=your-password
```

**Back up the `keystore/` folder.** It is not in git. Android only updates an app signed with the same key: without it, you would have to uninstall Minnis, and restore a backup.

## 2. Build

```sh
(cd ui && npm ci)
./gradlew assembleRelease
adb install app/build/outputs/apk/release/app-release.apk
```

If the tablet refuses `adb install`, see [Install it on a tablet](../README.md#install-it-on-a-tablet).

An APK signed with your key cannot update one signed by someone else.

## 3. Sync, optional

Without the file below, the sync setting does not appear. To add it, set up [your own server](SELF-HOSTING.md) and create `keystore/sync.properties` **before** building:

```
url=https://planner.example.com
code=the-code-you-generated
```

The code is built into the APK, and it lets a tablet open a vault on your server. Do not publish that APK.

## 4. Updates inside the app, optional

An app gets its updates from one place only:

- **With a sync server**, from that server: see [Update the tablet over the air](SELF-HOSTING.md#update-the-tablet-over-the-air).
- **Without one**, from the address in `updates.url`, in `gradle.properties`. It is empty by default, and the Updates button does not show.

To offer your own releases, put `https://api.github.com/repos/<you>/<app>/releases/latest` there. A release needs a tag such as `v0.46`, one `.apk` file, and a higher `versionCode`. The first bullet list of its notes is shown on the tablet. Minnis checks the SHA-256 given by GitHub, then the signature: it refuses an APK signed with another key, so do not point it at someone else's releases.

The page and the server never see this address. The app sends nothing but the question.
