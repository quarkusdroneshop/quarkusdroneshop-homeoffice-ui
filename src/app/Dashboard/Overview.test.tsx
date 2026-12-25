import { hourly, niceMax } from './Overview';

test('毎時 0 分の区切りで数え、24時間より前は数えない', () => {
  const now = Date.parse('2026-01-02T10:00:00Z');
  const at = (t: string) => ({ status: 'IN_QUEUE', createdAt: t });
  const counts = hourly([at('2026-01-02T10:00:00Z'), at('2026-01-02T09:59:00Z'), at('2026-01-02T09:10:00Z'),
    at('2026-01-01T11:00:00Z'), at('2026-01-01T10:59:00Z')], now);
  expect(counts).toHaveLength(24);
  expect(counts.slice(-2)).toEqual([2, 1]);
  expect(counts[0]).toBe(1);
  expect(counts.reduce((a, b) => a + b, 0)).toBe(4);
});

test('目盛りの最大値は、4 で割り切れるきりのよい数にする', () => {
  expect([0, 3, 4, 5, 37].map(niceMax)).toEqual([4, 4, 4, 8, 40]);
});
