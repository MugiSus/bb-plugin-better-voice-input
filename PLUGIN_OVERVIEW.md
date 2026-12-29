Switch models or attach files without stopping voice dictation. Better Voice Input replaces the standard BB composer so the left side stays active with your attachment button and model picker while the right side shows cancel, a compact scrolling waveform, stop-to-draft, and send controls.

## What you get

- **Inline recording controls**: Keeps cancel (`×`), a live waveform up to 128 px wide, stop-and-transcribe (`■`), and send together on the right side of the action row.
- **Model switching during dictation**: Leaves BB's model picker interactive on the left while recording, then locks it during transcription so your destination cannot change mid-request.
- **Direct file attachments**: Click the paperclip button while recording to attach files; sending waits until uploads finish.
- **Smooth scrolling waveform**: Samples microphone loudness at 60 Hz, interpolates bar heights with a quadratic B-spline, and scrolls bars from right to left at 128 px/s with subtle dots during silence.

## How it works

After installing, open **Settings → Appearance → Composer** and select **Better Voice Input**.

All audio capture and transcription stay inside BB's built-in voice service—this plugin does not request a separate microphone stream or call external APIs. Stop (`■`) transcribes into the draft box, and Send transcribes and submits in one step. Switch back to the standard composer in Settings or disable the plugin at any time.

## Requirements and notes

- Requires **BB 0.52.0 or later** and BB's configured voice input service.
- Uses BB's experimental composer replacement slot (`experimental_composer`). Because it provides its own composer layout derived from [get-bb/bb](https://github.com/get-bb/bb) (MIT License), future changes to BB's default composer do not apply automatically until this plugin is updated.
