import { expect, test } from '@playwright/test';

test('the Promise Keeper action fixture changes its output with caller access', async ({ page }, info) => {
  await page.goto('/');
  const replay = page.getByRole('region', { name: 'Try a Promise Keeper action' });
  const result = replay.getByRole('region', { name: 'Action response' });
  const run = replay.getByRole('button', { name: 'Run action replay' });
  await expect(replay).toContainText('No native Rovo invocation or live permission check');
  await expect(result).toBeEmpty();
  await run.click();
  await expect(result).toContainText('{"accountId":"a-design"}');
  await expect(result).toContainText('1 visible open or slipping promise');
  await expect(result).toContainText('Confluence · DESIGN-42');
  await expect(result).not.toContainText('LEO-4');
  const screenshot = (name: string) => process.env.FEATURE_SCREENSHOTS
    ? `${process.env.FEATURE_SCREENSHOTS}/said-and-done-${name}.png` : info.outputPath(`${name}.png`);
  await replay.screenshot({ path: screenshot('promise-keeper-visible') });
  await replay.getByLabel('Fixture caller access').selectOption('jira');
  await run.click();
  await expect(result).toContainText('Jira-only fixture access');
  await expect(result).toContainText('No visible promises for this owner.');
  await expect(result).not.toContainText('DESIGN-42');
  await expect(result).not.toContainText('upload the launch artwork');
  await replay.screenshot({ path: screenshot('promise-keeper-restricted') });
  await replay.getByLabel('Fixture account ID').selectOption('a-legal');
  await run.click();
  await expect(result).toContainText('Jira · LEO-4');
});

test('same-name owners get only the promises for their exact account ID', async ({ page }, info) => {
  await page.goto('/');
  const demo = page.getByRole('region', { name: 'Same name, separate owner queues' });
  const legal = demo.getByRole('region', { name: 'a-legal' });
  const design = demo.getByRole('region', { name: 'a-design' });
  await expect(legal).toContainText('Alex Chen · a-legal');
  await expect(legal).toContainText('Jira · LEO-4');
  await expect(legal).toContainText('review the renewal clause');
  await expect(legal).not.toContainText('upload the launch artwork');
  await expect(design).toContainText('Alex Chen · a-design');
  await expect(design).toContainText('Confluence · DESIGN-42');
  await expect(design).toContainText('upload the launch artwork');
  await expect(design).not.toContainText('review the renewal clause');
  await expect(legal.getByRole('article')).toHaveCount(1);
  await expect(design.getByRole('article')).toHaveCount(1);
  await demo.screenshot({ path: process.env.FEATURE_SCREENSHOTS
    ? `${process.env.FEATURE_SCREENSHOTS}/said-and-done-owner-disambiguation.png`
    : info.outputPath('owner-queues.png') });
});

test('recorded reply receipts distinguish slipping from done using classifier evidence', async ({ page }, info) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const receipts = page.getByRole('region', {name:'Check why a promise changed state'});
  await expect(receipts).toContainText('this browser replay does not call Forge or Rovo');
  await expect(receipts).toContainText('Classifier: Slipping · Evidence: I need more time to publish the release notes.');
  await expect(receipts).toContainText('Recorded ledger: Slipping · original due date Dec 4.');
  await receipts.getByText('Show the recorded Forge capture', {exact:true}).click();
  const capture = receipts.getByRole('img', {name:'Recorded ledger state for Jira · release notes'});
  await expect(capture).toBeVisible();
  await capture.evaluate((image:HTMLImageElement) => image.decode());
  await receipts.screenshot({path:process.env.FEATURE_SCREENSHOTS
    ? `${process.env.FEATURE_SCREENSHOTS}/said-and-done-reply-receipt.png` : info.outputPath('reply-receipt.png')});
  await receipts.getByLabel('Recorded reply').selectOption('confluence-kept');
  await expect(receipts).toContainText('Classifier: Done · Evidence: Sent the handover checklist.');
  await expect(receipts).toContainText('Recorded ledger: Kept.');
});

