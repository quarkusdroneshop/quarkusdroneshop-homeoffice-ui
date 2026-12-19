import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { SettingsProvider } from '../../utils/SettingsContext';
import { ProfileSettings } from './ProfileSettings';

const renderPage = () =>
  render(
    <SettingsProvider>
      <ProfileSettings />
    </SettingsProvider>
  );

beforeEach(() => localStorage.clear());

describe('ProfileSettings コンポーネント', () => {
  test('ページタイトルが表示される', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Profile Settings' })).toBeInTheDocument();
  });

  test('サイト選択フォームが表示される', () => {
    renderPage();
    expect(screen.getByText('Active Site')).toBeInTheDocument();
  });

  test('保存ボタンが表示される', () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  test('デフォルト選択が "All Sites" である', () => {
    renderPage();
    expect(screen.getAllByText('All Sites').length).toBeGreaterThan(0);
  });
});
