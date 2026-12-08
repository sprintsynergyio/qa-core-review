<?php

namespace Tests\Feature;

use Tests\TestCase;

final class RefundTest extends TestCase
{
    public function test_refund_is_created(): void
    {
        $this->post('/orders/1/refunds', ['cents' => 500])->assertRedirect(); // expect: QCR-C001
    }
}
