<?php

namespace Shop\Tests;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Shop\OrderBook;

final class OrderTest extends TestCase
{
    #[Test] // expect: QCR-A001
    public function placesAnOrder(): void
    {
        $orders = new OrderBook();
        $orders->place('o-1', 2999);
    }
}
