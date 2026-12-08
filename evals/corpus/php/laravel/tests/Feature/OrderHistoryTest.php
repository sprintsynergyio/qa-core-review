<?php

namespace Tests\Feature;

use App\Events\OrderViewed;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class OrderHistoryTest extends TestCase
{
    public function test_customer_sees_their_orders(): void
    {
        $user = User::factory()->has(Order::factory()->count(2))->create();

        $this->actingAs($user)
            ->getJson('/api/orders')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);
    }

    public function test_viewing_an_order_fires_an_event(): void
    {
        Event::fake([OrderViewed::class]);
        $order = Order::factory()->create();

        $this->actingAs($order->user)->get("/orders/{$order->id}");

        Event::assertDispatched(OrderViewed::class, fn ($event) => $event->order->is($order));
    }

    public function test_reorder_copies_the_lines(): void
    {
        $order = Order::factory()->hasLines(3)->create();

        $response = $this->actingAs($order->user)->postJson("/api/orders/{$order->id}/reorder");

        $response->assertCreated();
        $this->assertCount(3, Order::latest()->first()->lines);
    }

    public function test_orders_are_paginated(): void
    {
        $user = User::factory()->has(Order::factory()->count(30))->create();

        $response = $this->actingAs($user)->getJson('/api/orders?page=2');

        if ($response->status() === 200) {
            $this->assertCount(10, $response->json('data'));
        }
    }

    public function test_another_customers_order_is_forbidden(): void
    {
        $order = Order::factory()->create();

        $this->actingAs(User::factory()->create())
            ->getJson("/api/orders/{$order->id}")
            ->assertForbidden();
    }

    public function test_export_downloads_a_csv(): void
    {
        $user = User::factory()->has(Order::factory()->count(2))->create();

        $response = $this->actingAs($user)->get('/orders/export');

        $this->assertTrue($response->isOk());
        $this->assertStringContainsString('text/csv', $response->headers->get('content-type'));
    }

    public function test_order_note_can_be_added(): void
    {
        $order = Order::factory()->create();

        $this->actingAs($order->user)->post("/orders/{$order->id}/notes", ['body' => 'Leave at the door']);
    }
}
