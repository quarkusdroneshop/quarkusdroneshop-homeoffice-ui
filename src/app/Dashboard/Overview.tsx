import * as React from 'react';
import { Link } from 'react-router-dom';
import { gql } from '@apollo/client';
import client from 'src/apolloclient';
import { SettingsContext } from '../utils/SettingsContext';
import { GET_STOCK, StockRow, statusOf, toRows } from '../InventoryManagement/stock';

const GET_OVERVIEW = gql`
  query Overview {
    liveOrders {
      orderId
      status
      createdAt
    }
  }
`;

interface Order {
  status: string;
  createdAt: string;
}

const HOURS = 4;

/** 直近の時間帯ごとの注文数。最後の要素が今の時間帯。 */
export const hourly = (orders: Order[], now: number): number[] => {
  const counts = new Array(HOURS).fill(0);
  orders.forEach((o) => {
    const ago = Math.floor((now - new Date(o.createdAt).getTime()) / 3600000);
    if (ago >= 0 && ago < HOURS) counts[HOURS - 1 - ago] += 1;
  });
  return counts;
};

/** 数値と要対応。取得できない値は「—」にして、0 と区別する。 */
const Overview: React.FunctionComponent = () => {
  const { settings } = React.useContext(SettingsContext);
  const threshold = settings.inventoryAlertThreshold;
  const [orders, setOrders] = React.useState<Order[] | null>(null);
  const [rows, setRows] = React.useState<StockRow[] | null>(null);

  React.useEffect(() => {
    const load = () => {
      client.query({ query: GET_OVERVIEW, fetchPolicy: 'no-cache' })
        .then((res: any) => setOrders(res?.data?.liveOrders ?? null))
        .catch(() => setOrders(null));
      client.query({ query: GET_STOCK, fetchPolicy: 'no-cache' })
        .then((res: any) => setRows(res?.data?.warehousePartLevels ? toRows(res.data) : null))
        .catch(() => setRows(null));
    };
    load();
    const id = window.setInterval(load, 10000);
    return () => window.clearInterval(id);
  }, []);

  const todo = rows?.filter((r) => statusOf(r.quantity, threshold) !== 'ok').sort((a, b) => a.quantity - b.quantity);
  const counts = hourly(orders ?? [], Date.now());
  const top = Math.max(1, ...counts);
  const count = (status: string) => orders?.filter((o) => o.status === status).length ?? '—';

  return (
    <div className="ho-page">
      <div className="ho-kpis">
        <div className="ho-card"><small>直近4時間の注文</small><strong>{orders?.length ?? '—'}</strong></div>
        <div className="ho-card"><small>製造中</small><strong>{count('IN_PROGRESS')}</strong></div>
        <div className="ho-card"><small>完了</small><strong>{count('FULFILLED')}</strong></div>
        <div className="ho-card">
          <small>在庫切れのパーツ</small>
          <strong className="ho-out">{rows?.filter((r) => r.kind === 'part' && r.quantity === 0).length ?? '—'}</strong>
        </div>
      </div>
      <div className="ho-cols">
        <div className="ho-card">
          <b>時間ごとの注文数</b>
          <svg viewBox="0 0 400 150" width="100%" role="img" aria-label="時間ごとの注文数">
            {counts.map((c, i) => (
              <g key={i} transform={`translate(${i * 100 + 25},0)`}>
                <rect x="0" y={125 - (c / top) * 100} width="50" height={(c / top) * 100} rx="6" fill="#2b4fd0" />
                <text x="25" y={119 - (c / top) * 100} textAnchor="middle" fontSize="12">{c}</text>
                <text x="25" y="143" textAnchor="middle" fontSize="11" fill="#64748b">
                  {i === HOURS - 1 ? '1時間以内' : `${HOURS - i}時間前`}
                </text>
              </g>
            ))}
          </svg>
        </div>
        <div className="ho-card">
          <b>要対応</b>
          <table className="ho-table" aria-label="要対応">
            <tbody>
              {todo?.slice(0, 8).map((r) => (
                <tr key={r.id}>
                  <td><Link to="/inventory">{r.name}</Link></td>
                  <td><span className={`ho-tag ho-${statusOf(r.quantity, threshold)}`}>残 {r.quantity}</span></td>
                </tr>
              ))}
              {!todo && <tr><td>在庫を取得できません</td></tr>}
              {todo?.length === 0 && <tr><td>ありません</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export { Overview };
