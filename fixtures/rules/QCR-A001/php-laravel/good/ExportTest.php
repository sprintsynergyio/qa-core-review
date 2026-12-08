<?php

namespace Tests\Feature;

use Tests\TestCase;

final class ExportTest extends TestCase
{
    public function test_orders_can_be_exported(): void
    {
        $this->artisan('orders:export')->expectsOutput('Exported 3 orders')->assertExitCode(0);
    }
}
