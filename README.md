# homeoffice-ui

React + TypeScript 製のホームオフィスダッシュボード。`homeoffice-backend` の GraphQL API からデータを取得し、売上チャート・注文ボード・在庫アラートなどを表示します。

## 画面構成

| 画面 | パス | 概要 |
|---|---|---|
| ダッシュボード | `/` | 直近24時間の注文数などの数値と要対応、時間ごとの注文数、店舗別・商品別の売上、平均注文処理時間 |
| 在庫管理 | `/inventory` | パーツと機材の在庫を、残りの少ない順にイラスト付きで表示します (10秒ごとに更新)。区分と名前で絞り込み、品目を選んで補充、または在庫切れにできます |
| 進行中の注文 | `/orderboard` | ライブの注文を、受付・進行・完了の列で表示します。拠点で絞り込めます。デモ用に、受付の注文は画面上で数秒後に進行、完了へと進めて見せます (バックエンドの状態は変えません) |
| 失敗した注文 | `/support` | 失敗した注文 (DLQ) の理由と再試行回数を表示し、再実行できます |
| システム | `/systemcomponents` | 各サービスの状態 (CPU、メモリなど) |
| 設定 | `/settings/general`、`/settings/profile`、`/settings/cluster` | 表示や接続の設定 |

ダッシュボードの表示項目は、画面上部のラベルで切り替えられます。

## Apollo Client 設定

`src/apolloclient.ts`

```typescript
const link = new HttpLink({
  uri: process.env.REACT_APP_GRAPHQL_ENDPOINT,
  credentials: 'omit',  // cross-origin HTTPS バックエンドに対して必須
});
```

`credentials: 'omit'` を使用することで、`Access-Control-Allow-Origin: *` のバックエンドと組み合わせて CORS エラーを回避しています。

## ローカル開発

```shell
npm install
npm run start:dev
```

`homeoffice-backend` と PostgreSQL が起動している必要があります。GraphQL エンドポイントは環境変数 `REACT_APP_GRAPHQL_ENDPOINT` で設定します。

```shell
export REACT_APP_GRAPHQL_ENDPOINT=http://localhost:8080/graphql
```

## エンドポイント設定スクリプト

`set-endpoint.sh` を使うと、実行中の OpenShift Route から自動的にエンドポイントを設定してビルドできます。

```shell
bash set-endpoint.sh
```

## OpenShift デプロイ

```shell
oc new-app \
  -n quarkusdroneshop-demo \
  --name=homeoffice-ui \
  nodejs:latest~https://github.com/quarkusdroneshop/quarkusdroneshop-homeoffice-ui.git \
  --build-env=REACT_APP_GRAPHQL_ENDPOINT=https://<homeoffice-backend-route>/graphql

oc expose svc/homeoffice-ui
```

> **注意**: `homeoffice-backend` の OpenShift Route には TLS edge termination が必要です。`http://` の UI から `https://` のバックエンドに接続する際、Route に TLS 設定がないと HTTP 503 になります。

## 環境変数

| 変数名 | 説明 |
|---|---|
| `REACT_APP_GRAPHQL_ENDPOINT` | homeoffice-backend の GraphQL エンドポイント URL |

## 参考

- [quarkusdroneshop.github.io](https://quarkusdroneshop.github.io)
