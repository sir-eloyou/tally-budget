# Tally Budget · Flutter

Responsive Flutter client for the Tally Budget API. The overview groups
activity budgets by start year and currency. Only verified and reimbursed
expenses count as spent. Organization allocations are managed separately
on the Budgets tab.

## Local browser demo

Use Flutter 3.50.4 / Dart 3.14.4 and the repo's Node dependencies.
Start the local API from the repository root with port 3000 available:

```sh
npm ci
node flutter_app/tool/demo.mjs
```

This creates a sample ward under `data/flutter-demo/` on first use.
It persists changes locally and uses the project's existing JSON database mode.
Run the client in another terminal:

```sh
cd flutter_app
flutter pub get
flutter run -d web-server --web-hostname 127.0.0.1 --web-port 8080 --dart-define=LOCAL_DEMO=true
```

Open <http://127.0.0.1:8080/>. The demo signs in as the bishopric on
the first visit. Use the avatar menu to sign out, then choose a role
to fill in the local credentials. The four accounts are `bishopric@local.test`,
`clerk@local.test`, `leader@local.test` and `member@local.test`, all with
the local password `password123`. The leader is assigned to Young Men.

## Other environments

### Publish with the Next.js site

The public Flutter site is served at `/flutter` and uses `/api` on the
same host. From `flutter_app/`, build the release assets **before** each
Vercel CLI deployment:

```sh
flutter build web --release --base-href=/flutter/ --no-web-resources-cdn --dart-define=API_URL=same-origin --output=../public/flutter
```

Then deploy from the repository root. `public/flutter/` is generated locally
and excluded from Git. A fresh checkout or a Git-triggered deploy needs the
Flutter build step to include this client. Do not copy the demo build here.

### Standalone deployment

`API_URL` defaults to `http://127.0.0.1:3000`. For a separate HTTPS API,
use its origin without a trailing slash. Configure `CORS_ALLOWED_ORIGINS`
on the API with the exact Flutter web origin, and serve Flutter over HTTPS
for secure storage. Omit `LOCAL_DEMO` outside the local sample ward.

```sh
flutter build web --no-web-resources-cdn --dart-define=API_URL=https://your-ward.example
```

Serve `build/web/` as a static site. Android and iOS runners are included;
use `flutter run -d <device> --dart-define=API_URL=https://your-ward.example`
on a configured development machine. Phones need an API reachable from the
device. Configure iOS signing before distributing an iOS build.

### Signed Android APK

The Flutter package ID is `app.tallybudget.tally_budget`. Android treats it
as a separate app from the Expo package `com.tallybudget.app`.

Use the original signing key for every update. Keep the keystore and
properties file in a private backup outside Git. `TALLY_SIGNING_PROPERTIES`
points to a Java properties file containing `storeFile` (absolute path),
`storePassword`, `keyAlias` and `keyPassword`. Gradle also supports a local
`android/key.properties` file. Release builds require these credentials.

From `flutter_app/`, with Flutter, JDK 21 and the Android SDK available:

```sh
export TALLY_SIGNING_PROPERTIES="$HOME/.local/share/tally-budget/android/key.properties"
flutter build apk --release --dart-define=API_URL=https://protect-church-funds.vercel.app
```

The universal APK is `build/app/outputs/flutter-apk/app-release.apk`.
Increase the build number after `+` in `pubspec.yaml` for each new release.

## Checks

Run `flutter analyze` and `flutter test` here. The API checks run from the
repo root with `npm run test:mobile`; stop the local Next.js dev server
first because the test starts its own instance using a temporary database.

Inter is bundled under the [SIL Open Font License](assets/OFL.txt).
