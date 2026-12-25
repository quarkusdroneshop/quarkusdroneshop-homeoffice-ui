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
  mockMutate.mockReset().mockResolvedValue({ data: { restockPart: { success: true, message: '更新しました' } } });
});

describe('InventoryManagement', () => {
  test('残りの少ない順にパーツを並べ、機材に切り替えられる', async () => {
    render(<InventoryManagement />);
    await screen.findAllByText('在庫切れ');
    const names = screen.getAllByRole('row').slice(1).map((r) => r.textContent);
    expect(names[0]).toContain('CAMERA_4K');
    expect(names[1]).toContain('MOTOR_STD');
    fireEvent.click(screen.getByRole('button', { name: '機材' }));
    expect(screen.getAllByText('QDC_A101').length).toBeGreaterThan(0);
    expect(screen.queryByText('MOTOR_STD')).not.toBeInTheDocument();
  });

  test('選んだパーツを補充する', async () => {
    render(<InventoryManagement />);
    const input = await screen.findByLabelText('補充後の残数');
    fireEvent.change(input, { target: { value: '999' } });
    fireEvent.click(screen.getByRole('button', { name: '補充する' }));
    await screen.findByText('更新しました');
    expect(mockMutate.mock.calls[0][0].variables).toEqual({ partId: 'CAMERA_4K', quantity: 999 });
  });

  test('負の数は送らない', async () => {
    render(<InventoryManagement />);
    fireEvent.change(await screen.findByLabelText('補充後の残数'), { target: { value: '-1' } });
    fireEvent.click(screen.getByRole('button', { name: '補充する' }));
    expect(screen.getByText('数量と秒数には0以上の整数を入力してください')).toBeInTheDocument();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  test('取得に失敗したら理由を表示する', async () => {
    mockQuery.mockRejectedValue(new Error('down'));
    render(<InventoryManagement />);
    await waitFor(() => expect(screen.getByText(/在庫を取得できません/)).toBeInTheDocument());
  });

  test('専用の絵が無ければ分類の絵にし、それも無ければ出さない', async () => {
    const { container } = render(<InventoryManagement />);
    await screen.findAllByText('在庫切れ');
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
