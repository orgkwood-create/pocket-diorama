# Assets and third-party software

| What | Where | License |
|---|---|---|
| App code | `web/src`, `web/i18n`, `web/www/index.html`, `android`, `tools` | MIT, see `LICENSE` |
| Default figure "Lantern Keeper" | `web/www/keeper.glb` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credit "Lantern Keeper by orgkwood". AI-made: picture by ChatGPT, 3D by Meshy |
| App icon, mode icons, screenshots | `android/res`, `web/www/icons`, `docs` | App icon MIT; mode icons and screenshots show the default figure, CC BY 4.0, by orgkwood |
| Scenery, materials, props | `web/www/env`, `web/www/props` | [Poly Haven](https://polyhaven.com), CC0. Full list in `web/www/credits.en.html` |
| three.js 0.170.0 | npm | MIT |
| meshoptimizer decoder (in three.js) | npm | MIT |
| Draco decoder (in three.js) | npm | Apache 2.0 |
| MediaPipe Tasks Vision 1.5.0 | npm | Apache 2.0, notice in `web/www/licenses/mediapipe-notice.txt` |
| Face Landmarker model | `web/www/face.task` | Google, Apache 2.0 |

License texts that ship inside the app are in `web/www/licenses`. The in-app credits pages are made by `python3 tools/make-credits.py`.
