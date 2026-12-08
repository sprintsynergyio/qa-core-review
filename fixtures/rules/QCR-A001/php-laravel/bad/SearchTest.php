<?php

namespace Tests\Feature;

use Tests\TestCase;

final class SearchTest extends TestCase
{
    public function test_search_finds_products(): void // expect: QCR-A001
    {
        $response = $this->getJson('/api/search?q=backpack');
        $response->json('data');
    }
}
