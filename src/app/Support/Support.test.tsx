import * as React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { ApolloProvider } from '@apollo/react-hooks';
import mockClient from 'src/__mocks__/apolloclient';

import { Support } from './Support';

const renderSupport = () =>
  render(
    <ApolloProvider client={mockClient as any}>
      <Support />
    </ApolloProvider>
  );

describe('Support コンポーネント', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockClient.query as jest.Mock).mockRejectedValue(new Error('GraphQL unavailable'));
  });

  test('ページタイトルが表示される', async () => {
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText('Support')).toBeInTheDocument();
    });
  });

  test('DLQ セクションが表示される', async () => {
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText(/Failed Orders \(DLQ\)/)).toBeInTheDocument();
    });
  });

  test('GraphQL 未接続時にエラーメッセージと、空の状態が表示される', async () => {
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText(/Failed to connect to backend/)).toBeInTheDocument();
      expect(screen.getByText('No Failed Orders')).toBeInTheDocument();
    });
  });

  test('失敗注文があるとき、注文と Retry ボタンが表示される', async () => {
    (mockClient.query as jest.Mock).mockResolvedValue({
      data: {
        failedOrders: [{
          orderId: 'ORD-E01', name: 'taro', item: 'QDC_A101',
          failureReason: 'OUT_OF_STOCK', failedAt: '2026-12-19T00:00:00Z', retryCount: 0,
        }],
      },
    });
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText('ORD-E01')).toBeInTheDocument();
      expect(screen.getAllByText('Retry').length).toBeGreaterThan(0);
    });
  });

  test('Refresh ボタンが表示される', async () => {
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText('Refresh')).toBeInTheDocument();
    });
  });
});
