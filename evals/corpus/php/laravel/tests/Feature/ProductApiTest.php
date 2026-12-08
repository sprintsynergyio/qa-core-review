<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\Fluent\AssertableJson;
use Tests\TestCase;

class ProductApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Product::factory()->count(3)->create(['active' => true]);
    }

    public function test_lists_active_products(): void
    {
        $response = $this->getJson('/api/products');

        $response->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonStructure(['data' => [['id', 'name', 'price']]]);
    }

    public function test_shows_one_product(): void
    {
        $product = Product::factory()->create(['name' => 'Sauce Labs Backpack', 'price' => 2999]);

        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJson(fn (AssertableJson $json) => $json
                ->where('data.name', 'Sauce Labs Backpack')
                ->where('data.price', 2999)
                ->etc());
    }

    public function test_unknown_product_gives_404(): void
    {
        $this->getJson('/api/products/999999')->assertNotFound();
    }

    public function test_every_listed_product_has_a_price(): void
    {
        $products = $this->getJson('/api/products')->json('data');

        foreach ($products as $product) {
            $this->assertGreaterThan(0, $product['price']);
        }
    }

    public function test_admin_can_create_a_product(): void
    {
        $this->signIn(\App\Models\User::factory()->admin()->create());

        $response = $this->postJson('/api/products', [
            'name' => 'Sauce Labs Fleece Jacket',
            'price' => 4999,
        ]);

        $response->assertCreated();
        $this->assertDatabaseHas('products', ['name' => 'Sauce Labs Fleece Jacket']);
    }

    public function test_products_can_be_filtered_by_name(): void
    {
        Product::factory()->create(['name' => 'Sauce Labs Onesie']);

        $response = $this->getJson('/api/products?filter[name]=Onesie');
    }

    public function test_search_is_case_insensitive(): void
    {
        Product::factory()->create(['name' => 'Sauce Labs Bolt T-Shirt']);

        $response = $this->getJson('/api/products?filter[name]=bolt');

        $this->assertTrue($response->status() >= 200);
        $this->assertEquals('Sauce Labs Bolt T-Shirt', $response->json('data.0.name'));
    }

    public function test_guest_cannot_create_a_product(): void
    {
        $this->postJson('/api/products', ['name' => 'X', 'price' => 1])
            ->assertUnauthorized();
    }
}
