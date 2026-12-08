<?php

namespace SauceDemo\Tests;

use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use PHPUnit\Framework\TestCase;

final class CartTest extends TestCase
{
    private RemoteWebDriver $driver;

    protected function setUp(): void
    {
        $this->driver = RemoteWebDriver::create('http://localhost:4444/wd/hub');
    }

    protected function tearDown(): void
    {
        $this->driver->quit();
    }

    public function testBadgeShowsOne(): void
    {
        $this->driver->findElement(WebDriverBy::id('add-to-cart-sauce-labs-backpack'))->click();
        $this->driver->wait(10)->until(WebDriverExpectedCondition::elementTextIs(WebDriverBy::className('shopping_cart_badge'), '1'));
        $this->assertSame('1', $this->driver->findElement(WebDriverBy::className('shopping_cart_badge'))->getText());
    }
}
