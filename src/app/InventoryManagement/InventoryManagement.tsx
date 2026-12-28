import * as React from "react";
import { Alert, Button, Spinner } from "@patternfly/react-core";
import client from "src/apolloclient";
import { SettingsContext } from "../utils/SettingsContext";
import {
  GET_RESTOCK_ORDERS,
  GET_STOCK,
  ORDER_LABEL,
  REQUEST_RESTOCK,
  STATUS_LABEL,
  Kind,
  RestockOrder,
  StockRow,
  statusOf,
  toRows,
} from "./stock";
import { StockImage } from "./StockImage";
import { PageHeader } from "../utils/PageHeader";

const ALL = "すべて";
const SHORT = "在庫切れ・わずか";
const REFRESH_MS = 10000;

type Notice = { variant: "success" | "danger"; message: string } | null;

const InventoryManagement: React.FunctionComponent = () => {
  const { settings } = React.useContext(SettingsContext);
  const threshold = settings.inventoryAlertThreshold;
  const [rows, setRows] = React.useState<StockRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [kind, setKind] = React.useState<Kind>("item");
  const [category, setCategory] = React.useState(ALL);
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<string | null>(null);
  const [quantity, setQuantity] = React.useState("");
  const [note, setNote] = React.useState("");
  const [orders, setOrders] = React.useState<RestockOrder[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<Notice>(null);

  const load = React.useCallback(() => {
    client
      .query({ query: GET_STOCK, fetchPolicy: "no-cache" })
      .then((res: any) => {
        setRows(toRows(res?.data));
        setError(
          res?.errors?.length
            ? res.errors.map((e: any) => e.message).join(" / ")
            : null,
        );
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
    // 依頼の状況は補助の表示。取れなくても在庫は出す
    client
      .query({ query: GET_RESTOCK_ORDERS, fetchPolicy: "no-cache" })
      .then((res: any) => setOrders(res?.data?.restockOrders ?? []))
      .catch(() => setOrders([]));
  }, []);

  React.useEffect(() => {
    load();
    const id = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const ofKind = rows.filter((r) => r.kind === kind);
  const word = search.trim().toLowerCase();
  const visible = ofKind
    .filter(
      (r) =>
        category === ALL ||
        r.category === category ||
        (category === SHORT && statusOf(r.quantity, threshold) !== "ok"),
    )
    .filter((r) => `${r.name} ${r.id}`.toLowerCase().includes(word))
    .sort((a, b) => a.quantity - b.quantity || a.id.localeCompare(b.id));
  const max = Math.max(1, ...ofKind.map((r) => r.quantity));
  const current = ofKind.find((r) => r.id === selected) ?? visible[0];

  // 選んだ品目が変わったときだけ入力欄を作り直す (定期更新で入力中の値を消さない)
  const currentId = current?.id;
  React.useEffect(() => {
    setQuantity("");
    setNote("");
  }, [currentId]);

  const request = (row: StockRow, wanted: number) => {
    if (!Number.isInteger(wanted) || wanted < 1) {
      setNotice({
        variant: "danger",
        message: "数量には1以上の整数を入力してください",
      });
      return;
    }
    setBusy(true);
    setSelected(row.id);
    setNotice(null);
    client
      .mutate({
        mutation: REQUEST_RESTOCK,
        variables: {
          kind: row.kind === "part" ? "PART" : "ITEM",
          itemId: row.id,
          quantity: wanted,
          note,
        },
      })
      .then((res: any) => {
        const result = res?.data?.requestRestock;
        setNotice(
          result?.success
            ? { variant: "success", message: result.message }
            : {
                variant: "danger",
                message: result?.message ?? "依頼に失敗しました",
              },
        );
        setQuantity("");
        setNote("");
        load();
      })
      .catch((e) => setNotice({ variant: "danger", message: String(e) }))
      .finally(() => setBusy(false));
  };

  const pending = (id: string) =>
    orders.some((o) => o.itemId === id && o.state === "PENDING");
  const nameOf = (id: string) => rows.find((r) => r.id === id)?.name ?? id;

  const chip = (label: string, on: boolean, onClick: () => void) => (
    <button
      type="button"
      key={label}
      className={`ho-chip${on ? " ho-on" : ""}`}
      aria-pressed={on}
      onClick={onClick}
    >
      {label}
    </button>
  );
  const changeKind = (next: Kind) => {
    setKind(next);
    setCategory(ALL);
    setSelected(null);
  };

  return (
    <div className="ho-page">
      <PageHeader
        title="在庫管理"
        description="残りの少ないものから並びます。品目を選ぶと、生産管理に補充を依頼できます"
      />
      <div className="ho-chips">
        {chip("機材", kind === "item", () => changeKind("item"))}
        {chip("パーツ", kind === "part", () => changeKind("part"))}
      </div>
      {error && (
        <Alert
          variant="danger"
          isInline
          title={`在庫を取得できません: ${error}`}
        />
      )}
      {notice && (
        <Alert variant={notice.variant} isInline title={notice.message} />
      )}
      <div className="ho-chips">
        {[
          ALL,
          SHORT,
          ...(kind === "part"
            ? Array.from(new Set(ofKind.map((r) => r.category)))
            : []),
        ].map((c) => chip(c, category === c, () => setCategory(c)))}
      </div>
      {loading ? (
        <Spinner aria-label="在庫を読み込み中" />
      ) : (
        <div className="ho-split">
          <div className="ho-card">
            <input
              className="ho-input"
              value={search}
              placeholder="品名・部品IDで探す"
              aria-label="品名・部品IDで探す"
              onChange={(e) => setSearch(e.target.value)}
            />
            <table className="ho-table" aria-label="在庫一覧">
              <thead>
                <tr>
                  <th>品目</th>
                  <th>残数</th>
                  <th aria-label="残数の目安" />
                  <th>状態</th>
                  <th>補充の目安</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const status = statusOf(row.quantity, threshold);
                  return (
                    <tr
                      key={row.id}
                      className={row.id === current?.id ? "ho-on" : ""}
                      onClick={() => setSelected(row.id)}
                    >
                      <td>
                        <div className="ho-item">
                          <StockImage row={row} out={status === "out"} />
                          <div>
                            <button type="button" className="ho-rowbutton">
                              {row.name}
                            </button>
                            {row.name !== row.id && <small>{row.id}</small>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <b>{row.quantity}</b>
                      </td>
                      <td>
                        <span className={`ho-bar ho-${status}`}>
                          <i
                            style={{ width: `${(row.quantity / max) * 100}%` }}
                          />
                        </span>
                      </td>
                      <td>
                        <span className={`ho-tag ho-${status}`}>
                          {STATUS_LABEL[status]}
                        </span>
                        {pending(row.id) && <small>依頼中</small>}
                      </td>
                      <td>
                        {row.restockSeconds !== undefined
                          ? `${row.restockSeconds}秒`
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={5}>該当する品目はありません</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {current && (
            <aside className="ho-card ho-panel" aria-label="補充">
              <StockImage row={current} out={current.quantity === 0} large />
              <span
                className={`ho-tag ho-${statusOf(current.quantity, threshold)}`}
              >
                {STATUS_LABEL[statusOf(current.quantity, threshold)]}
              </span>
              <h2>{current.name}</h2>
              <span className="ho-big">{current.quantity}</span>
              <span className="ho-sub">現在の残数</span>
              <label>
                補充後の残数 (希望)
                <input
                  className="ho-input"
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </label>
              <label>
                生産管理へのメモ (任意)
                <input
                  className="ho-input"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              {pending(current.id) && (
                <span className="ho-sub">承認待ちの依頼があります</span>
              )}
              <div className="ho-chips" style={{ marginTop: 14 }}>
                <Button
                  isDisabled={busy || quantity === ""}
                  onClick={() => request(current, Number(quantity))}
                >
                  補充を依頼
                </Button>
              </div>
            </aside>
          )}
        </div>
      )}
      {orders.length > 0 && (
        <div className="ho-card" style={{ marginTop: 16 }}>
          <h2>補充の依頼</h2>
          <table className="ho-table" aria-label="補充の依頼">
            <thead>
              <tr>
                <th>依頼日時</th>
                <th>品目</th>
                <th>残数の希望・承認</th>
                <th>メモ</th>
                <th>状況</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.requestId}>
                  <td>{new Date(o.requestedAt).toLocaleString("ja-JP")}</td>
                  <td>{nameOf(o.itemId)}</td>
                  <td>{o.quantity}</td>
                  <td>{o.note ?? ""}</td>
                  <td>{ORDER_LABEL[o.state]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export { InventoryManagement };
