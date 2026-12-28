import { test, expect } from '@playwright/test';
import { dismissWebpackOverlay } from './helpers';

test.describe('ナビゲーション', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await dismissWebpackOverlay(page);
  });

  test('ページタイトルが正しく設定される', async ({ page }) => {
    await expect(page).toHaveTitle(/Quarkus Droneshop/);
  });

  test('ロゴと名前が表示される', async ({ page }) => {
    await expect(page.getByText('Quarkus Droneshop Homeoffice')).toBeVisible();
  });

  test('ナビゲーションメニューが全て表示される', async ({ page }) => {
    for (const name of ['ダッシュボード', '在庫管理', '納期遵守', 'システム', '設定']) {
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
    }
    // 注文ボードは、失敗した注文があると件数が付く
    await expect(page.getByRole('link', { name: /^注文ボード/ })).toBeVisible();
  });

  test('ダッシュボードのリンクで "/" に遷移する', async ({ page }) => {
    await page.getByRole('link', { name: 'ダッシュボード', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'ダッシュボード' })).toBeVisible();
  });

  test('システムのリンクで遷移する', async ({ page }) => {
    await page.getByRole('link', { name: 'システム', exact: true }).click();
    await expect(page).toHaveURL('/systemcomponents');
    await expect(page.getByRole('heading', { name: 'Homeoffice', exact: true })).toBeVisible();
  });

  test('失敗した注文は注文ボードから開く', async ({ page }) => {
    await page.getByRole('link', { name: '注文ボード' }).click();
    await page.getByRole('link', { name: '失敗した注文' }).click();
    await expect(page).toHaveURL('/support');
  });

  test('設定の一般とプロフィールに遷移する', async ({ page }) => {
    await page.getByRole('link', { name: '設定', exact: true }).click();
    await expect(page.getByRole('heading', { name: '一般の設定' })).toBeVisible();
    await page.getByRole('link', { name: 'プロフィール' }).click();
    await expect(page).toHaveURL('/settings/profile');
    await expect(page.getByRole('heading', { name: 'プロフィールの設定' })).toBeVisible();
  });

  test('存在しないURLにアクセスすると 404 ページが表示される', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await dismissWebpackOverlay(page);
    await expect(page.getByText('404 Page not found')).toBeVisible();
    await expect(page.getByRole('button', { name: /take me home/i })).toBeVisible();
  });

  test('バージョン番号がヘッダーに表示される', async ({ page }) => {
    const pkg = require('../package.json').version;
    await expect(page.getByText(`Release ${pkg}`)).toBeVisible();
  });
});
