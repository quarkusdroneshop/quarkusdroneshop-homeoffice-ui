import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import client from 'src/apolloclient';
import { DataResetCard } from './DataResetCard';

jest.mock('src/apolloclient', () => ({ query: jest.fn(), mutate: jest.fn() }));

const mockClient = client as unknown as { query: jest.Mock; mutate: jest.Mock };
const status = (state: string, message: string) => ({ data: { resetStatus: { state, message } } });

describe('DataResetCard', () => {
  beforeEach(() => jest.clearAllMocks());

  test('合言葉を入れるまで実行できず、入れた値を送る', async () => {
    mockClient.query.mockResolvedValue(status('IDLE', 'まだ実行していません'));
    mockClient.mutate.mockResolvedValue({
      data: { resetAllData: { state: 'REJECTED', message: '合言葉が違います' } },
    });
    await act(async () => { render(<DataResetCard />); });
    fireEvent.click(screen.getByRole('button', { name: 'データを消す' }));
    expect(screen.getByRole('button', { name: '削除する' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('合言葉'), { target: { value: 'secret-words' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '削除する' })); });
    expect(mockClient.mutate.mock.calls[0][0].variables).toEqual({ passphrase: 'secret-words' });
    expect(screen.getByText('合言葉が違います')).toBeInTheDocument();
  });

  test('設定されていないときは、ボタンを押せない', async () => {
    mockClient.query.mockResolvedValue(status('UNAVAILABLE', '初期化は、まだ設定されていません'));
    await act(async () => { render(<DataResetCard />); });
    expect(screen.getByRole('button', { name: 'データを消す' })).toBeDisabled();
  });
});
