**English** · [한국어](README.ko.md) · [日本語](README.ja.md)

<img src="docs/icon.png" width="96" alt="Pocket Diorama icon">

# Pocket Diorama

An Android app that turns a phone you no longer use into a 3D figure display.

![Screenshots](docs/screens.jpg)

- **Eye tracking**: the front camera follows your face, so the figure looks as if it stands inside the phone, or pops out of it.
- **Hologram**: mirrored, rotating picture for a case with a 45° clear plate. It starts by itself when the phone is laid face down.
- **Motion mount**: the figure hangs from a ring around the camera hole and swings with the phone. You can drag it to spin it, pull it along, or tap it, and chain, leather, cord and thread each move differently.
- **Snow globe**: shake the phone and the flakes fly. It can also react to music, clapping or your voice.
- **Touch view**: turn, zoom and move the scene with your fingers.
- Your own GLB figures and props, stands, scenery, lighting, campfire, saved scenes, and a private folder locked by fingerprint.
- Move your scenes to another phone in one file.
- Korean, English and Japanese.

## Download

Get the APK from [Releases](https://github.com/orgkwood-create/pocket-diorama/releases/latest) and open it on your phone. Android 9 or newer. You may have to allow installing apps from your browser or file manager.

The app has no internet permission: camera images are processed on the phone and are never stored or sent. The microphone is off unless you turn on the sound reaction of the snow globe, and then only the loudness is read, never recorded.

## Build

You need Node.js 20+, JDK 17+, and the Android SDK (`build-tools` 35 or newer and `platforms;android-35`).

```
npm install
npm run build
npm run apk
```

This makes `pocket-diorama.apk`. If the SDK is not found, set `ANDROID_HOME`. Building has been tested on Linux only.

The first build creates `debug.keystore` for signing. Android only updates an app that was signed with the same key, so to publish your own version use your own key through `KEYSTORE`, `KEYSTORE_PASS` and `KEY_ALIAS`, and never commit it.

To try it in a desktop browser, run `npm start` after `npm run build` and open http://localhost:8080. Sensors, fingerprint and brightness only work in the app. In a browser, MediaPipe may send usage metrics to Google; see `web/www/licenses/mediapipe-notice.txt`. The app cannot do this, because it has no internet permission. Keep that in mind if you add the permission.

## Change it

| To change | Look in |
|---|---|
| Screen layout and text | `web/www/index.html` |
| Main code | `web/src/app.js` |
| Hanging figure and ropes, their physics, snow globe, round bases, stands, campfire | `web/src/rope.js`, `globe.js`, `disc.js`, `stand.js`, `fire.js` |
| Photo scenery | `web/src/world.js`, `web/www/env` |
| Automatic texture reduction when a GLB is added | `web/src/slim.js` |
| Exporting and importing scenes | `web/src/share.js` |
| Face tracking | `web/src/track.js` |
| Translations | `web/i18n/strings.tsv`, one `Korean\|English\|Japanese` line per text. Korean is the key |
| Default figure | `web/www/keeper.glb`. A node named `lamp` marks where the lantern light comes from |
| Sensors, camera, private folder, app name | `android` |

If you publish a changed version, use a different package name. It is written in `android/AndroidManifest.xml`, `Main.java` and its folder path.

## Made with AI

This project was made with AI from start to finish. Claude (Anthropic) wrote all of the app code, the translations and this documentation. The default figure was drawn with ChatGPT and turned into 3D with Meshy. Concept, direction and testing on real phones by [orgkwood](https://github.com/orgkwood-create).

The scenery photos, materials and props are not AI-made. They come from Poly Haven.

## License

Code: [MIT](LICENSE), © 2026 orgkwood. Default figure "Lantern Keeper": CC BY 4.0, by orgkwood. Everything else is listed in [ASSETS.md](ASSETS.md).
