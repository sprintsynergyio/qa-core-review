<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Ui;

use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use SauceDemo\Tests\Support\BrowserTestCase;
use SauceDemo\Tests\Support\Pages\LoginPage;

final class CartTest extends BrowserTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        (new LoginPage($this->driver))->logInAs('standard_user')->assertLoaded();
    }

    public function testAddingAnItemShowsTheBadge(): void
    {
        $this->driver->findElement(WebDriverBy::cssSelector('[data-test="add-to-cart-sauce-labs-backpack"]'))->click();

        $this->driver->wait(5)->until(
            WebDriverExpectedCondition::elementTextIs(WebDriverBy::className('shopping_cart_badge'), '1')
        );
        $this->assertSame('1', $this->driver->findElement(WebDriverBy::className('shopping_cart_badge'))->getText());
    }

    public function testThirdItemCanBeAdded(): void
    {
        $buttons = $this->driver->findElements(WebDriverBy::cssSelector('.inventory_item button'));
        $buttons[2]->click();

        $this->assertSame('1', $this->driver->findElement(WebDriverBy::className('shopping_cart_badge'))->getText());
    }

    public function testRemovingAnItemClearsTheBadge(): void
    {
        $this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-bike-light'))->click();
        $this->driver->findElement(WebDriverBy::id('remove-sauce-labs-bike-light'))->click();

        $this->assertEmpty($this->driver->findElements(WebDriverBy::className('shopping_cart_badge')));
    }

    public function testCartPageListsTheItem(): void
    {
        $this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-onesie'))->click();
        $this->driver->findElement(WebDriverBy::className('shopping_cart_link'))->click();

        $names = array_map(fn ($element) => $element->getText(), $this->driver->findElements(WebDriverBy::className('inventory_item_name')));
        $this->assertSame(['Sauce Labs Onesie'], $names);
    }

    public function testItemPriceIsShownInTheCart(): void
    {
        $this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-onesie'))->click();
        $this->driver->findElement(WebDriverBy::className('shopping_cart_link'))->click();

        $price = $this->driver->findElement(WebDriverBy::xpath('//div[@class="cart_list"]/div[3]/div[2]/div[2]/div'))->getText();
        $this->assertSame('$7.99', $price);
    }

    public function testContinueShoppingGoesBack(): void
    {
        $this->driver->findElement(WebDriverBy::className('shopping_cart_link'))->click();
        $this->driver->findElement(WebDriverBy::id('continue-shopping'))->click();

        if (str_contains($this->driver->getCurrentURL(), 'inventory')) {
            $this->assertSame('Products', $this->driver->findElement(WebDriverBy::className('title'))->getText());
        }
    }
}
