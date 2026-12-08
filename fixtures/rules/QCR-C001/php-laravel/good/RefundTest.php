<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

final class RefundTest extends TestCase
{
    use DatabaseTransactions;

    public function test_refund_is_created(): void
    {
        $this->post('/orders/1/refunds', ['cents' => 500])->assertRedirect();
    }
}
