<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\SyncQueue;
use Shop\SendReceipt;

final class QueueTest extends TestCase
{
    public function testJobRuns(): void
    {
        $queue = new SyncQueue();
        $queue->push(new SendReceipt('o-1'));
        $queue->drain();
        $this->assertSame(1, $queue->processed());
    }
}
