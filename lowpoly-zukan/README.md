# ローポリ図鑑

街で見つけた物のまわりを一周撮るだけで、カクカクのローポリ3Dにして集めるPWA。
外部APIは使わず、切り抜きから3D化・保存まですべてiPhoneの中で処理します。

公開URL: https://hsgwtest-lgtm.github.io/information/lowpoly-zukan/

## 使い方

1. 「撮って採集」→ カメラと動きのセンサーを許可
2. 物を画面の円に入れて1枚撮り、物を見たまま横へ歩いて一周（8か所で自動撮影）
3. できれば最後に真上から1枚（形が正確になります）
4. 切り抜きを確認（ずれていれば写真をタップして「ここは物／ここは背景」で直す）
5. ローポリを確認 →「図鑑に入れる」

「写真から」では、一周を等間隔で撮った写真を撮った順に選んで作れます（センサー情報がないので、回った向きと撮った高さを画面で選びます）。

## しくみ

| 段階 | 中身 | ファイル |
| --- | --- | --- |
| 撮影 | 背面カメラ + DeviceOrientation で各写真の向きを記録 | `js/capture.js` |
| 切り抜き | MediaPipe Interactive Segmenter（端末内）。タップ位置を物／背景の指定に使う | `js/segment.js`, `js/mask.js` |
| 3D化 | シルエットの距離場を3Dグリッドに投影して削り出し（visual hull）→ Surface Nets → meshoptimizer で数百ポリゴンに | `js/recon.js` |
| 色付け | 各三角形を一番よく見えている写真から投影。背景は物の色で埋めて低解像度テクスチャに | `js/recon.js`, `js/paint.js` |
| 表示・保存 | three.js の360°ビュワー、単色背景。IndexedDB に保存、GLB で書き出し | `js/viewer.js`, `js/db.js` |

- 写真ごとの距離の違いは「写真の中の物の高さ＝1」とそろえて吸収します。真上からの写真は、横からの写真で作った形に合わせて位置と大きさを決めます。
- 切り抜きAI（約30MB）は初回だけ読み込み、以降は Service Worker が保存します。
- 苦手なもの：くぼみ（器の内側など）は埋まります。細い棒や網状の物は形になりにくいです。

## 開発

- `vendor/vendor.js` は three.js r180 + OrbitControls + GLTFExporter + meshoptimizer の simplifier を esbuild でまとめたもの。作り直しは `sh tools/build-vendor.sh`。
- ファイルを変えたら `version.js` の `APP_VERSION` を上げる（図鑑画面の下に表示され、キャッシュ名にも使われる）。
