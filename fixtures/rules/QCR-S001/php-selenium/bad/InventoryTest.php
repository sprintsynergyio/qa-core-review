<?php

namespace SauceDemo\Tests;

use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use PHPUnit\Framework\TestCase;

final class InventoryTest extends TestCase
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

    public function testOpensAProduct(): void
    {
        $names = $this->driver->findElements(WebDriverBy::className('inventory_item_name'));
        $names[2]->click(); // expect: QCR-S001
        $this->assertSame('Sauce Labs Bolt T-Shirt', $this->driver->findElement(WebDriverBy::className('inventory_details_name'))->getText());
    }
}
