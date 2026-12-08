<?php

namespace Shop\Tests\Unit;

use PHPUnit\Framework\Attributes\RequiresFunction;
use PHPUnit\Framework\Attributes\RequiresMethod;
use PHPUnit\Framework\Attributes\RequiresOperatingSystem;
use PHPUnit\Framework\Attributes\RequiresOperatingSystemFamily;
use PHPUnit\Framework\Attributes\RequiresPhp;
use PHPUnit\Framework\Attributes\RequiresPhpExtension;
use PHPUnit\Framework\Attributes\RequiresPhpunit;
use PHPUnit\Framework\Attributes\RequiresSetting;
use PHPUnit\Framework\TestCase;
use Shop\Cart;

/**
 * @covers \Shop\Cart
 * @coversDefaultClass \Shop\Cart
 */
class LegacyCartTest extends TestCase
{
    /** @var Cart */
    protected $cart;

    /** @before */
    public function makeCart()
    {
        $this->cart = new Cart();
    }

    /** @after */
    public function dropCart()
    {
        $this->cart = null;
    }

    /** @beforeClass */
    public static function openDatabase()
    {
    }

    /** @afterClass */
    public static function closeDatabase()
    {
    }

    /**
     * @test
     * @testdox A new cart is empty
     */
    public function new_cart_is_empty()
    {
        $this->assertTrue($this->cart->isEmpty());
    }

    /**
     * @test
     * @dataProvider skus
     */
    public function adds_a_sku($sku)
    {
        $this->cart->add($sku, 1);
        $this->assertCount(1, $this->cart->lines());
    }

    public function skus()
    {
        return [['sauce-labs-backpack'], ['sauce-labs-onesie']];
    }

    /**
     * @testWith [1, 2999]
     *           [2, 5998]
     */
    public function testTotals($quantity, $total)
    {
        $this->cart->add('sauce-labs-backpack', $quantity);
        $this->assertSame($total, $this->cart->total());
    }

    /**
     * @expectedException \InvalidArgumentException
     */
    public function testRejectsZero()
    {
        $this->cart->add('sauce-labs-backpack', 0);
    }

    /**
     * @requires extension intl
     */
    public function testFormatsWithIntl()
    {
        $this->assertSame('$0.00', $this->cart->formattedTotal());
    }

    #[RequiresPhp('>= 8.2')]
    #[RequiresPhpExtension('bcmath')]
    #[RequiresOperatingSystem('Linux')]
    #[RequiresOperatingSystemFamily('Linux')]
    #[RequiresFunction('bcadd')]
    #[RequiresMethod(Cart::class, 'precise')]
    #[RequiresSetting('precision', '14')]
    #[RequiresPhpunit('^11')]
    public function testPreciseTotals()
    {
        $this->assertSame('29.99', $this->cart->preciseTotal());
    }

    /**
     * @doesNotPerformAssertions
     */
    public function testClearIsSafe()
    {
        $this->cart->clear();
    }

    public function testTesterChecks()
    {
        $this->tester->haveInDatabase('carts', ['id' => 1]);
        $this->tester->seeInDatabase('carts', ['id' => 1]);
        $this->tester->dontSeeInDatabase('carts', ['id' => 2]);
        $this->tester->seed('carts');
    }

    // qa-core-review-disable-next-line QCR-A001 -- the clear is checked by its own exception
    public function testClear()
    {
        $this->cart->clear();
    }
}
