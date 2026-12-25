import { hourly } from './Overview';

test('時間帯ごとに数え、4時間より前は数えない', () => {
  const now = Date.parse('2026-01-01T10:00:00Z');
  const at = (t: string) => ({ status: 'IN_QUEUE', createdAt: t });
  expect(hourly([at('2026-01-01T09:30:00Z'), at('2026-01-01T09:10:00Z'), at('2026-01-01T07:30:00Z'),
    at('2026-01-01T05:00:00Z')], now)).toEqual([0, 1, 0, 2]);
});
