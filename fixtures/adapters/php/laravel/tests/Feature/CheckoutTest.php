<?php

namespace Tests\Feature;

use App\Jobs\ShipOrder;
use App\Mail\OrderConfirmation;
use App\Models\Order;
use GuzzleHttp\Client;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    public function test_status_checks(): void
    {
        $this->get('/orders')->assertStatus(200)->assertOk()->assertSuccessful();
        $this->post('/orders', ['sku' => 'sauce-labs-backpack'])->assertCreated()->assertRedirect('/orders/1')->assertFound();
        $this->putJson('/orders/1', ['note' => 'x'])->assertAccepted();
        $this->deleteJson('/orders/1')->assertNoContent();
        $this->patchJson('/orders/1', [])->assertBadRequest();
        $this->getJson('/admin')->assertUnauthorized();
        $this->getJson('/admin/orders')->assertForbidden();
        $this->getJson('/orders/999')->assertNotFound();
        $this->postJson('/orders', [])
            ->assertConflict()
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sku']);
        $this->getJson('/orders?burst=1')->assertTooManyRequests()->assertClientError();
        $this->getJson('/orders/broken')->assertInternalServerError()->assertServerError();
        $this->getJson('/health')->assertServiceUnavailable();
        $this->put('/orders/1', [])->assertSessionHasErrors('note');
        $this->patch('/orders/1', [])->assertSessionHasNoErrors();
        $this->delete('/orders/1')->assertRedirect();
        $this->getJson('/orders')->assertJsonCount(1, 'data');
        $this->assertDatabaseHas('orders', ['id' => 1]);
    }

    public function test_fakes(): void
    {
        Mail::fake();
        Queue::fake();
        Event::fake();
        Notification::fake();
        Bus::fake();
        Http::fake();
        $this->post('/checkout');
        Mail::assertSent(OrderConfirmation::class);
        Queue::assertPushed(ShipOrder::class);
        Event::assertNothingDispatched();
        Notification::assertNothingSent();
        Bus::assertDispatched(ShipOrder::class);
        Http::assertSentCount(1);
    }

    public function test_console(): void
    {
        $this->artisan('orders:export')
            ->expectsQuestion('Which month?', '2026-11')
            ->expectsConfirmation('Overwrite the file?', 'yes')
            ->expectsChoice('Format', 'csv', ['csv', 'json'])
            ->expectsOutput('Exported 3 orders')
            ->expectsOutputToContain('orders.csv')
            ->doesntExpectOutput('Error')
            ->doesntExpectOutputToContain('failed')
            ->expectsTable(['id', 'total'], [[1, 2999]])
            ->assertExitCode(0);
        $this->expectsJobs(ShipOrder::class);
        $this->doesntExpectJobs(OrderConfirmation::class);
        $this->expectsEvents('order.exported');
        $this->doesntExpectEvents('order.failed');
    }
}

class OrderApiTest extends TestCase
{
    public function test_http_data(): void
    {
        Http::fake(['*' => Http::response([])]);
        Http::fake(['**' => Http::response([])]);
        Http::fake(['*/*' => Http::response([])]);
        Http::fakeSequence('api.example.test/*')->push(['ok' => true]);
        $client = new Client(['base_uri' => 'https://api.example.test']);
        $client->request('POST', '/orders', ['json' => ['sku' => 'sauce-labs-backpack']]);
        $client->request('GET', '/orders');
        $client->request('PUT', '/orders/1');
        $client->request('PATCH', '/orders/1');
        $client->request('DELETE', '/orders/1');
        $api = new Client();
        $api->post('/orders');
        $this->postJson('/api/orders', ['sku' => 'sauce-labs-onesie'])->assertCreated();
        $this->getJson('/api/orders')->assertOk();
        $this->assertSame(1, Order::count());
    }
}

class DatabaseTraitsTest extends TestCase
{
    use LazilyRefreshDatabase;
    use DatabaseTransactions;
    use DatabaseMigrations;
    use DatabaseTruncation;

    public function test_creates_inside_a_transaction(): void
    {
        $this->post('/orders', ['sku' => 'sauce-labs-backpack'])->assertCreated();
    }
}
