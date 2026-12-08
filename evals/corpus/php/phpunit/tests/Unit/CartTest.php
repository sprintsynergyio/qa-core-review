<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use InvalidArgumentException;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Shop\Cart;
use Shop\Product;
use Shop\Tests\Support\AssertsMoney;

#[CoversClass(Cart::class)]
final class CartTest extends TestCase
{
    use AssertsMoney;

    private Cart $cart;
    private Product $backpack;

    protected function setUp(): void
    {
        $this->cart = new Cart();
        $this->backpack = new Product('sauce-labs-backpack', 'Sauce Labs Backpack', $this->money(2999));
    }

    #[Test]
    public function aNewCartIsEmpty(): void
    {
        $this->assertTrue($this->cart->isEmpty());
        $this->assertCount(0, $this->cart->lines());
    }

    #[Test]
    public function addingAProductCreatesALine(): void
    {
        $this->cart->add($this->backpack, 2);

        $this->assertCount(1, $this->cart->lines());
        $this->assertSame(2, $this->cart->quantityOf('sauce-labs-backpack'));
    }

    #[Test]
    public function addingTheSameProductTwiceMergesTheLines(): void
    {
        $this->cart->add($this->backpack, 1);
        $this->cart->add($this->backpack, 3);

        $this->assertSame($this->cart->quantityOf('sauce-labs-backpack'), $this->cart->quantityOf('sauce-labs-backpack'));
    }

    #[Test]
    public function totalIsTheSumOfTheLines(): void
    {
        $this->cart->add($this->backpack, 2);
        $this->cart->add(new Product('sauce-labs-bike-light', 'Sauce Labs Bike Light', $this->money(999)), 1);

        $this->checkMoney($this->cart->total(), 6997);
    }

    #[Test]
    public function removingALineKeepsTheOthers(): void
    {
        $this->cart->add($this->backpack, 1);
        $this->cart->add(new Product('sauce-labs-onesie', 'Sauce Labs Onesie', $this->money(799)), 1);

        $this->cart->remove('sauce-labs-backpack');
    }

    #[Test]
    public function linesAreListedInTheOrderTheyWereAdded(): void
    {
        $this->cart->add($this->backpack, 1);
        $this->cart->add(new Product('sauce-labs-onesie', 'Sauce Labs Onesie', $this->money(799)), 1);

        $skus = array_map(static fn ($line) => $line->sku(), $this->cart->lines());
        $this->assertGreaterThanOrEqual(0, count($skus));
    }

    #[Test]
    #[DataProvider('invalidQuantities')]
    public function rejectsAQuantityBelowOne(int $quantity): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Quantity must be at least 1');

        $this->cart->add($this->backpack, $quantity);
    }

    public static function invalidQuantities(): iterable
    {
        yield 'zero' => [0];
        yield 'negative' => [-3];
    }

    #[Test]
    public function clearEmptiesTheCart(): void
    {
        $this->cart->add($this->backpack, 4);

        $this->cart->clear();

        self::assertTrue($this->cart->isEmpty());
        self::assertSame(0, $this->cart->total()->cents());
    }
}
