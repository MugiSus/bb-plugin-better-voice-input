# Voice Input [Beta]

BB 0.51.0 の標準 Composer をもとにした個人用プラグインです。録音中もモデル選択を左に残し、右側に「×（キャンセル）→ 波形 → ■（録音停止）→ 送信」をまとめて表示します。波形の幅は最大 128px で、入力欄が狭いときは縮みます。

録音中は左のクリップアイコンからファイル選択を直接開けます。アップロード中は送信を一時的に無効にします。送信ボタンのサイズと操作欄の余白は録音開始前と同じ指定を使います。

録音中のライブ文字起こしはありません。■ を押すと、BB が録音を止めて文字起こしし、結果を下書きに追加します。送信ボタンを押すと文字起こし後に送信します。

モデル選択は BB が提供するものです。元からモデルを選べない入力欄では使えません。文字起こし中は送信先が変わらないように選択欄を無効にします。録音と文字起こしは BB が担当し、このプラグインが別のマイク入力を要求することはありません。

## ローカルでの利用

BB 0.51.0、Node.js 22.19 以降、pnpm を使用します。このフォルダに移動してから実行します。

```sh
pnpm install --frozen-lockfile --ignore-scripts
bb plugin types --check .
pnpm run typecheck
bb plugin build .
bb plugin install .
```

Settings → Appearance → Composer で Voice Input [Beta] を選びます。Automatic ではインストール直後に切り替わることがあります。切り替える前に録音を終了してください。元の表示に戻すには同じ設定で標準の Composer を選ぶか、`bb plugin disable inline-voice` を実行します。

## 開発

固定した作業フォルダからインストールした後、`bb plugin dev .` を起動すると、保存時にこのプラグインだけが再ビルドされます。BB 管理下の一時フォルダからインストールした場合は、`bb plugin source inline-voice` で実際に読み込まれる保存先を確認してください。

- `src/PromptBoxInternal.tsx` でモデル選択を録音中の行へ移します。
- `src/InlineVoiceBar.tsx` と `src/composer.css` で操作欄の配置と幅を調整します。
- `src/WaveformVisualizer.tsx` は画面更新に合わせて描画し、毎秒 60 回を目標に音量を読み取ります。波の速度は毎秒 150 CSS px です。右端から音量を取り込み、左端で透明になるまでフェードします。無音時は直径 3px の半透明の点を表示します。

標準 Composer 全体を差し替えるため、元の Composer に入る変更は自動では取り込まれません。プラグイン SDK の実験的な機能を利用しており、BB 0.52 以降では再確認が必要です。

Based on get-bb/bb, desktop-v0.51.0 (plugins/composer, voice components and plugin registry). See LICENSE.
