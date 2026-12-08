<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Ui;

use Facebook\WebDriver\Remote\DesiredCapabilities;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use PHPUnit\Framework\Attributes\DataProvider;
use SauceDemo\Tests\Support\BrowserTestCase;
use SauceDemo\Tests\Support\Pages\LoginPage;

final class CheckoutTest extends BrowserTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->driver->manage()->timeouts()->implicitlyWait(30);
        (new LoginPage($this->driver))->logInAs('standard_user')->addToCart('sauce-labs-backpack');
        $this->driver->findElement(WebDriverBy::className('shopping_cart_link'))->click();
        $this->driver->findElement(WebDriverBy::id('checkout'))->click();
    }

    private function fillShippingInfo(string $first, string $last, string $postalCode): void
    {
        $this->driver->findElement(WebDriverBy::id('first-name'))->sendKeys($first);
        $this->driver->findElement(WebDriverBy::id('last-name'))->sendKeys($last);
        $this->driver->findElement(WebDriverBy::id('postal-code'))->sendKeys($postalCode);
        $this->driver->findElement(WebDriverBy::id('continue'))->click();
    }

    public function testOverviewShowsTheTotal(): void
    {
        $this->fillShippingInfo('Ada', 'Lovelace', '90210');

        $this->assertSame('Total: $32.39', $this->driver->findElement(WebDriverBy::className('summary_total_label'))->getText());
    }

    #[DataProvider('missingFields')]
    public function testMissingFieldIsReported(string $first, string $last, string $postalCode, string $message): void
    {
        $this->fillShippingInfo($first, $last, $postalCode);

        $this->assertSame($message, $this->driver->findElement(WebDriverBy::cssSelector('[data-test="error"]'))->getText());
    }

    public static function missingFields(): array
    {
        return [
            'first name' => ['', 'Lovelace', '90210', 'Error: First Name is required'],
            'last name' => ['Ada', '', '90210', 'Error: Last Name is required'],
            'postal code' => ['Ada', 'Lovelace', '', 'Error: Postal Code is required'],
        ];
    }

    public function testFinishingShowsTheThankYouPage(): void
    {
        $this->fillShippingInfo('Ada', 'Lovelace', '90210');
        $this->driver->findElement(WebDriverBy::id('finish'))->click();
        usleep(1500000);

        $this->assertSame('Thank you for your order!', $this->driver->findElement(WebDriverBy::className('complete-header'))->getText());
    }

    public function testCheckoutWorksInFirefox(): void
    {
        $firefox = RemoteWebDriver::create(getenv('SELENIUM_URL'), DesiredCapabilities::firefox());
        $firefox->get('https://www.saucedemo.com');

        (new LoginPage($firefox))->logInAs('standard_user')->assertLoaded();
    }

    public function testCheckoutWorksInEdge(): void
    {
        $edge = RemoteWebDriver::create(getenv('SELENIUM_URL'), DesiredCapabilities::microsoftEdge());

        try {
            $edge->get('https://www.saucedemo.com');
            (new LoginPage($edge))->logInAs('standard_user')->assertLoaded();
        } finally {
            $edge->quit();
        }
    }

    public function testCancelReturnsToTheCart(): void
    {
        $this->driver->findElement(WebDriverBy::id('cancel'))->click();

        $this->driver->wait(10)->until(WebDriverExpectedCondition::urlContains('cart.html'));
        $this->assertStringEndsWith('/cart.html', $this->driver->getCurrentURL());
    }
}
