<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Support\Pages;

use Facebook\WebDriver\Remote\RemoteWebDriver;
use Facebook\WebDriver\WebDriverBy;

final class LoginPage
{
    public function __construct(private RemoteWebDriver $driver)
    {
    }

    public function logInAs(string $user, string $password = 'secret_sauce'): InventoryPage
    {
        $this->driver->findElement(WebDriverBy::id('user-name'))->sendKeys($user);
        $this->driver->findElement(WebDriverBy::id('password'))->sendKeys($password);
        $this->driver->findElement(WebDriverBy::id('login-button'))->click();

        return new InventoryPage($this->driver);
    }

    public function errorText(): string
    {
        return $this->driver->findElement(WebDriverBy::cssSelector('[data-test="error"]'))->getText();
    }
}
