import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockQuery = jest.fn();
const mockMutate = jest.fn();
jest.mock('src/apolloclient', () => ({ __esModule: true, default: { query: mockQuery, mutate: mockMutate } }));

import { InventoryManagement } from './InventoryManagement';
import { statusOf } from './stock';

const data = {
  warehousePartLevels: [
    { partId: 'MOTOR_STD', quantity: 999, restockSeconds: 120 },
    { partId: 'CAMERA_4K', quantity: 0, restockSeconds: 90 },
  ],
  warehouseInventoryLevels: [{ item: 'QDC_A101', inStockQuantity: 5 }],
};

beforeEach(() => {
  mockQuery.mockReset().mockResolvedValue({ data });
  mockMutate.mockReset().mockResolvedValue({ data: { requestRestock: { success: true, message: '依頼しました' } } });
});

describe('InventoryManagement', () => {
  // 最初は機材のタブなので、パーツのテストは切り替えてから確かめる
  const openParts = () => fireEvent.click(screen.getByRole('button', { name: 'パーツ' }));

  test('最初は機材を表示し、パーツに切り替えると残りの少ない順に並ぶ', async () => {
    render(<InventoryManagement />);
    expect((await screen.findAllByText('QDC_A101')).length).toBeGreaterThan(0);
    expect(screen.queryByText('MOTOR_STD')).not.toBeInTheDocument();
    openParts();
    const names = screen.getAllByRole('row').slice(1).map((r) => r.textContent);
    expect(names[0]).toContain('CAMERA_4K');
    expect(names[1]).toContain('MOTOR_STD');
  });

  test('選んだパーツの補充を生産管理に依頼する', async () => {
    render(<InventoryManagement />);
    await screen.findByLabelText('補充後の残数 (希望)');
    openParts();
    const input = screen.getByLabelText('補充後の残数 (希望)');
    fireEvent.change(input, { target: { value: '999' } });
    fireEvent.click(screen.getByRole('button', { name: '補充を依頼' }));
    await screen.findByText('依頼しました');
    expect(mockMutate.mock.calls[0][0].variables)
      .toEqual({ kind: 'PART', itemId: 'CAMERA_4K', quantity: 999, note: '' });
    expect(screen.queryByRole('button', { name: '在庫切れにする' })).not.toBeInTheDocument();
  });

  test('1 未満の数は依頼しない', async () => {
    render(<InventoryManagement />);
    await screen.findByLabelText('補充後の残数 (希望)');
    openParts();
    fireEvent.change(screen.getByLabelText('補充後の残数 (希望)'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: '補充を依頼' }));
    expect(screen.getByText('数量には1以上の整数を入力してください')).toBeInTheDocument();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  test('依頼の状況を表示する', async () => {
    mockQuery.mockResolvedValue({
      data: {
        ...data,
        restockOrders: [{ requestId: 'r1', itemId: 'CAMERA_4K', quantity: 50, state: 'PENDING',
          requestedAt: '2026-12-27T01:00:00Z' }],
      },
    });
    render(<InventoryManagement />);
    await screen.findByLabelText('補充後の残数 (希望)');
    openParts();
    expect(screen.getByText('承認待ち')).toBeInTheDocument();
    expect(screen.getByText('依頼中')).toBeInTheDocument();
  });

  test('取得に失敗したら理由を表示する', async () => {
    mockQuery.mockRejectedValue(new Error('down'));
    render(<InventoryManagement />);
    await waitFor(() => expect(screen.getByText(/在庫を取得できません/)).toBeInTheDocument());
  });

  test('専用の絵が無ければ分類の絵にし、それも無ければ出さない', async () => {
    const { container } = render(<InventoryManagement />);
    await screen.findByLabelText('補充後の残数 (希望)');
    openParts();
    const img = () => container.querySelector('aside img');
    expect(img()?.getAttribute('src')).toBe('/images/stock/part/CAMERA_4K.svg');
    fireEvent.error(img() as Element);
    expect(img()?.getAttribute('src')).toBe('/images/stock/part/CAMERA.svg');
    fireEvent.error(img() as Element);
    expect(img()).toBeNull();
  });

  test('状態の判定', () => {
    expect([statusOf(0, 20), statusOf(20, 20), statusOf(21, 20)]).toEqual(['out', 'low', 'ok']);
  });
});
