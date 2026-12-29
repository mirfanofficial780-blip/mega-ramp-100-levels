# MEGA RAMP: 100 LEVELS

A playable browser prototype built with Three.js and Rapier 3D. The project includes a physics-driven car, 100 parameterized course layouts, unlock progression, crash counter, restart, mobile touch controls, camera toggle, and local progress storage.

## Run locally
Because this project uses JavaScript modules, serve the folder over HTTP (do not open `index.html` directly).

```bash
cd mega_ramp_100
python -m http.server 8000
```
Open http://localhost:8000 in Chrome, Edge, or Firefox. Internet is required on first load for the Three.js and Rapier modules from jsDelivr.

## Controls
- W / Up: accelerate
- S / Down: brake / reverse
- A,D / Left,Right: steer
- Space: handbrake
- R: restart from current checkpoint
- C: toggle chase / first-person camera
- Mobile: on-screen controls

## Notes and limitations
This is a complete playable prototype/source foundation, not a claim of AAA production art. The car and course pieces are procedurally assembled meshes; no third-party GLB vehicle or HDRI is bundled. Physics uses a rigid-body chassis with friction colliders and torque steering rather than a full four-wheel raycast suspension vehicle model. Course layouts vary by level parameters and obstacle placement, but they are generated from a reusable system rather than 100 individually hand-authored tracks. For a true premium release, replace the procedural car with a licensed detailed GLB, add a four-wheel suspension controller, authored moving obstacles, baked environment assets, and device profiling.

## Build Android APK free with GitHub Actions
1. Upload the project files (including hidden `.github/workflows/android-apk.yml`) to the root of a GitHub repository on branch `main`.
2. Open the repository's **Actions** tab and choose **Build MEGA RAMP Android APK**.
3. Tap **Run workflow** and wait for the green check.
4. Open that completed run, scroll to **Artifacts**, and download `mega-ramp-debug-apk`.
5. Extract the downloaded artifact ZIP on Android and install `app-debug.apk`. You may need to allow Chrome/Files to install unknown apps.

This workflow produces a debug APK for testing, not a Play Store release-signed APK. It uses GitHub-hosted Ubuntu runners and Capacitor Android.
