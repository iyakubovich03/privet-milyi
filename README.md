# Привет, милый

A photo booth for the «Привет, милый» trend that runs in the browser. Face and hand tracking run on the visitor's own device: the camera picture is never uploaded, and the video is saved only when the visitor saves or shares it.

## How this repository works

- `docs/` is the published site. GitHub Pages serves it from the `main` branch, `/docs` folder.
- `build.sh` copies the latest booth into `docs/`. After a change to the booth, run `./build.sh`, then commit and push.
- The tracking library and models load from jsDelivr and Google's model storage, at fixed versions.

The song excerpt in `docs/audio/` is from ICEGERGERT & A-This 52, «Не виновен». All rights belong to its owners.
