<?php

namespace Shop\Tests;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Shop\OrderBook;

final class OrderTest extends TestCase
{
    #[Test]
    public function rejectsANegativeTotal(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        (new OrderBook())->place('o-2', -1);
    }
}
