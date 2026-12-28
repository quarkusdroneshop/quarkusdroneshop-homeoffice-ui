import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { SettingsProvider } from '../../utils/SettingsContext';
import { GeneralSettings } from './GeneralSettings';

const renderPage = () =>
  render(
    <SettingsProvider>
      <GeneralSettings />
    </SettingsProvider>
  );

beforeEach(() => localStorage.clear());

describe('GeneralSettings コンポーネント', () => {
  test('ページタイトルが表示される', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: '一般の設定' })).toBeInTheDocument();
  });

  test('ポーリング間隔スライダーが表示される', () => {
    renderPage();
    expect(screen.getAllByText(/更新間隔:/).length).toBeGreaterThan(0);
  });

  test('在庫アラート閾値スライダーが表示される', () => {
    renderPage();
    expect(screen.getByText(/残りわずかと表示する残数/)).toBeInTheDocument();
  });

  test('ドメインが無いときは、関連する画面のリンクの代わりに案内を出す', () => {
    renderPage();
    expect(screen.getByText(/生産管理の画面 — クラスタの設定/)).toBeInTheDocument();
  });

  test('保存ボタンが表示される', () => {
    renderPage();
    expect(screen.getByRole('button', { name: '保存' })).toBeInTheDocument();
  });

  test('デフォルトに戻すボタンが表示される', () => {
    renderPage();
    expect(screen.getByRole('button', { name: '初期値に戻す' })).toBeInTheDocument();
  });
});
