import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keys = Properties().apply {
    rootProject.file("keystore/keystore.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}

// Address of the sync server and code that allows creating a vault on it; without this file, the setting does not show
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
        // Must stay 30: beyond, Viwoods closes access to the fast ink
        targetSdk = 30
        versionCode = (findProperty("vc") as String?)?.toInt() ?: 69
        versionName = "0.46.1"
        (findProperty("vn") as String?)?.let { versionName = it }
        buildConfigField("String", "SYNC_URL", syncValue("url"))
        buildConfigField("String", "SYNC_CODE", syncValue("code"))
        // Where an app without a sync server looks for updates: see gradle.properties
        buildConfigField("String", "UPDATE_URL", "\"${findProperty("updates.url") ?: ""}\"")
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
    // Handwriting recognition on the tablet; the model is downloaded once
    implementation("com.google.mlkit:digital-ink-recognition:19.0.0")
    // Pairing QR code
    implementation("com.google.zxing:core:3.5.3")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

// The page is assembled from ui/ before each build; run "npm ci" in ui/ once first.
val buildPage by tasks.registering(Exec::class) {
    workingDir = rootProject.file("ui")
    commandLine("node", "build.mjs")
    inputs.files(fileTree(rootProject.file("ui")) { exclude("node_modules", "test") })
    outputs.file("src/main/assets/index.html")
}
tasks.named("preBuild") { dependsOn(buildPage) }
