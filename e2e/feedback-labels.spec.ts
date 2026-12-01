import { expect, test } from '@playwright/test';

test('Ukrainian reason and feedback labels fit at mobile, tablet and desktop widths', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'UA' }).click();
  const reason = page.getByLabel('Причина прокрастинації');
  await reason.selectOption('not_knowing_where_to_start');
  await page.getByLabel('Опис справи').fill('Прочитати розділ');
  await page.getByRole('button', { name: 'Записати', exact: true }).click();
  await page.getByRole('button', { name: 'Отримати стратегію' }).click();
  await reason.selectOption('not_knowing_where_to_start');
  const feedback = page.getByRole('group', { name: 'Відгук про стратегію' });

  for (const width of [360, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const fits = await reason.evaluate((element: HTMLSelectElement) => {
      const style = getComputedStyle(element);
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      return context.measureText(element.selectedOptions[0].text).width
        <= element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    });
    expect(fits, `selected reason at ${width}px`).toBe(true);
    for (const name of ['Допомогло', 'Частково допомогло', 'Не допомогло']) {
      const label = feedback.getByText(name, { exact: true });
      await expect(label).toBeVisible();
      expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await feedback.getByRole('radio', { name: 'Частково допомогло' }).check();
  await expect(feedback.getByRole('radio', { name: 'Частково допомогло' })).toBeChecked();
});

test('the full self-reflection tagline is rendered in EN and UA', async ({ page }) => {
  await page.goto('/');
  const banner = page.getByRole('banner');
  for (const [locale, text] of [['UA', 'Інструмент саморефлексії'], ['EN', 'A self-reflection tool']]) {
    await banner.getByRole('button', { name: locale, exact: true }).click();
    const label = banner.getByText(text, { exact: true });
    for (const width of [768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const layout = await label.evaluate(el => {
        const inspect = (node: Element) => {
          const css = getComputedStyle(node);
          return {
            width: node.clientWidth, scrollWidth: node.scrollWidth,
            minWidth: css.minWidth, overflow: css.overflowX, textOverflow: css.textOverflow,
            whiteSpace: css.whiteSpace, display: css.display,
          };
        };
        return { text: el.textContent, label: inspect(el), parent: inspect(el.parentElement!), link: inspect(el.closest('a')!) };
      });
      expect(layout.label.scrollWidth, `${locale} at ${width}px: ${JSON.stringify(layout)}`).toBeLessThanOrEqual(layout.label.width);
      expect(layout.label.textOverflow).not.toBe('ellipsis');
    }
  }
});
