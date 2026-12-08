<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Warmup;

final class WarmupTest extends TestCase
{
    private Warmup $warmup;

    protected function setUp(): void
    {
        $this->warmup = new Warmup();
        $this->warmup->start();
        $this->warmup->waitUntilReady(timeoutSeconds: 5);
    }

    public function testIsReady(): void
    {
        $this->assertTrue($this->warmup->isReady());
    }
}
