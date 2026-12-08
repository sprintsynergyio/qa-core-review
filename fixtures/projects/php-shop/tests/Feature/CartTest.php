<?php

namespace Tests\Feature;

use Tests\TestCase;

class CartTest extends TestCase
{
    public function test_cart_page_loads(): void
    {
        $this->get('/cart')->assertOk();
    }
}
