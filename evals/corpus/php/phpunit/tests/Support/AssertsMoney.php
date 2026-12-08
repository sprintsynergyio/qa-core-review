<?php

declare(strict_types=1);

namespace Shop\Tests\Support;

use Shop\Money;

trait AssertsMoney
{
    protected function checkMoney(Money $actual, int $cents, string $currency = 'USD'): void
    {
        self::assertSame($cents, $actual->cents(), 'amount in cents');
        self::assertSame($currency, $actual->currency(), 'currency');
    }

    protected function money(int $cents): Money
    {
        return Money::ofCents($cents, 'USD');
    }
}
