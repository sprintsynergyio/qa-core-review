<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Receipts;
use Spatie\Snapshots\MatchesSnapshots;

final class ScreenTest extends TestCase
{
    use MatchesSnapshots;

    public function testReceiptLooksRight(): void
    {
        $png = (new Receipts())->png('o-3');
        $this->assertSame('image/png', (new \finfo(FILEINFO_MIME_TYPE))->buffer($png));
        $this->assertMatchesImageSnapshot($png);
    }
}
