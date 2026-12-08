import { When } from '@cucumber/cucumber';
import type { ShopWorld } from '../support/world';

// Kept from the first version of the menu steps. It is defined in menu.steps.ts too.
When('I open the menu', async function (this: ShopWorld) {
  await this.page.locator('#react-burger-menu-btn').click();
});

When('I wait for the page', async function (this: ShopWorld) {
  await this.page.waitForLoadState('networkidle');
});
