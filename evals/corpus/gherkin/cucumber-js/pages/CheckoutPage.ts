import { expect, type Locator, type Page } from '@playwright/test';

export class CheckoutPage {
  readonly error: Locator;
  readonly total: Locator;

  constructor(private readonly page: Page) {
    this.error = page.locator('[data-test="error"]');
    this.total = page.locator('.summary_total_label');
  }

  async fillInformation(first: string, last: string, postalCode: string): Promise<void> {
    await this.page.getByPlaceholder('First Name').fill(first);
    await this.page.getByPlaceholder('Last Name').fill(last);
    await this.page.getByPlaceholder('Zip/Postal Code').fill(postalCode);
    await this.page.getByRole('button', { name: 'Continue' }).click();
  }

  async finish(): Promise<void> {
    await this.page.getByRole('button', { name: 'Finish' }).click();
  }

  async cancel(): Promise<void> {
    await this.page.getByRole('button', { name: 'Cancel' }).click();
  }

  async expectComplete(): Promise<void> {
    await expect(this.page.locator('.complete-header')).toHaveText('Thank you for your order!');
  }
}
