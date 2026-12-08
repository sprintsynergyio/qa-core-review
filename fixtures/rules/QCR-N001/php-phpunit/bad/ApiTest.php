<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;

final class ApiTest extends TestCase // expect: QCR-N001
{
    public function test_lists_products(): void
    {
        $this->getJson('/api/products')->assertOk();
    }

    public function test_shows_a_product(): void
    {
        $this->getJson('/api/products/1')->assertOk()->assertJsonPath('data.id', 1);
    }
}
