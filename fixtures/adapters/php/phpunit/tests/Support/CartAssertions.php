<?php

namespace Shop\Tests\Support;

use PHPUnit\Framework\Assert;

trait CartAssertions
{
    protected function checkTotal($cart, int $cents): void
    {
        Assert::assertSame($cents, $cart->total());
    }
}
