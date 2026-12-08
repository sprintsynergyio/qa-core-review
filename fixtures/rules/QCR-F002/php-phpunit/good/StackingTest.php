<?php

namespace Shop\Tests;

use PHPUnit\Framework\Attributes\RequiresPhpExtension;
use PHPUnit\Framework\TestCase;
use Shop\Coupons;

final class StackingTest extends TestCase
{
    #[RequiresPhpExtension('bcmath')]
    public function testCodesStack(): void
    {
        $this->assertSame(25, (new Coupons())->stack('SAVE10', 'SAVE15'));
    }
}
