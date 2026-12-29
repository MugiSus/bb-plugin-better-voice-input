# Better Voice Input

A [BB](https://getbb.app) plugin that replaces the default composer so you can keep switching models and attaching files while recording voice input, with cancel, a compact 60 Hz B-spline scrolling waveform, stop-to-draft, and send controls grouped on the right.

## Install

From the BB Marketplace (once listed) or directly from GitHub:

```sh
bb plugin install git:https://github.com/MugiSus/bb-plugin-better-voice-input.git@^0.2.0
```

Then open **Settings → Appearance → Composer** and select **Better Voice Input**.

## Local development

```sh
pnpm install --ignore-scripts
bb plugin types --check .
pnpm run typecheck
bb plugin build .
bb plugin install .
```

Use `bb plugin dev .` to rebuild and reload automatically on save.

## Notes

- Requires BB `>=0.52.0` (`@get-bb/plugin-sdk >=0.6.343`).
- All recording and transcription use BB's built-in voice service.
- Derived from [get-bb/bb](https://github.com/get-bb/bb) (`plugins/composer`, MIT License). See [LICENSE](./LICENSE).
