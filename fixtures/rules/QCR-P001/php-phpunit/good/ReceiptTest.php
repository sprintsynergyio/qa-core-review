<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Receipts;
use Spatie\Snapshots\MatchesSnapshots;

final class ReceiptTest extends TestCase
{
    use MatchesSnapshots;

    public function testRendersTheReceipt(): void
    {
        $text = (new Receipts())->text('o-1');
        $this->assertStringContainsString('Total: $32.39', $text);
        $this->assertMatchesSnapshot($text);
    }
}
