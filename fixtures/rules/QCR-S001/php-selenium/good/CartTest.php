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

    public function testAddsTheBackpack(): void
    {
        $this->driver->findElement(WebDriverBy::cssSelector('[data-test="add-to-cart-sauce-labs-backpack"]'))->click();
        $this->driver->findElement(WebDriverBy::id('shopping_cart_container'))->click();
        $this->assertSame('1', $this->driver->findElement(WebDriverBy::className('shopping_cart_badge'))->getText());
    }
}
