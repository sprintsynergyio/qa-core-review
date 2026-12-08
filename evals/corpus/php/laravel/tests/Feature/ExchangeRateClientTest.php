<?php

namespace Tests\Feature;

use App\Services\ExchangeRateClient;
use App\Services\RateUnavailable;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ExchangeRateClientTest extends TestCase
{
    private ExchangeRateClient $client;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.rates.url' => 'https://api.example.test/rates']);
        $this->client = $this->app->make(ExchangeRateClient::class);
    }

    public function test_reads_the_rate_from_the_api(): void
    {
        Http::fake([
            'api.example.test/rates/*' => Http::response(['base' => 'USD', 'rates' => ['EUR' => 0.92]]),
        ]);

        $this->assertSame(0.92, $this->client->rate('USD', 'EUR'));
    }

    public function test_sends_the_api_key(): void
    {
        Http::fake(['api.example.test/*' => Http::response(['rates' => ['EUR' => 0.92]])]);

        $this->client->rate('USD', 'EUR');

        Http::assertSent(fn (Request $request) => $request->hasHeader('X-Api-Key')
            && $request->url() === 'https://api.example.test/rates/USD');
    }

    public function test_a_server_error_raises_rate_unavailable(): void
    {
        Http::fake(['api.example.test/*' => Http::response(null, 500)]);

        $this->expectException(RateUnavailable::class);

        $this->client->rate('USD', 'EUR');
    }

    public function test_retries_after_a_timeout(): void
    {
        Http::fakeSequence('api.example.test/*')
            ->pushStatus(504)
            ->push(['rates' => ['EUR' => 0.91]]);

        $rate = $this->client->rate('USD', 'EUR');
        sleep(1);

        $this->assertSame(0.91, $rate);
        Http::assertSentCount(2);
    }

    public function test_rates_are_cached_for_an_hour(): void
    {
        Http::fake(['api.example.test/*' => Http::response(['rates' => ['EUR' => 0.92]])]);

        $this->client->rate('USD', 'EUR');
        $this->travel(59)->minutes();
        $this->client->rate('USD', 'EUR');

        Http::assertSentCount(1);
    }

    public function test_feature_flag_switches_the_provider(): void
    {
        putenv('RATES_PROVIDER=backup');
        Http::fake(['backup.example.test/*' => Http::response(['rates' => ['EUR' => 0.93]])]);

        $client = $this->app->make(ExchangeRateClient::class);

        $this->assertSame(0.93, $client->rate('USD', 'EUR'));
    }
}
