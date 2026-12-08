<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Ui;

use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use SauceDemo\Tests\Support\BrowserTestCase;
use SauceDemo\Tests\Support\Pages\LoginPage;

final class LoginTest extends BrowserTestCase
{
    public function testStandardUserReachesTheInventory(): void
    {
        (new LoginPage($this->driver))->logInAs('standard_user')->assertLoaded();
    }

    public function testLockedOutUserSeesAnError(): void
    {
        $login = new LoginPage($this->driver);
        $login->logInAs('locked_out_user');

        $this->assertStringContainsString('Sorry, this user has been locked out.', $login->errorText());
    }

    public function testEmptyPasswordIsRejected(): void
    {
        $login = new LoginPage($this->driver);
        $login->logInAs('standard_user', '');

        $this->assertSame('Epic sadface: Password is required', $login->errorText());
    }

    public function testLoginButtonIsShown(): void
    {
        $this->assertNotNull($this->driver->findElement(WebDriverBy::id('login-button')));
    }

    public function testLoginFormCanBeSubmittedWithEnter(): void
    {
        $this->driver->findElement(WebDriverBy::id('user-name'))->sendKeys('standard_user');
        $this->driver->findElement(WebDriverBy::id('password'))->sendKeys("secret_sauce\n");

        $this->driver->wait(10)->until(WebDriverExpectedCondition::urlContains('inventory.html'));
    }

    public function testErrorCanBeDismissed(): void
    {
        (new LoginPage($this->driver))->logInAs('locked_out_user');

        $this->driver->findElement(WebDriverBy::xpath('/html/body/div/div/div[2]/div[1]/div/div/form/div[3]/h3/button'))->click();

        $this->assertCount(0, $this->driver->findElements(WebDriverBy::cssSelector('[data-test="error"]')));
    }

    public function testPerformanceGlitchUserEventuallyLogsIn(): void
    {
        (new LoginPage($this->driver))->logInAs('performance_glitch_user');
        sleep(5);

        $this->assertStringContainsString('inventory.html', $this->driver->getCurrentURL());
    }
}
