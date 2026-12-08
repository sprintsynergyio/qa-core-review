<?php

namespace SauceDemo\Tests;

use Facebook\WebDriver\Remote\DesiredCapabilities;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use PHPUnit\Framework\TestCase;

final class DriverTest extends TestCase
{
    public function testFirefoxLoadsTheShop(): void
    {
        $driver = RemoteWebDriver::create('http://localhost:4444/wd/hub', DesiredCapabilities::firefox());
        try {
            $driver->get('https://www.saucedemo.com');
            $this->assertSame('Swag Labs', $driver->getTitle());
        } finally {
            $driver->quit();
        }
    }
}
