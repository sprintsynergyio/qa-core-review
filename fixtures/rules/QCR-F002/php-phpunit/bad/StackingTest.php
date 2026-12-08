<?php

namespace Shop\Tests;

use PHPUnit\Framework\Attributes\RequiresPhpExtension;
use PHPUnit\Framework\TestCase;
use Shop\Coupons;

final class StackingTest extends TestCase
{
    public function testCodesStack(): void // expect: QCR-F002
    {
        $this->markTestIncomplete('Stacking is not designed yet.');
    }
}
