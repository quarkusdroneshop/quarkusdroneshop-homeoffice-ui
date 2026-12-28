import * as React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { ApolloProvider } from '@apollo/react-hooks';
import mockClient from 'src/__mocks__/apolloclient';

import { OrderBoard } from './OrderBoard';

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

  test('3 列（In Queue・In Progress・Order Up）が表示される', async () => {
    await act(async () => { renderOrderBoard(); });
    await waitFor(() => {
      expect(screen.getByText('受付')).toBeInTheDocument();
      expect(screen.getByText('製造中')).toBeInTheDocument();
      expect(screen.getByText('完了')).toBeInTheDocument();
    });
  });

  test('GraphQL 未接続時にエラーが表示される', async () => {
    await act(async () => { renderOrderBoard(); });
    await waitFor(() => {
      // PatternFly の Alert は role="alert" を持たないため、表示されるエラー文言で確かめる
      expect(screen.getByText(/GraphQL unavailable/)).toBeInTheDocument();
    });
  });

  test('失敗した注文の欄を表示する', async () => {
    (mockClient.query as jest.Mock).mockResolvedValue({
      data: {
        liveOrders: [],
        failedOrders: [{ orderId: 'ORD-F01', name: 'hanako', item: 'QDC_A101', failedAt: '2026-12-28T00:00:00Z', verdict: 'INCOMPLETE', status: 'FAILED' }],
      },
    });
    await act(async () => { renderOrderBoard(); });
    expect(await screen.findByText('hanako')).toBeInTheDocument();
    expect(screen.getByText('未完了')).toBeInTheDocument();
  });
});
