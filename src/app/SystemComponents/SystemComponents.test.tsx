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
    expect(screen.getByText('System Components')).toBeInTheDocument();
  });

  test('説明文が表示される', () => {
    render(<SystemComponents />);
    expect(screen.getByText(/Status, inventory levels, and 6-month commit activity/i)).toBeInTheDocument();
  });

  test('Web / Counter / QDCA10 / QDCA10Pro / Inventory / Homeoffice の行が表示される', () => {
    render(<SystemComponents />);
    ['Web', 'Counter', 'QDCA10', 'QDCA10Pro', 'Inventory', 'Homeoffice', 'Production Control', 'Customer UI'].forEach(name => {
      expect(screen.getByText(name)).toBeInTheDocument();
    });
    expect(screen.getByText('Homeoffice UI')).toBeInTheDocument();
  });

  test('各行の説明が表示される', () => {
    render(<SystemComponents />);
    expect(screen.getByText('Event coordination and order routing')).toBeInTheDocument();
    expect(screen.getByText('Drone inventory management and replenishment')).toBeInTheDocument();
    expect(screen.getByText('Backend GraphQL API service')).toBeInTheDocument();
  });

  test('Detail ボタンが、行の数だけ (9 つ) 表示される', () => {
    render(<SystemComponents />);
    expect(screen.getAllByRole('button', { name: /detail/i })).toHaveLength(9);
  });

  test('ヘルスチェックに失敗しても、画面が表示される', () => {
    render(<SystemComponents />);
    expect(screen.getAllByText(/Checking/).length).toBeGreaterThan(0);
  });

  test('Detail ボタンをクリックするとドロワーが展開される', () => {
    render(<SystemComponents />);
    fireEvent.click(screen.getAllByRole('button', { name: /detail/i })[1]);
    expect(screen.getByText('Repository Info')).toBeInTheDocument();
  });
});
