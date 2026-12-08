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
        $this->driver->findElement(WebDriverBy::xpath('/html/body/div/div/div[2]/button[3]'))->click(); // expect: QCR-S001
        $this->driver->findElement(WebDriverBy::className('css-1q2w3e4'))->click(); // expect: QCR-S001
        $this->assertSame('1', $this->driver->findElement(WebDriverBy::className('shopping_cart_badge'))->getText());
    }
}
