import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keys = Properties().apply {
    rootProject.file("keystore/keystore.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}

// Adresse du serveur de synchro et code qui permet d'y créer un coffre ; sans ce fichier, le réglage n'apparaît pas
val sync = Properties().apply {
    rootProject.file("keystore/sync.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}
fun syncValue(k: String) = "\"" + (findProperty("sync.$k") ?: sync.getProperty(k, "")) + "\""

android {
    namespace = "app.folio.carnet"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.minnis"
        minSdk = 29
        // 30 obligatoire : au-delà, Viwoods ferme l'accès à l'encre rapide
        targetSdk = 30
        versionCode = (findProperty("vc") as String?)?.toInt() ?: 54
        versionName = "0.32"
        buildConfigField("String", "SYNC_URL", syncValue("url"))
        buildConfigField("String", "SYNC_CODE", syncValue("code"))
        ndk { abiFilters += "arm64-v8a" }
    }
    signingConfigs {
        if (keys.isNotEmpty()) create("folio") {
            storeFile = rootProject.file("keystore/folio.jks")
            storePassword = keys.getProperty("password")
            keyAlias = "folio"
            keyPassword = keys.getProperty("password")
        }
    }
    buildTypes {
        release { signingConfig = signingConfigs.findByName("folio") }
        debug { applicationIdSuffix = ".test" }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint { disable += "ExpiredTargetSdkVersion" }
}

dependencies {
    // Lecture de l'écriture sur la tablette ; le modèle français se télécharge une fois
    implementation("com.google.mlkit:digital-ink-recognition:19.0.0")
    // QR code de liaison
    implementation("com.google.zxing:core:3.5.3")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

// La page est assemblée depuis ui/ avant chaque construction ; « npm ci » dans ui/ une première fois.
val buildPage by tasks.registering(Exec::class) {
    workingDir = rootProject.file("ui")
    commandLine("node", "build.mjs")
    inputs.files(fileTree(rootProject.file("ui")) { exclude("node_modules", "test") })
    outputs.file("src/main/assets/index.html")
}
tasks.named("preBuild") { dependsOn(buildPage) }
