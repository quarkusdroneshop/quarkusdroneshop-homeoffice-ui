# 品質ゲートと ArgoCD によるリリース (homeoffice-ui)

品質ゲートを通ったイメージだけを、人の承認なしで、リリースします。通らなかったときは、人が判断して、ArgoCD で Sync します。
仕組みは `quarkusdroneshop-web` と同じです (`quarkusdroneshop-web/argocd/README.md` を参照)。違うのは、candidate の隔離です。

| パス | 内容 |
|---|---|
| `deploy/base/` | 本番扱いの `homeoffice-ui` (Deployment・Service・Route)。ArgoCD が管理する |
| `deploy/candidate/` | テスト専用の `homeoffice-ui-candidate`。Pipeline が起動し、終わったら消す (ArgoCD の管理外) |
| `argocd/application.yaml` | ArgoCD の Application。自動 Sync は、設定しない |
| `argocd/rbac.yaml` | Pipeline が、Application を更新・Sync できるようにする (web と同じ内容) |

## candidate について

`homeoffice-ui` は、Kafka も DB も持ちません。candidate (`homeoffice-ui-candidate`) は、同じイメージを、別名で起動するだけです。
画面の `/graphql` は、本番の `homeoffice-backend` に転送されます (読み取りが中心)。candidate が、本番の注文などを変更することは、ありません。

## 導入 (クラスタごとに 1 回。クラスタを変更する作業)

`quarkusdroneshop-web/argocd/README.md` の導入 (OpenShift GitOps、ラベル、`rbac.yaml`) が、済んでいること。そのうえで、

1. `oc apply -f argocd/application.yaml`
2. すでに動いている `homeoffice-ui` (`oc new-app` で作ったもの) の引き継ぎ:
   環境変数が、値の直書き (`value`) になっているため、そのままでは、ArgoCD が、ConfigMap から読む形 (`valueFrom`) に、変えられません。
   Deployment `homeoffice-ui` を 1 回だけ削除し、すぐに、Application を Sync してください (Service と Route は、そのまま引き継ぎます)。
   `homeoffice-ui` が、数十秒、止まります。

## 人が判断して Sync するとき

Application `quarkusdroneshop-homeoffice-ui` を、ArgoCD の画面で開き、注釈 `quarkusdroneshop.io/report-url` のレポートを確認してから、Sync します。
