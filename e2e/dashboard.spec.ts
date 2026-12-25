import { test, expect } from '@playwright/test';
import { dismissWebpackOverlay } from './helpers';

test.describe('Dashboard ページ', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await dismissWebpackOverlay(page);
  });

  test('Dashboard 見出しが表示される', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'ダッシュボード', exact: true })).toBeVisible();
  });

  test('Key Metrics ラベルが表示される', async ({ page }) => {
    await expect(page.getByText('OrderUp', { exact: true })).toBeVisible();
    await expect(page.getByText('Sales', { exact: true })).toBeVisible();
    await expect(page.getByText('在庫切れのパーツ')).toBeVisible();
  });

  test('平均の製造完了時間 のカードが表示される', async ({ page }) => {
    await expect(page.getByText(/平均の製造完了時間:/)).toBeVisible();
  });

  test('ページタイトルが正しい', async ({ page }) => {
    await expect(page).toHaveTitle('Quarkus Droneshop | Main Dashboard');
  });
});
