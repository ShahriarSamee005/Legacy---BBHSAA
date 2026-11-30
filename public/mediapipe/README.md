# MediaPipe files for the card photo step

Served from our own domain (teckstack.md 7), loaded only when the photo step opens.

| Path                                   | What                                               | Source                                                                                                                                                                                            |
| -------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `models/blaze_face_short_range.tflite` | Face Detector (auto-fit)                           | `https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite` (229,746 bytes, sha256 `b4578f35…0152f`)                           |
| `models/selfie_segmenter.tflite`       | Image Segmenter, selfie model (background removal) | `https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite` (249,537 bytes, sha256 `191ac952…6658b`)                                     |
| `wasm/`                                | MediaPipe wasm runtime                             | **Not in git.** Copied from `node_modules/@mediapipe/tasks-vision/wasm` by `scripts/copy-mediapipe-wasm.mjs` before `pnpm dev` / `pnpm build`, so it always matches the installed package (1.2.3) |

Models downloaded 2026-11-30 for step 1.7. MediaPipe and its models are by Google, Apache License 2.0.
