<?php

namespace Example\Money\Tests;

use Example\Money\Money;
use PHPUnit\Framework\TestCase;

final class MoneyTest extends TestCase
{
    public function testCanBeMade(): void
    {
        $this->assertInstanceOf(Money::class, new Money());
    }
}
