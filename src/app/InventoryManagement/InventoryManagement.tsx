import * as React from 'react';
import { Alert, Button, Spinner } from '@patternfly/react-core';
import client from 'src/apolloclient';
import { SettingsContext } from '../utils/SettingsContext';
import {
  GET_STOCK, RESTOCK_ITEM, RESTOCK_PART, STATUS_LABEL, Kind, StockRow, statusOf, toRows,
} from './stock';
import { StockImage } from './StockImage';

const ALL = 'すべて';
const SHORT = '在庫切れ・わずか';
const REFRESH_MS = 10000;

type Notice = { variant: 'success' | 'danger'; message: string } | null;

const InventoryManagement: React.FunctionComponent = () => {
  const { settings } = React.useContext(SettingsContext);
  const threshold = settings.inventoryAlertThreshold;
  const [rows, setRows] = React.useState<StockRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [kind, setKind] = React.useState<Kind>('part');
  const [category, setCategory] = React.useState(ALL);
  const [search, setSearch] = React.useState('');
  const [selected, setSelected] = React.useState<string | null>(null);
  const [quantity, setQuantity] = React.useState('');
  const [seconds, setSeconds] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<Notice>(null);

  const load = React.useCallback(() => {
    client
      .query({ query: GET_STOCK, fetchPolicy: 'no-cache' })
      .then((res: any) => {
        setRows(toRows(res?.data));
        setError(res?.errors?.length ? res.errors.map((e: any) => e.message).join(' / ') : null);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    load();
    const id = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const ofKind = rows.filter((r) => r.kind === kind);
  const word = search.trim().toLowerCase();
  const visible = ofKind
    .filter((r) => category === ALL || r.category === category
      || (category === SHORT && statusOf(r.quantity, threshold) !== 'ok'))
    .filter((r) => `${r.name} ${r.id}`.toLowerCase().includes(word))
    .sort((a, b) => a.quantity - b.quantity || a.id.localeCompare(b.id));
  const max = Math.max(1, ...ofKind.map((r) => r.quantity));
  const current = ofKind.find((r) => r.id === selected) ?? visible[0];

  // 選んだ品目が変わったときだけ入力欄を作り直す (定期更新で入力中の値を消さない)
  const currentId = current?.id;
  React.useEffect(() => {
    setQuantity('');
    setSeconds('');
  }, [currentId]);

  const update = (row: StockRow, newQuantity: number, newSeconds?: number) => {
    const invalid = (n: number) => !Number.isInteger(n) || n < 0;
    if (invalid(newQuantity) || (newSeconds !== undefined && invalid(newSeconds))) {
      setNotice({ variant: 'danger', message: '数量と秒数には0以上の整数を入力してください' });
      return;
    }
    setBusy(true);
    // 残数が変わると並び順が変わるので、操作した品目を選んだままにする
    setSelected(row.id);
    setNotice(null);
    const request: Promise<any> = row.kind === 'part'
      ? client.mutate({
        mutation: RESTOCK_PART,
        variables: { partId: row.id, quantity: newQuantity, restockSeconds: newSeconds },
      })
      : client.mutate({ mutation: RESTOCK_ITEM, variables: { item: row.id, quantity: newQuantity } });
    request
      .then((res: any) => {
        const result = res?.data?.restockPart ?? res?.data?.restockInventoryItem;
        setNotice(result?.success
          ? { variant: 'success', message: result.message }
          : { variant: 'danger', message: result?.message ?? '更新に失敗しました' });
        setQuantity('');
        load();
      })
      .catch((e) => setNotice({ variant: 'danger', message: String(e) }))
      .finally(() => setBusy(false));
  };

  const chip = (label: string, on: boolean, onClick: () => void) => (
    <button type="button" key={label} className={`ho-chip${on ? ' ho-on' : ''}`} aria-pressed={on} onClick={onClick}>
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
      <h1>在庫管理</h1>
      <p className="ho-sub">残りの少ないものから並びます。品目を選ぶと補充できます</p>
      {error && <Alert variant="danger" isInline title={`在庫を取得できません: ${error}`} />}
      {notice && <Alert variant={notice.variant} isInline title={notice.message} />}
      <div className="ho-chips">
        {chip('パーツ', kind === 'part', () => changeKind('part'))}
        {chip('機材', kind === 'item', () => changeKind('item'))}
      </div>
      <div className="ho-chips">
        {[ALL, SHORT, ...(kind === 'part' ? Array.from(new Set(ofKind.map((r) => r.category))) : [])]
          .map((c) => chip(c, category === c, () => setCategory(c)))}
      </div>
      {loading ? (
        <Spinner aria-label="在庫を読み込み中" />
      ) : (
        <div className="ho-split">
          <div className="ho-card">
            <input className="ho-input" value={search} placeholder="品名・部品IDで探す" aria-label="品名・部品IDで探す"
              onChange={(e) => setSearch(e.target.value)} />
            <table className="ho-table" aria-label="在庫一覧">
              <thead>
                <tr><th>品目</th><th>残数</th><th aria-label="残数の目安" /><th>状態</th><th>補充の目安</th></tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const status = statusOf(row.quantity, threshold);
                  return (
                    <tr key={row.id} className={row.id === current?.id ? 'ho-on' : ''} onClick={() => setSelected(row.id)}>
                      <td>
                        <div className="ho-item">
                          <StockImage row={row} out={status === 'out'} />
                          <div>
                            <button type="button" className="ho-rowbutton">{row.name}</button>
                            {row.name !== row.id && <small>{row.id}</small>}
                          </div>
                        </div>
                      </td>
                      <td><b>{row.quantity}</b></td>
                      <td>
                        <span className={`ho-bar ho-${status}`}><i style={{ width: `${(row.quantity / max) * 100}%` }} /></span>
                      </td>
                      <td><span className={`ho-tag ho-${status}`}>{STATUS_LABEL[status]}</span></td>
                      <td>{row.restockSeconds !== undefined ? `${row.restockSeconds}秒` : '—'}</td>
                    </tr>
                  );
                })}
                {visible.length === 0 && <tr><td colSpan={5}>該当する品目はありません</td></tr>}
              </tbody>
            </table>
          </div>
          {current && (
            <aside className="ho-card ho-panel" aria-label="補充">
              <StockImage row={current} out={current.quantity === 0} large />
              <span className={`ho-tag ho-${statusOf(current.quantity, threshold)}`}>
                {STATUS_LABEL[statusOf(current.quantity, threshold)]}
              </span>
              <h2>{current.name}</h2>
              <span className="ho-big">{current.quantity}</span>
              <span className="ho-sub">現在の残数</span>
              <label>
                補充後の残数
                <input className="ho-input" type="number" min={0} value={quantity}
                  onChange={(e) => setQuantity(e.target.value)} />
              </label>
              {current.kind === 'part' && (
                <label>
                  補充にかかる秒数 (空欄は変更しない)
                  <input className="ho-input" type="number" min={0} value={seconds}
                    placeholder={String(current.restockSeconds)} onChange={(e) => setSeconds(e.target.value)} />
                </label>
              )}
              <div className="ho-chips" style={{ marginTop: 14 }}>
                <Button isDisabled={busy || quantity === ''} onClick={() =>
                  update(current, Number(quantity), seconds === '' ? undefined : Number(seconds))}>
                  補充する
                </Button>
                <Button variant="secondary" isDisabled={busy || current.quantity === 0} onClick={() => update(current, 0)}>
                  在庫切れにする
                </Button>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};

export { InventoryManagement };
