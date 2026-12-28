import * as React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

// 重いチャートコンポーネントをモック化
jest.mock('@patternfly/react-charts', () => ({
  ChartDonutUtilization: ({ title }: any) => <div data-testid="donut-chart">{title}</div>,
  ChartGroup: ({ children }: any) => <div data-testid="chart-group">{children}</div>,
  ChartArea: () => <div data-testid="chart-area" />,
  ChartVoronoiContainer: () => <div />,
  ChartAxis: () => <div />,
}));

import { SystemComponents } from './SystemComponents';

// jsdom には fetch が無い。コンポーネントのヘルスチェック (fetch) は、失敗扱いにして、画面の表示だけを確かめる
beforeEach(() => {
  (global as any).fetch = jest.fn(() => Promise.reject(new Error('fetch is mocked')));
});

afterEach(() => {
  delete (global as any).fetch;
});

describe('SystemComponents コンポーネント', () => {
  test('ページタイトルが表示される', () => {
    render(<SystemComponents />);
    expect(screen.getByText('システム')).toBeInTheDocument();
  });

  test('説明文が表示される', () => {
    render(<SystemComponents />);
    expect(screen.getByText(/Pod の状態、再起動の回数/)).toBeInTheDocument();
  });

  test('Web / Counter / QDCA10 / QDCA10Pro / Inventory / Homeoffice の行が表示される', () => {
    render(<SystemComponents />);
    ['Web', 'Counter', 'QDCA10', 'QDCA10Pro', 'Inventory', 'Homeoffice', '生産管理', 'Customer UI'].forEach(name => {
      expect(screen.getByText(name)).toBeInTheDocument();
    });
    expect(screen.getByText('Homeoffice UI')).toBeInTheDocument();
  });

  test('各行の説明が表示される', () => {
    render(<SystemComponents />);
    expect(screen.getByText('イベントの調整と注文の振り分け')).toBeInTheDocument();
    expect(screen.getByText('ドローンの在庫管理と補充')).toBeInTheDocument();
    expect(screen.getByText('バックエンドの GraphQL API')).toBeInTheDocument();
  });

  test('Detail ボタンが、行の数だけ (10 個) 表示される', () => {
    render(<SystemComponents />);
    expect(screen.getAllByRole('button', { name: '詳細' })).toHaveLength(10);
  });

  test('ヘルスチェックに失敗しても、画面が表示される', () => {
    render(<SystemComponents />);
    expect(screen.getAllByText(/確認中/).length).toBeGreaterThan(0);
  });

  test('Detail ボタンをクリックするとドロワーが展開される', () => {
    render(<SystemComponents />);
    fireEvent.click(screen.getAllByRole('button', { name: '詳細' })[1]);
    expect(screen.getByText('Pod の状態')).toBeInTheDocument();
  });
});
