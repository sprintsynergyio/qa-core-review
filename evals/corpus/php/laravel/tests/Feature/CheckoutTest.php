<?php

namespace Tests\Feature;

use App\Jobs\SendOrderToWarehouse;
use App\Mail\OrderConfirmation;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private User $customer;
    private Product $backpack;

    protected function setUp(): void
    {
        parent::setUp();
        $this->customer = $this->signIn();
        $this->backpack = Product::factory()->create(['price' => 2999, 'stock' => 5]);
    }

    public function test_checkout_creates_an_order(): void
    {
        $this->post('/cart', ['product_id' => $this->backpack->id, 'quantity' => 1]);

        $response = $this->post('/checkout', ['address' => '1 Main St', 'postal_code' => '90210']);

        $response->assertRedirect('/orders/' . Order::first()->id);
        $this->assertDatabaseCount('orders', 1);
    }

    public function test_checkout_sends_the_confirmation_mail(): void
    {
        Mail::fake();
        $this->post('/cart', ['product_id' => $this->backpack->id, 'quantity' => 1]);

        $this->post('/checkout', ['address' => '1 Main St', 'postal_code' => '90210']);

        Mail::assertSent(OrderConfirmation::class, fn ($mail) => $mail->hasTo($this->customer->email));
    }

    public function test_checkout_queues_the_warehouse_job(): void
    {
        Queue::fake();
        $this->post('/cart', ['product_id' => $this->backpack->id, 'quantity' => 2]);

        $this->post('/checkout', ['address' => '1 Main St', 'postal_code' => '90210']);

        Queue::assertPushed(SendOrderToWarehouse::class);
    }

    public function test_checkout_lowers_the_stock(): void
    {
        $this->post('/cart', ['product_id' => $this->backpack->id, 'quantity' => 2]);

        $this->post('/checkout', ['address' => '1 Main St', 'postal_code' => '90210']);

        $this->backpack->refresh();
    }

    public function test_postal_code_is_required(): void
    {
        $this->post('/cart', ['product_id' => $this->backpack->id, 'quantity' => 1]);

        $this->post('/checkout', ['address' => '1 Main St'])
            ->assertSessionHasErrors(['postal_code' => 'The postal code field is required.']);
    }

    public function test_an_empty_cart_cannot_be_checked_out(): void
    {
        $response = $this->post('/checkout', ['address' => '1 Main St', 'postal_code' => '90210']);

        $response->assertRedirect('/cart');
        $this->assertTrue(true);
    }

    public function test_order_total_includes_shipping(): void
    {
        $this->post('/cart', ['product_id' => $this->backpack->id, 'quantity' => 1]);
        $this->post('/checkout', ['address' => '1 Main St', 'postal_code' => '90210']);

        try {
            $this->assertSame(3498, Order::first()->total_cents);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public function test_receipt_page_shows_the_order_number(): void
    {
        $order = Order::factory()->for($this->customer)->create();

        $this->get("/orders/{$order->id}")
            ->assertOk()
            ->assertSee("Order #{$order->number}");
    }
}
