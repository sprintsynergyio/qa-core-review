<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Ui;

use Facebook\WebDriver\Exception\NoSuchElementException;
use Facebook\WebDriver\Remote\DesiredCapabilities;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use Facebook\WebDriver\WebDriverBy;
use PHPUnit\Framework\TestCase;
use SauceDemo\Tests\Support\Pages\LoginPage;

final class ProductDetailTest extends TestCase
{
    private static RemoteWebDriver $driver;

    public static function setUpBeforeClass(): void
    {
        self::$driver = RemoteWebDriver::create(getenv('SELENIUM_URL') ?: 'http://localhost:4444/wd/hub', DesiredCapabilities::chrome());
        self::$driver->get('https://www.saucedemo.com');
        (new LoginPage(self::$driver))->logInAs('standard_user');
    }

    public static function tearDownAfterClass(): void
    {
        self::$driver->quit();
    }

    private function openFirstProduct(): void
    {
        self::$driver->get('https://www.saucedemo.com/inventory.html');
        self::$driver->findElements(WebDriverBy::className('inventory_item_name'))[0]->click();
        sleep(1);
    }

    public function testDetailPageShowsTheName(): void
    {
        $this->openFirstProduct();

        $this->assertSame('Sauce Labs Backpack', self::$driver->findElement(WebDriverBy::cssSelector('[data-test="inventory-item-name"]'))->getText());
    }

    public function testDetailPageShowsThePrice(): void
    {
        $this->openFirstProduct();

        $price = self::$driver->findElement(WebDriverBy::className('css-1q2w3e4'))->getText();
        $this->assertSame('$29.99', $price);
    }

    public function testBackButtonIsThere(): void
    {
        $this->openFirstProduct();

        $this->assertNotNull(self::$driver->findElement(WebDriverBy::id('back-to-products')));
    }

    public function testImageHasAnAltText(): void
    {
        $this->openFirstProduct();

        try {
            $image = self::$driver->findElement(WebDriverBy::cssSelector('img.inventory_details_img'));
            $this->assertNotEmpty($image->getAttribute('alt'));
        } catch (NoSuchElementException $e) {
            $this->fail('No product image: ' . $e->getMessage());
        }
    }

    public function testAddToCartFromTheDetailPage(): void
    {
        $this->openFirstProduct();
        self::$driver->findElement(WebDriverBy::id('add-to-cart'))->click();

        $this->assertTrue(self::$driver->findElement(WebDriverBy::className('shopping_cart_badge'))->isDisplayed());
    }
}
