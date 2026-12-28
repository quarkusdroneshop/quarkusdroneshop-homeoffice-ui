import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApolloProvider } from '@apollo/react-hooks';
import mockClient from 'src/__mocks__/apolloclient';

const renderApp = (initialPath = '/') => {
  const { AppLayout } = require('@app/AppLayout/AppLayout');
  const { AppRoutes } = require('@app/routes');
  return render(
    <ApolloProvider client={mockClient as any}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppLayout>
          <AppRoutes />
        </AppLayout>
      </MemoryRouter>
    </ApolloProvider>
  );
};

describe('App — レイアウトとナビゲーション', () => {
  test('ロゴとタイトルが表示される', () => {
    renderApp();
    expect(screen.getByAltText('Quarkus Droneshop Homeoffice')).toBeInTheDocument();
    expect(screen.getByText('Quarkus Droneshop Homeoffice')).toBeInTheDocument();
  });

  test('ナビゲーションリンクが全て表示される', () => {
    renderApp();
    ['ダッシュボード', '在庫管理', '注文ボード', 'システム', '設定'].forEach((name) =>
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    );
  });

  test('デフォルトで Dashboard ページが表示される', () => {
    renderApp('/');
    // ページ内の見出し（h1）が表示される
    expect(screen.getByRole('heading', { name: 'ダッシュボード' })).toBeInTheDocument();
  });

  // サブメニューは画面の見出しの下に出るので、画面の読み込みを待つ
  test('失敗した注文は注文ボードのページから開ける', async () => {
    renderApp('/orderboard');
    expect(await screen.findByRole('link', { name: '失敗した注文' })).toBeInTheDocument();
  });

  test('バージョン番号が表示される', () => {
    renderApp();
    const pkg = require('/package.json');
    expect(screen.getByText(`Release ${pkg.version}`)).toBeInTheDocument();
  });
});
