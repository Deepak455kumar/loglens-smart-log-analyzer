import { expect, test } from '@playwright/test';

test.describe('LogLens v0.1.0 End-to-End Browser Verification', () => {
  test('1 & 2. loads application cleanly, displays empty state, and loads synthetic demo dataset', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/LogLens — Smart Log Analyzer/);
    await expect(page.getByText('LOCAL ANALYSIS • NO DATA UPLOADED')).toBeVisible();
    await expect(page.getByTestId('empty-dataset-state')).toBeVisible();
    await expect(page.getByTestId('metric-total-value')).toHaveText('0');

    // Click Load Demo Logs
    await page.getByTestId('load-demo-btn').click();

    await expect(page.getByTestId('demo-mode-banner')).toContainText('Demo Mode Active');
    await expect(page.getByTestId('metric-total-value')).toHaveText('2,360');
    await expect(page.getByTestId('footer-dataset-mode')).toContainText('Synthetic demo data');

    // Verify 10 rows per page default pagination
    const rows = page.locator('tbody tr.ll-log-row');
    await expect(rows).toHaveCount(10);
    await expect(page.getByTestId('pagination-summary')).toContainText('Showing 1 – 10 of 2,360');
  });

  test('3, 4, 5 & 6. uploads CSV, searches logs, filters by severity, and displays event details', async ({
    page,
  }) => {
    await page.goto('/');

    const syntheticCsv = [
      'timestamp,level,service,message',
      '2026-12-09T11:05:00Z,CRITICAL,db-cluster,"Primary shard failover initiated on synthetic node-02"',
      '2026-12-09T11:04:10Z,ERROR,auth-service,"Token signature mismatch for synthetic user demo@example.test"',
      '2026-12-09T11:03:00Z,WARN,api-gateway,"Elevated latency: 1,920 ms on /api/v1/orders"',
      '2026-12-09T11:02:00Z,INFO,payment-service,"Sandbox checkout settled: ref=chk_demo_101"',
      'bad-timestamp,ERROR,order-service,"Upstream timeout on synthetic order ord_syn_500"',
    ].join('\n');

    const fileInput = page.getByTestId('csv-file-input');
    await fileInput.setInputFiles({
      name: 'synthetic-test.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(syntheticCsv, 'utf-8'),
    });

    await expect(page.getByTestId('csv-mode-banner')).toContainText('synthetic-test.csv');
    await expect(page.getByTestId('metric-total-value')).toHaveText('5');
    await expect(page.getByTestId('metric-errors-value')).toHaveText('2');
    await expect(page.getByTestId('metric-warnings-value')).toHaveText('1');
    await expect(page.getByTestId('metric-info-value')).toHaveText('1');

    // Test severity filtering (ERROR)
    await page.getByTestId('filter-pill-error').click();
    await expect(page.getByTestId('filter-status-bar')).toContainText(
      '2 matching events out of 5 total dataset records'
    );
    await expect(page.locator('tbody tr.ll-log-row')).toHaveCount(2);

    // Test search filtering combined with reset
    await page.getByTestId('reset-filters-btn').click();
    await page.getByTestId('log-search-input').fill('Sandbox checkout');
    await expect(page.locator('tbody tr.ll-log-row')).toHaveCount(1);

    // Select the filtered event row and verify Event Details panel
    await page.locator('tbody tr.ll-log-row').first().click();
    await expect(page.getByTestId('detail-service')).toHaveText('payment-service');
    await expect(page.getByTestId('detail-level')).toHaveText('INFO');
    await expect(page.getByTestId('detail-message')).toContainText(
      'Sandbox checkout settled: ref=chk_demo_101'
    );
    await expect(page.getByTestId('detail-row-number')).toContainText('Row #4');

    // Verify invalid file format rejection
    await fileInput.setInputFiles({
      name: 'unsupported.jsonl',
      mimeType: 'application/json',
      buffer: Buffer.from('{"level":"INFO"}', 'utf-8'),
    });
    await expect(page.getByTestId('csv-upload-error')).toContainText('supports UTF-8 .csv files only');
  });

  test('7. supports all required desktop, tablet, and mobile viewports with zero horizontal overflow', async ({
    page,
  }) => {
    const viewports = [
      { width: 1920, height: 1080 },
      { width: 1600, height: 900 },
      { width: 1366, height: 768 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 320, height: 700 },
    ];

    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto('/');
    await page.getByTestId('load-demo-btn').click();

    if (process.env.LOGLENS_SCREENSHOT_DIR) {
      await page.screenshot({
        path: `${process.env.LOGLENS_SCREENSHOT_DIR}/desktop-1600x900.png`,
        fullPage: false,
      });
    }

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow, `Unexpected horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    // Test mobile drawer navigation at 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    if (process.env.LOGLENS_SCREENSHOT_DIR) {
      await page.screenshot({
        path: `${process.env.LOGLENS_SCREENSHOT_DIR}/mobile-390x844.png`,
        fullPage: false,
      });
    }

    await page.getByRole('button', { name: /Open navigation menu/i }).click();
    await page.getByTestId('nav-explorer').click();
    await expect(page.getByTestId('explorer-focused-header')).toBeVisible();

    // Verify narrowest required viewport 320x700
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(page.getByTestId('log-explorer')).toBeVisible();
    await expect(page.getByTestId('event-details')).toBeVisible();
  });
});
