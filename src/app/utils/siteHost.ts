/**
 * 各サービスの Route のホスト名 (ドメインより前) を返す。
 * 1 クラスタ構成は、サイトごとに Namespace が違う (quarkusdroneshop-demo-a / -b / -c)。
 * この画面自身が -demo-c で開かれていれば 1 クラスタ構成とみなし、置き先のサイトの接尾辞を付ける。
 */
const SINGLE_UI = /^homeoffice-ui-quarkusdroneshop-demo-c\./;

export function siteHost(prefix: string, cluster: string, hostname: string = window.location.hostname): string {
  if (!SINGLE_UI.test(hostname)) return prefix;
  // 工場 (F) は、模擬工場が B で動いている
  const site = cluster.charAt(0) === "f" ? "b" : cluster.charAt(0);
  return `${prefix}-${site}`;
}
