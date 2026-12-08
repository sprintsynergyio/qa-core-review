<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Support\Pages;

use Facebook\WebDriver\Remote\RemoteWebDriver;
use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use PHPUnit\Framework\Assert;

final class InventoryPage
{
    public function __construct(private RemoteWebDriver $driver)
    {
    }

    public function assertLoaded(): self
    {
        $this->driver->wait(10)->until(WebDriverExpectedCondition::urlContains('inventory.html'));
        Assert::assertSame('Products', $this->driver->findElement(WebDriverBy::className('title'))->getText());

        return $this;
    }

    public function addToCart(string $slug): self
    {
        $this->driver->findElement(WebDriverBy::cssSelector("[data-test=\"add-to-cart-{$slug}\"]"))->click();

        return $this;
    }

    public function cartBadge(): string
    {
        return $this->driver->findElement(WebDriverBy::className('shopping_cart_badge'))->getText();
    }
}
