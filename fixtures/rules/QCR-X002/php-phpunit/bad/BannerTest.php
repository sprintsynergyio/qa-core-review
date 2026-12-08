<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Banner;

final class BannerTest extends TestCase
{
    public function testEndsTheAnimation(): void
    {
        $banner = new Banner();
        $banner->start();
        // qa-core-review-disable-next-line QCR-W001
        usleep(500000);
        $this->assertTrue($banner->isDone());
    }
}
