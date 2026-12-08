<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Receipts;
use Spatie\Snapshots\MatchesSnapshots;

final class JsonTest extends TestCase
{
    use MatchesSnapshots;

    public function testRendersJson(): void
    {
        $json = (new Receipts())->json('o-2');
        $this->assertMatchesJsonSnapshot($json); // expect: QCR-P001
    }
}
