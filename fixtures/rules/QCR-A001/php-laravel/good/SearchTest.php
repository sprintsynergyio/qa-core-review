<?php

namespace Tests\Feature;

use Tests\TestCase;

final class SearchTest extends TestCase
{
    public function test_search_finds_products(): void
    {
        $this->getJson('/api/search?q=backpack')->assertOk()->assertJsonPath('data.0.name', 'Sauce Labs Backpack');
    }
}
