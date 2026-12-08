<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Support;

use Facebook\WebDriver\Remote\DesiredCapabilities;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use PHPUnit\Framework\TestCase;

abstract class BrowserTestCase extends TestCase
{
    protected RemoteWebDriver $driver;

    protected function setUp(): void
    {
        $this->driver = RemoteWebDriver::create(getenv('SELENIUM_URL') ?: 'http://localhost:4444/wd/hub', DesiredCapabilities::chrome());
        $this->driver->get('https://www.saucedemo.com');
    }

    protected function tearDown(): void
    {
        $this->driver->quit();
    }
}
