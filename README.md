# Scrollio

A one-file reading app: a vertical feed of words, sentences and quotations shown as strips.

- `index.html` is the whole app. Open it in a browser, or install the Android build.
- The Write button opens the light writing page (one document, Leeriana's keys, the 🧶 Weaver keys and 📖 the mini reader), carried inside `index.html` and made by `tools/write-lite/`.
- The whole writing notebook, Leeriana, is inside `index.html` too, and opens from the light page's ☰ list. `tools/leeriana/` reads and writes it.
- `android/` wraps `index.html` in a WebView.
- Every push to `main` builds `Scrollio.apk` (GitHub Actions) and publishes it on the `apk` branch and as a workflow artifact.

The Android build is debug-signed with `android/debug.keystore` (the standard throwaway debug credentials) so that each new build installs over the last one and keeps your saved data. For a store release, sign with your own key through repository secrets instead.
