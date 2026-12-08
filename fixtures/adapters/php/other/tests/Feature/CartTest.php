<?php

use App\Models\Product;

describe('cart', function () {
    it('adds a product', function () {
        $product = Product::factory()->create();
        $this->post('/cart', ['product_id' => $product->id]);
        expect(session('cart'))->toHaveCount(1);
    });

    test('an empty cart has no total', function () {
        expect(cart()->total())->toBe(0);
    })->skip();
});
