<?php

namespace SauceDemo\Tests;

use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use PHPUnit\Framework\TestCase;

final class LoginTest extends TestCase
{
    private RemoteWebDriver $driver;

    protected function setUp(): void
    {
        $this->driver = RemoteWebDriver::create('http://localhost:4444/wd/hub');
        $this->driver->manage()->timeouts()->implicitlyWait(30); // expect: QCR-W001
    }

    protected function tearDown(): void
    {
        $this->driver->quit();
    }

    public function testLoginPageLoads(): void
    {
        $this->driver->get('https://www.saucedemo.com');
        $this->assertSame('Swag Labs', $this->driver->getTitle());
    }
}
