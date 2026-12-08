<?php

namespace Tests\Feature;

use Tests\TestCase;

final class ReviewTest extends TestCase
{
    public function test_review_is_posted(): void
    {
        $response = $this->postJson('/api/products/1/reviews', ['stars' => 5]);
        $response->assertCreated();
        $this->deleteJson('/api/reviews/' . $response->json('data.id'))->assertNoContent();
    }
}
