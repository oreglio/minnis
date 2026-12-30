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
