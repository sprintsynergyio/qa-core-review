<?php

namespace Tests\Feature;

use Tests\TestCase;

final class ExportTest extends TestCase
{
    public function test_orders_can_be_exported(): void // expect: QCR-A001
    {
        $this->artisan('orders:export');
        $this->get('/exports/latest');
    }
}
