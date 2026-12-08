<?php

use App\Models\Product;

beforeEach(function () {
    $this->product = Product::factory()->create(['price' => 2999]);
});

it('adds a product to the cart', function () {
    $this->post('/cart', ['product_id' => $this->product->id, 'quantity' => 1])
        ->assertRedirect('/cart');

    expect(session('cart'))->toHaveCount(1);
});

it('shows the cart total', function () {
    $this->post('/cart', ['product_id' => $this->product->id, 'quantity' => 2]);

    $this->get('/cart')->assertSee('$59.98');
});

test('an empty cart shows a message', function () {
    $this->get('/cart')->assertSee('Your cart is empty');
})->skip('copy is being rewritten');
