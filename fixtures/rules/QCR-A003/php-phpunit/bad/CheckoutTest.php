<?php

namespace Shop\Tests;

use Facebook\WebDriver\WebDriverBy;
use PHPUnit\Framework\TestCase;

final class CheckoutTest extends TestCase
{
    public function testCheckoutButtonIsShown(): void
    {
        $this->driver->get('https://www.saucedemo.com/cart.html');
        $this->assertNotNull($this->driver->findElement(WebDriverBy::id('checkout'))); // expect: QCR-A003
    }
}
