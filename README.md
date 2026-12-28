# DOPA Physics Sandbox

ブラウザ上で完結する**古典力学特化型**のインタラクティブ物理サンドボックス Web アプリケーションです。
質点・剛体・各種拘束・駆動装置・有名曲線台／レールを自由に配置し、物理シミュレーションと運動方程式（LaTeX）・エネルギーのリアルタイム出力を行えます。

## 主な特徴

- **質点 & 剛体（4形状）の統合シミュレーション**
  - 質点（固定ピン・質点同士の衝突対応）、剛体4形状（円・長方形・直角三角形・正三角形）
  - 剛体の運動モード3種：`Static`（固定台・壁）、`Dynamic`（動く台・転がる物体）、`Kinematic`（回転壁・振動床）
  - SAT＋2点クリッピング＋Sequential Impulse による反発・摩擦・回転衝突応答
- **拘束・リンク・駆動装置**
  - バネ/ダンパー、剛体棒（距離拘束）、たるむ紐（片側距離拘束）
  - バネ・棒・紐・滑車の端点は、質点にも剛体上の好きな点にも接続可能
  - **滑車**（固定滑車／動滑車：3点合計長拘束 $|PA|+|PB|\le L$）
  - **ねじりばね**（3質点間の角度バネ & 回転ジョイント内蔵角度バネ）
  - **回転ジョイント＋モーター**（剛体同士／背景ピン留め、目標角速度・最大トルク駆動）
  - **スラスター**（一定推力／正弦波周期外力／手動噴射 `T` キー・UIボタン）
- **有名曲線台 ＆ レール拘束**
  - サイクロイド・放物線・円弧・サイン波・懸垂線のパラメータ生成＆リアルタイム再編集
  - **台モード**（片面接触。質点・剛体とも衝突）と **レール拘束モード**（両側から外れないビーズ拘束。質点専用）に対応
- **リアルタイム数式 ＆ エネルギーモニター**
  - **KaTeX** による並進運動方程式・回転のオイラー方程式 $I\dot{\omega}=\sum\tau$ の自動導出
  - 運動エネルギー（並進＋回転）$T$、位置・弾性エネルギー $V$、全エネルギー $E$ のリアルタイムグラフ
- **ビジュアル ＆ データ共有**
  - ダークテーマ（`#08090d`）＋加算合成グロー付き軌跡トレイル＋速度ベクトル描画
  - 7分類・50種類の物理プリセット搭載、JSON エクスポート／インポート対応

## 技術スタック

- **フロントエンド**: Vite + React + TypeScript (`strict: true`)
- **スタイリング**: Tailwind CSS v4
- **描画**: HTML5 Canvas 2D
- **数式レンダリング**: KaTeX
- **ホスティング**: GitHub Pages（完全クライアントサイド完結）

## ディレクトリ構成

```text
.
├── .github/workflows/
│   └── deploy.yml              # GitHub Pages 自動デプロイ設定
├── src/
│   ├── engine/                 # 物理計算・数式生成コア（UI/DOM非依存）
│   │   ├── types.ts            # WorldState, Particle, RigidBody 等の型定義
│   │   ├── rigidBodyUtils.ts   # 頂点生成・慣性モーメント解析計算
│   │   ├── curveUtils.ts       # 5種の有名曲線パラメータ生成
│   │   ├── links.ts            # 接続点（質点／剛体上の点）の共通処理
│   │   ├── forces.ts           # 力の法則 (ForceLaw) の一覧：力・位置エネルギー・数式の項
│   │   ├── constraints.ts      # 棒・紐・滑車の位置拘束
│   │   ├── collision.ts        # SAT + Sequential Impulse 衝突ソルバー
│   │   ├── polylineCollision.ts # 剛体と直線壁・曲線台の接触判定
│   │   ├── solver.ts           # Symplectic Euler + 拘束・駆動ソルバー
│   │   ├── equations.ts        # 運動方程式(LaTeX)・エネルギー算出
│   │   ├── presets.ts          # 基本プリセット16種と全プリセットの一覧
│   │   └── presetGallery.ts    # 追加プリセット34種（波・天体・からくり等）
│   ├── renderer/               # Canvas 2D 描画ロジック
│   │   └── drawWorld.ts        # 背景、剛体、拘束、駆動、レール、トレイル描画
│   ├── components/             # React UI コンポーネント
│   │   ├── CanvasView.tsx      # キャンバス操作・配置・ドラッグ・回転
│   │   ├── ToolBar.tsx         # 上部ヘッダー（プリセット・再生制御・表示・JSON入出力）
│   │   ├── ToolPalette.tsx     # 左サイドのカテゴリ別ツールパレット
│   │   ├── tools.ts            # ツール定義（種類・カテゴリ・操作説明）
│   │   ├── Inspector.tsx       # 選択要素・環境パラメータの編集パネル
│   │   └── MathPanel.tsx       # KaTeXによる運動方程式・エネルギーグラフ表示
│   └── App.tsx
├── agent.md
├── package.json
└── README.md
```

## セットアップ（ローカル開発）

```bash
# 依存パッケージのインストール
npm install

# 開発サーバーの起動
npm run dev

# 型チェックと本番ビルド
npm run build
```

## デプロイ（GitHub Pages）

`main` ブランチへ push すると `.github/workflows/deploy.yml` により自動でビルド・公開されます。

## ライセンス

MIT License