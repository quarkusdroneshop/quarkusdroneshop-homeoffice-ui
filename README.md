# homeoffice-ui

React + TypeScript 製のホームオフィスダッシュボード。`homeoffice-backend` の GraphQL API からデータを取得し、売上チャート・注文ボード・在庫アラートなどを表示します。

## 画面構成

| 画面 | パス | 概要 |
|---|---|---|
| ダッシュボード | `/` | 直近24時間の注文数などの数値と要対応、時間ごとの注文数、店舗別・商品別の売上、平均注文処理時間 |
| 注文ボード | `/orderboard` | 進行中の注文を、受付・移送・製造・発送・完了の 5 段階で表示します (直近 50 件)。完了した注文は 30 秒後に消えます |
| 在庫管理 | `/inventory` | 機材とパーツの在庫をイラスト付きで表示します。補充は、生産管理への依頼になります |
| 納期遵守 | `/delivery` | 発送と製造の納期遵守の状況。条件を選んで絞り込めます |
| システム | `/systemcomponents` | 各サービスの Pod の状態。A・B・C と工場 (F) のクラスタを表示します |
| 失敗した注文 | `/support` | 30 分以上完了していない注文を分析し、破棄か再投入を選びます |
| 設定 | `/settings/general`、`/settings/profile`、`/settings/cluster` | 更新間隔や在庫の基準、顧客360と生産管理の画面へのリンク、データの初期化、クラスタの設定 |

システムの状態とデータの初期化には、バックエンド側の Secret が必要です (quarkusdroneshop-homeoffice の README を参照)。初期化は合言葉が必要で、データは元に戻せません。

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
