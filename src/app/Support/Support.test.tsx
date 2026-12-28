import * as React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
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
      expect(screen.getByRole('heading', { name: '失敗した注文' })).toBeInTheDocument();
    });
  });

  test('DLQ セクションが表示される', async () => {
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText(/対応が必要な注文 \(DLQ\)/)).toBeInTheDocument();
    });
  });

  test('GraphQL 未接続時にエラーメッセージと、空の状態が表示される', async () => {
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText(/バックエンドに接続できません/)).toBeInTheDocument();
      expect(screen.getByText('失敗した注文はありません')).toBeInTheDocument();
    });
  });

  test('判定を表示し、選んだ注文の再投入を依頼する', async () => {
    (mockClient.query as jest.Mock).mockResolvedValue({
      data: {
        failedOrders: [{
          orderId: 'ORD-E01', name: 'taro', item: 'QDC_A101', failureReason: 'QUEUE_TIMEOUT',
          failedAt: '2026-12-19T00:00:00Z', retryCount: 0, verdict: 'INCOMPLETE', status: 'FAILED', note: null,
        }],
      },
    });
    (mockClient.mutate as jest.Mock).mockResolvedValue({
      data: { resubmitFailedOrders: { success: true, message: '1 件の再投入を依頼しました' } },
    });
    window.confirm = jest.fn(() => true);
    await act(async () => { renderSupport(); });
    expect(await screen.findByText('未完了')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '再投入' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: '注文 ORD-E01 を選ぶ' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '再投入' })); });
    expect((mockClient.mutate as jest.Mock).mock.calls[0][0].variables).toEqual({ orderIds: ['ORD-E01'] });
    expect(screen.getByText('1 件の再投入を依頼しました')).toBeInTheDocument();
  });

  test('Refresh ボタンが表示される', async () => {
    await act(async () => { renderSupport(); });
    await waitFor(() => {
      expect(screen.getByText('更新')).toBeInTheDocument();
    });
  });
});