for (const [stage, message] of [['context', 'Could not load the Atlassian context'], ['list', 'Could not load promises']] as const) {
  test(`recovers when ${stage} fails on startup`, async ({ page }) => {
    await page.goto(`/?startupError=${stage}`);
    await expect(page.getByRole('alert')).toContainText(message);
    await page.evaluate(() => { window.__sdAllowStartup = true; });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('kept track of');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('ledger groups open promises by deadline and settles one', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Local demo with sample data. Reload to reset your changes.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('kept track of');
  const ledger = await page.getByRole('heading', { level: 1 }).boundingBox();
  const replay = await page.getByRole('heading', { name: 'Try a Promise Keeper action' }).boundingBox();
  expect(ledger && replay && ledger.y < replay.y).toBe(true);
  const overdue = page.getByRole('region', { name: 'Overdue' });
  await expect(overdue.getByRole('heading', { name: 'send the redlined MSA' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'No date given' })).toContainText('update the checklist');
  await expect(page.getByText('soft promise')).toBeVisible();
  const banner = page.getByRole('listitem').filter({ hasText: 'share the final banner set' });
  await expect(banner).toContainText('due in 14h · “tomorrow”');
  const review = page.getByRole('listitem').filter({ hasText: 'book the review session' });
  await expect(review).toContainText('due in 6d 14h · “next Tuesday”');

  const card = page.getByRole('listitem').filter({ hasText: 'send the redlined MSA' });
  await card.getByRole('button', { name: 'Mark kept' }).click();
  await expect(overdue).toHaveCount(0);
  await page.getByRole('tab', { name: /Kept/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'send the redlined MSA' })).toContainText('Kept');
  await page.reload();
  await expect(overdue.getByRole('heading', { name: 'send the redlined MSA' })).toBeVisible();
});

test('opens the source, edits a date and searches', async ({ page }) => {
  await page.goto('/');
  const card = page.getByRole('listitem').filter({ hasText: 'book the review session' });
  await card.getByRole('button', { name: /LEO-4/ }).click();
  expect(await page.evaluate(() => window.__sdNav)).toEqual(['/browse/LEO-4']);
  await card.getByRole('button', { name: 'Details' }).click();
  await card.getByLabel('Due date').fill('2026-12-09');
  await card.getByRole('button', { name: 'Save date' }).click();
  await expect(card).toContainText('Wed');
  await page.getByPlaceholder('Search people, issues, words').fill('banner');
  await expect(page.getByRole('listitem')).toHaveCount(1);
});

test('empty ledger scans the last 30 days', async ({ page }) => {
  await page.goto('/?empty=1');
  await expect(page.getByRole('heading', { name: 'No promises yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Scan last 30 days' }).first().click();
  await expect(page.getByRole('status')).toContainText('found 1 new promise');
  await expect(page.getByRole('heading', { name: 'send the onboarding pack' })).toBeVisible();
});

test('labels an incomplete scan and still shows its results', async ({ page }) => {
  await page.goto('/?module=confluence-ledger&empty=1&partialScan=1');
  await page.getByRole('button', { name: 'Scan last 30 days' }).first().click();
  await expect(page.getByRole('status')).toContainText('Scan incomplete');
  await expect(page.getByRole('status')).toContainText('found 1 new promise');
  await expect(page.getByRole('heading', { name: 'send the onboarding pack' })).toBeVisible();
});

test('both scan buttons stay disabled until the refreshed ledger arrives', async ({ page }) => {
  await page.goto('/?empty=1&holdScanRefresh=1');
  const scanButtons = page.getByRole('button', { name: 'Scan last 30 days' });
  await expect(scanButtons).toHaveCount(2);
  await scanButtons.first().click();
  await page.waitForFunction(() => {
    const calls = window.__sdCalls ?? [];
    const scanIndex = calls.findIndex(({ name }) => name === 'scan');
    return scanIndex >= 0 && calls.slice(scanIndex + 1).some(({ name }) => name === 'list');
  });
  await expect(scanButtons.first()).toBeDisabled({ timeout: 1500 });
  await expect(scanButtons.last()).toBeDisabled({ timeout: 1500 });
  await page.evaluate(() => { window.__sdAllowScanRefresh = true; });
  await expect(page.getByRole('heading', { name: 'send the onboarding pack' })).toBeVisible();
  await expect(scanButtons).toBeEnabled();
});

test('a failed ledger refresh after scanning can recover without scanning again', async ({ page }) => {
  await page.goto('/?empty=1&failScanRefresh=1');
  const scan = page.getByRole('button', { name: 'Scan last 30 days' }).first();
  await scan.click();
  await expect(page.getByRole('alert')).toContainText('The list still shows the previous results');
  await expect(page.getByRole('status')).not.toContainText('found 1 new promise');
  await expect(scan).toBeDisabled();
  await page.evaluate(() => { window.__sdAllowScanRefresh = true; });
  await page.getByRole('button', { name: 'Refresh ledger' }).click();
  await expect(page.getByRole('heading', { name: 'send the onboarding pack' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('found 1 new promise');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await page.evaluate(() => window.__sdCalls?.filter(({ name }) => name === 'scan').length)).toBe(1);
});

test('mine shows only the viewer\'s promises', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: /Mine/ }).click();
  await expect(page.getByRole('heading', { name: 'send the redlined MSA' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'share the final banner set' })).toHaveCount(0);
});

for (const width of [1280, 390]) {
  test(`shows source-linked changes after an exact owner's handoff at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto('/?duplicateOwner=1');
    const select = page.getByRole('combobox', { name: 'Owner' });
    await select.selectOption('a-legal');
    const delta = page.getByRole('region', { name: 'Changes since last owner handoff' });
    await delta.getByRole('button', { name: 'Record owner handoff' }).click();
    await expect(delta.getByText('No visible promise changes.')).toBeVisible();
    await select.selectOption('a-design');
    await expect(delta.getByText('No handoff recorded for this owner yet.')).toBeVisible();
    await select.selectOption('a-legal');
    await page.getByRole('listitem').filter({ hasText: 'send the redlined MSA' }).getByRole('button', { name: 'Mark kept' }).click();
    await expect(delta.getByRole('listitem')).toContainText('send the redlined MSA · kept');
    await expect(delta).not.toContainText('share the final banner set');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await delta.screenshot({ path: process.env.FEATURE_SCREENSHOTS
      ? `${process.env.FEATURE_SCREENSHOTS}/said-done-handoff-${width}.png`
      : info.outputPath('handoff.png') });
    await delta.getByRole('button', { name: /LEO-4/ }).click();
    expect(await page.evaluate(() => window.__sdNav)).toEqual(['/browse/LEO-4']);
  });
}

test('records the handoff against a fresh server cutoff rather than the initial load', async ({ page }) => {
  await page.goto('/?advanceLedgerClock=1');
  await page.getByRole('combobox', { name: 'Owner' }).selectOption('a-legal');
  const delta = page.getByRole('region', { name: 'Changes since last owner handoff' });
  await delta.getByRole('button', { name: 'Record owner handoff' }).click();
  await expect(delta.locator('time')).toHaveAttribute('datetime', '2026-11-25T10:00:02.000Z');
});

test('creates a shareable handoff from the open promises matching the current filters', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('tab', { name: /Overdue/ }).click();
  const initialCalls = await page.evaluate(() => window.__sdCalls?.map(({ name }) => name));
  await page.getByRole('button', { name: 'Prepare handoff' }).click();
  const draft = page.getByRole('textbox', { name: 'Handoff draft' });
  const text = await draft.inputValue();
  expect(text).toContain('Legal lead: send the redlined MSA (overdue 2026-11-24)');
  expect(text).toContain('https://example.atlassian.net/browse/LEO-4');
  expect(text).not.toContain('share the final banner set');
  expect(text).not.toContain('file the signed NDA');
  await page.getByRole('button', { name: 'Copy draft' }).click();
  await expect(page.getByText('Copied to clipboard.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
  expect(await page.evaluate(() => window.__sdCalls?.map(({ name }) => name))).toEqual(initialCalls);

  await page.getByRole('tab', { name: /^Kept/ }).click();
  await expect(page.getByRole('button', { name: 'Refresh handoff draft' })).toBeDisabled();
  await page.getByRole('button', { name: 'Close draft' }).click();
  await expect(draft).toHaveCount(0);
});

test('owner queues apply an exact paper trail to both the ledger and handoff', async ({ page }) => {
  await page.goto('/');
  const owner = page.getByRole('combobox', { name: 'Owner' });
  await owner.selectOption({ label: 'Legal lead' });
  await expect(page.getByRole('heading', { name: 'send the redlined MSA' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'share the final banner set' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Prepare handoff' }).click();
  await expect(page.getByRole('textbox', { name: 'Handoff draft' })).toHaveValue(/Legal lead: send the redlined MSA/);
  await expect(page.getByRole('textbox', { name: 'Handoff draft' })).not.toHaveValue(/share the final banner set/);
  await owner.selectOption('');
  await expect(page.getByRole('heading', { name: 'share the final banner set' })).toBeVisible();
});

test('keeps an empty owner queue after its last promise is dismissed', async ({ page }) => {
  await page.goto('/');
  const owner = page.getByRole('combobox', { name: 'Owner' });
  await owner.selectOption({ label: 'Design lead' });
  const card = page.getByRole('listitem').filter({ hasText: 'share the final banner set' });
  await card.getByRole('button', { name: 'Not a promise' }).click();
  await expect(card).toContainText('Hidden as not a promise');
  await expect(owner).toHaveValue('a-design');
  await expect(page.getByText('No promises match these filters for Design lead.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'send the redlined MSA' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Prepare handoff' })).toBeDisabled();
  await card.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Prepare handoff' })).toBeEnabled();
  await expect(owner).toHaveValue('a-design');
});

test('disambiguates separate accounts with the same owner name', async ({ page }) => {
  await page.goto('/?duplicateOwner=1');
  const owner = page.getByRole('combobox', { name: 'Owner' });
  const options = owner.getByRole('option');
  await expect(options).toHaveText(['All owners', 'Legal lead (a-design)', 'Legal lead (a-legal)']);
  await owner.selectOption({ label: 'Legal lead (a-design)' });
  await expect(page.getByRole('heading', { name: 'share the final banner set' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'send the redlined MSA' })).toHaveCount(0);
});

test('selects the handoff text if the clipboard is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('Clipboard blocked')) } });
  });
  await page.goto('/?module=confluence-ledger');
  await page.getByRole('button', { name: 'Prepare handoff' }).click();
  await page.getByRole('button', { name: 'Copy draft' }).click();
  await expect(page.getByText('Text selected. Use your device’s copy command.')).toBeVisible();
  const draft = page.getByRole('textbox', { name: 'Handoff draft' });
  await expect(draft).toBeFocused();
  expect(await draft.evaluate((el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart)).toBe((await draft.inputValue()).length);
});

test('requires a fresh handoff after the matching open promises change', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('tab', { name: /Mine/ }).click();
  await page.getByRole('button', { name: 'Prepare handoff' }).click();

  const draft = page.getByRole('textbox', { name: 'Handoff draft' });
  const copy = page.getByRole('button', { name: 'Copy draft' });
  const refresh = page.getByRole('button', { name: 'Refresh handoff draft' });
  const search = page.getByRole('searchbox', { name: 'Search promises' });
  await expect(draft).toHaveValue(/send the redlined MSA/);
  await expect(draft).not.toHaveValue(/share the final banner set/);

  await search.fill('checklist');
  await expect(copy).toBeDisabled();
  await expect(page.getByText('Refresh the draft to copy the current handoff.')).toBeVisible();
  await expect(draft).toHaveValue(/send the redlined MSA/);
  await refresh.click();
  await expect(draft).toHaveValue(/update the checklist/);
  await expect(draft).not.toHaveValue(/send the redlined MSA/);
  await page.getByRole('tab', { name: /^All/ }).click();
  await copy.click();
  await expect(page.getByText('Copied to clipboard.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await draft.inputValue());

  const checklist = page.getByRole('listitem').filter({ hasText: 'update the checklist' });
  await checklist.getByRole('button', { name: 'Mark kept' }).click();
  await expect(checklist).toContainText('Kept');
  await expect(page.getByText('No open promises match your filters.')).toBeVisible();
  await expect(copy).toBeDisabled();
  await expect(refresh).toBeDisabled();
  await expect(page.getByText('Copied to clipboard.')).toHaveCount(0);
});

test('not a promise hides a card with undo', async ({ page }) => {
  await page.goto('/');
  const open = page.getByRole('tab', { name: /^Open/ });
  await expect(open).toContainText('4');
  const card = page.getByRole('listitem').filter({ hasText: 'update the checklist' });
  await card.getByRole('button', { name: 'Not a promise' }).click();
  await expect(card).toContainText('Hidden as not a promise');
  await expect(open).toContainText('3');
  await page.getByRole('button', { name: 'Scan last 30 days' }).click();
  await expect(page.getByRole('status')).toContainText('found 1 new promise');
  await card.getByRole('button', { name: 'Undo' }).click();
  await expect(card.getByRole('heading', { name: 'update the checklist' })).toBeVisible();
  await expect(open).toContainText('5');
});

test('hiding a promise due this week updates the count', async ({ page }) => {
  await page.goto('/');
  const week = page.locator('.stat').filter({ hasText: 'Due this week' });
  await expect(week).toContainText('2');
  await page.getByRole('listitem').filter({ hasText: 'book the review session' }).getByRole('button', { name: 'Not a promise' }).click();
  await expect(week).toContainText('1');
});

test('issue panel is compact and scoped', async ({ page }) => {
  await page.goto('/?module=jira-issue-promises');
  await expect(page.getByText(/open promises on this issue/)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
});

test('small screens and dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/?theme=dark');
  await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
  const filters = page.getByRole('tablist', { name: 'Filter promises' });
  await filters.scrollIntoViewIfNeeded();
  await expect(filters.getByRole('tab', { name: /^Dropped/ })).toBeInViewport({ ratio: 1 });
  await expect(filters.getByRole('tab', { name: /^All/ })).toBeInViewport({ ratio: 1 });
  expect(await filters.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  if (process.env.FEATURE_SCREENSHOTS)
    await filters.screenshot({ path: `${process.env.FEATURE_SCREENSHOTS}/said-and-done-mobile-filters-390.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
