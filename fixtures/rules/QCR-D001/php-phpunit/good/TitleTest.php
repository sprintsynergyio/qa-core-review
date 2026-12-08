<?php

namespace Shop\Tests;

use PHPUnit\Framework\Attributes\TestDox;
use PHPUnit\Framework\TestCase;
use Shop\Prices;

final class TitleTest extends TestCase
{
    #[TestDox('formats dollars')]
    public function testFormatsDollars(): void
    {
        $this->assertSame('$29.99', (new Prices())->format(2999));
    }

    #[TestDox('formats cents')]
    public function testFormatsCents(): void
    {
        $this->assertSame('$0.99', (new Prices())->format(99));
    }
}
