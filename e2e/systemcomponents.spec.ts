import { test, expect } from '@playwright/test';
import { dismissWebpackOverlay } from './helpers';

test.describe('System Components ページ', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/systemcomponents');
    await dismissWebpackOverlay(page);
  });

  test('ページタイトルが正しい', async ({ page }) => {
    await expect(page).toHaveTitle('Quarkus Droneshop | システム');
  });

  test('ページ見出しが表示される', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'システム', level: 1 })).toBeVisible();
  });

  test('説明文が表示される', async ({ page }) => {
    await expect(page.getByText(/サービスごとの Pod の状態/)).toBeVisible();
  });

  for (const name of ['Web', 'Counter', 'QDCA10', 'QDCA10Pro', 'Inventory', 'Homeoffice', 'Homeoffice UI']) {
    test(`${name} コンポーネントが表示される`, async ({ page }) => {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    });
  }

  // 行の 詳細ボタンを押すと、ドロワーが展開される
  const openCounterDetail = async (page: any) => {
    await page.getByRole('button', { name: '詳細' }).nth(1).click();
  };

  test('Counter の 詳細ボタンでドロワーが展開される', async ({ page }) => {
    await openCounterDetail(page);
    await expect(page.getByRole('heading', { name: 'Counter の詳細' })).toBeVisible();
  });

  test('ドロワーの閉じるボタンでドロワーが閉じる', async ({ page }) => {
    await openCounterDetail(page);
    await expect(page.getByRole('heading', { name: 'Counter の詳細' })).toBeVisible();
    await page.getByLabel(/close drawer/i).click();
    await expect(page.getByRole('heading', { name: 'Counter の詳細' })).not.toBeVisible();
  });

  test('詳細ボタンが複数ある', async ({ page }) => {
    const detailButtons = page.getByRole('button', { name: '詳細' });
    await expect(detailButtons).toHaveCount(await detailButtons.count());
    expect(await detailButtons.count()).toBeGreaterThanOrEqual(3);
  });
});
