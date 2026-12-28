import * as React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { ApolloProvider } from '@apollo/react-hooks';
import mockClient from 'src/__mocks__/apolloclient';

import { OrderBoard, stageOf, isExpired } from './OrderBoard';

const renderOrderBoard = () =>
  render(
    <ApolloProvider client={mockClient as any}>
      <OrderBoard />
    </ApolloProvider>
  );

describe('OrderBoard コンポーネント', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockClient.query as jest.Mock).mockRejectedValue(new Error('GraphQL unavailable'));
  });

  test('ページタイトルが表示される', async () => {
    await act(async () => { renderOrderBoard(); });
    await waitFor(() => {
      expect(screen.getByText('注文ボード')).toBeInTheDocument();
    });
  });

  test('5 段階を表示し、追跡の段階を一覧に反映する', async () => {
    (mockClient.query as jest.Mock).mockResolvedValue({
      data: {
        liveOrders: [{ orderId: 'abcdef12-0000', name: 'taro', item: 'QDC_A101', status: 'IN_QUEUE', createdAt: new Date().toISOString() }],
        orderStages: [{ orderId: 'abcdef12-0000', stage: 'TRANSPORT' }],
      },
    });
    await act(async () => { renderOrderBoard(); });
    expect(await screen.findByLabelText('段階: 移送')).toBeInTheDocument();
    ['受付 0', '移送 1', '製造 0', '発送 0', '完了 0'].forEach((text) =>
      expect(screen.getByText((_, e) => e?.textContent === text && e.children.length === 0 || e?.textContent === text && e.tagName === 'DIV')).toBeInTheDocument()
    );
  });

  test('追跡がない注文は、本社が知っている状態で表示する', () => {
    expect(stageOf('IN_QUEUE')).toBe('RECEIVED');
    expect(stageOf('IN_PROGRESS')).toBe('PRODUCTION');
    expect(stageOf('FULFILLED')).toBe('DONE');
    expect(stageOf('FULFILLED', 'SHIPPING')).toBe('SHIPPING');
    expect(stageOf('FULFILLED', 'RECEIVED')).toBe('DONE');
    expect(stageOf('IN_QUEUE', 'CANCELLED')).toBe('CANCELLED');
  });

  test('GraphQL 未接続時にエラーが表示される', async () => {
    await act(async () => { renderOrderBoard(); });
    await waitFor(() => {
      // PatternFly の Alert は role="alert" を持たないため、表示されるエラー文言で確かめる
      expect(screen.getByText(/GraphQL unavailable/)).toBeInTheDocument();
    });
  });

  test('完了して 30 秒を過ぎた注文だけを隠す', () => {
    const now = Date.parse('2026-12-28T10:00:00Z');
    expect(isExpired('DONE', '2026-12-28T09:59:40Z', now)).toBe(false);
    expect(isExpired('DONE', '2026-12-28T09:59:00Z', now)).toBe(true);
    expect(isExpired('CANCELLED', '2026-12-28T09:59:00Z', now)).toBe(true);
    expect(isExpired('PRODUCTION', '2026-12-28T09:00:00Z', now)).toBe(false);
    expect(isExpired('DONE', undefined, now)).toBe(false);
  });
});
