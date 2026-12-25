import * as React from 'react';
import { Link } from 'react-router-dom';
import { gql } from '@apollo/client';
import client from 'src/apolloclient';
import { SettingsContext } from '../utils/SettingsContext';
import { GET_STOCK, StockRow, statusOf, toRows } from '../InventoryManagement/stock';

const GET_OVERVIEW = gql`
  query Overview {
    liveOrders(hours: 24) {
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

const HOURS = 24;
const HOUR_MS = 3600000;

/** 直近 24 時間の、時刻の区切り (毎時 0 分) ごとの注文数。最後の要素が今の時間帯。 */
export const hourly = (orders: Order[], now: number): number[] => {
  const counts = new Array(HOURS).fill(0);
  orders.forEach((o) => {
    const ago = Math.floor(now / HOUR_MS) - Math.floor(new Date(o.createdAt).getTime() / HOUR_MS);
    if (ago >= 0 && ago < HOURS) counts[HOURS - 1 - ago] += 1;
  });
  return counts;
};

const W = 720;
const H = 240;
const PLOT = { left: 32, right: 4, top: 22, bottom: 24 };

/** 目盛りの最大値。4 本の目盛り線が整数になるように切り上げる。 */
export const niceMax = (value: number): number => {
  const step = Math.max(1, value / 4);
  const unit = 10 ** Math.floor(Math.log10(step));
  return 4 * unit * ([1, 2, 5, 10].find((n) => n * unit >= step) as number);
};

/** 上の 2 つの角だけを丸くした棒。 */
const bar = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(6, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

const HourlyChart: React.FunctionComponent<{ counts: number[]; now: number }> = ({ counts, now }) => {
  const top = niceMax(Math.max(...counts));
  const slot = (W - PLOT.left - PLOT.right) / counts.length;
  const base = H - PLOT.bottom;
  const y = (v: number) => base - (v / top) * (base - PLOT.top);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="時間ごとの注文数">
      <defs>
        <linearGradient id="ho-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b7cfa" />
          <stop offset="1" stopColor="#2b4fd0" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="ho-bar-now" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffa94d" />
          <stop offset="1" stopColor="#f76707" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1={PLOT.left} x2={W - PLOT.right} y1={y((top / 4) * i)} y2={y((top / 4) * i)}
            stroke="#e5e7eb" strokeDasharray={i ? '3 4' : undefined} />
          <text x={PLOT.left - 8} y={y((top / 4) * i) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{(top / 4) * i}</text>
        </g>
      ))}
      {counts.map((c, i) => {
        const current = i === counts.length - 1;
        const hour = new Date(now - (counts.length - 1 - i) * HOUR_MS).getHours();
        const x = PLOT.left + i * slot + slot * 0.18;
        const w = slot * 0.64;
        return (
          <g key={i} className="ho-bar">
            <title>{`${hour}時台: ${c}件`}</title>
            <rect x={PLOT.left + i * slot} y={PLOT.top} width={slot} height={base - PLOT.top} fill="transparent" />
            {c > 0 && <path d={bar(x, y(c), w, base - y(c))} fill={`url(#${current ? 'ho-bar-now' : 'ho-bar'})`} />}
            {c > 0 && <text x={x + w / 2} y={y(c) - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0f172a">{c}</text>}
            {(counts.length - 1 - i) % 3 === 0 && (
              <text x={x + w / 2} y={H - 6} textAnchor="middle" fontSize="11" fill={current ? '#f76707' : '#64748b'}>
                {current ? '現在' : `${hour}時`}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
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
  const count = (status: string) => orders?.filter((o) => o.status === status).length ?? '—';

  return (
    <div className="ho-page">
      <div className="ho-kpis">
        <div className="ho-card"><small>直近24時間の注文</small><strong>{orders?.length ?? '—'}</strong></div>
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
          <span className="ho-chart-note">直近24時間・合計 {orders ? counts.reduce((a, b) => a + b, 0) : '—'} 件</span>
          <HourlyChart counts={counts} now={Date.now()} />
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
