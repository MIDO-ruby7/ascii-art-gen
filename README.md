# ascii-art-gen

Browserで画像/GIFからワード埋め ASCII アートを生成し、Cloudflare Worker + D1 に保存します。公開ギャラリー、ログイン時の非公開保存、マイ作品の編集・削除、GIF 書き出し・X シェア（ページ URL）、ログイン限定のターミナル用スクリプト DL に対応しています。

## 前提

- [Bun](https://bun.sh) 1.x（手順・ロックファイルは **Bun 前提**。`bun install` で `bun.lockb` がルートと `worker/` に生成されます）

## 構成

- **フロント**: Vite + React（`/`）
- **API**: Cloudflare Workers + Hono（ベースパス **`/api/v1`**）
- **DB**: D1（`arts`, `users`, `config`）

OpenAPI 3.1: [openapi/openapi.yaml](openapi/openapi.yaml)

## 開発

リポジトリルートで依存関係を入れ、Vite を起動します。

```bash
bun install
bun run dev
```

別ターミナルで Worker（D1 ローカルは wrangler の指示に従う）:

```bash
bun run worker:dev
```

（中身は `worker` で `bun run dev` → `wrangler dev`）

同等の手動起動:

```bash
cd worker && bun install && bun run dev
```

Vite は `vite.config.ts` で `/api` を `http://localhost:8787` にプロキシします。

### D1 マイグレーション（ローカル）

```bash
bun run worker:migrate:local
```

または:

```bash
cd worker && bun run migrate:local
```

本番 DB:

```bash
bun run worker:migrate:remote
```

（Cloudflare にログイン済みであること）

### Worker のシークレット（例）

`worker` ディレクトリで `bunx wrangler secret put ...`（例: `JWT_SECRET`, `ADMIN_PASSWORD`, `GOOGLE_CLIENT_ID`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`）。

### ビルド・プレビュー

```bash
bun run build
bun run preview
```

## 主な API（v1）

| メソッド | パス | 説明 |
|----------|------|------|
| GET | `/api/v1/arts` | 公開一覧 |
| POST | `/api/v1/arts` | 作成（Cookie 任意、`isPublic`） |
| GET | `/api/v1/arts/:slug` | 詳細（非公開はオーナーのみ） |
| PATCH / DELETE | `/api/v1/arts/:slug` | オーナーのみ |
| GET | `/api/v1/arts/:slug/script` | ターミナル用 JS（**ログイン必須**；非公開はオーナーのみ） |
| GET | `/api/v1/me/arts` | ログインユーザーの一覧 |
| POST | `/api/v1/generations` | サーバ側 AI 生成 |
| `/api/v1/auth/*` | | login / logout / me |

## 本番

静的フロントは Cloudflare Pages にデプロイし、[public/_redirects](public/_redirects) で `/api/*` を Worker に向けてください。

### リデプロイ（ビルド → Worker → Pages）

リポジトリルートで（パスは環境に合わせて読み替え）:

```bash
cd /Users/midori/workspace/pf/ascii-art-gen
bun run build
bun run worker:deploy
cd worker && bunx wrangler pages deploy ../dist --project-name=ascii-art-gen --commit-dirty=true
```

`--commit-dirty=true` は作業ツリーが未コミットのときの Wrangler 警告を抑えるための指定で、不要なら省略して構いません。

## 補足

- **npm / Node**: `npm install` でも動かせますが、ドキュメントと運用は Bun を推奨します。
- **X シェア**: Web Intent で **作品ページの URL** を共有します（ブラウザから GIF を X に直接添付はしません。GIF はダウンロード後に手動添付可能）。
- **curl で script**: エンドポイントは **ログイン済みセッション Cookie 必須**です。ブラウザでログインしたうえで「Download」するか、`curl -b` で `session` を渡してください。非公開作品はオーナーのセッションだけが取得できます。

## 管理者 UI

アプリ画面上に管理リンクは出しません。AI 設定などの **管理者画面** は、ブラウザでパス **`/admin`** を直接開いてアクセスしてください（`ADMIN_PASSWORD` 等の設定は Worker のシークレット参照）。
