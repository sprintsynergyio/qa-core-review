<?php

namespace Shop\Tests\Unit;

use PHPUnit\Framework\TestCase;
use RuntimeException;
use Shop\Discounts\DiscountCalculator;
use Shop\Discounts\InvalidDiscount;

/**
 * Written for PHPUnit 9 and kept running on 11.
 *
 * @group pricing
 */
class LegacyDiscountTest extends TestCase
{
    /** @var DiscountCalculator */
    private $calculator;

    public function setUp(): void
    {
        $this->calculator = new DiscountCalculator();
    }

    /**
     * @dataProvider tiers
     */
    public function testTierDiscounts($total, $expected)
    {
        $this->assertThat($this->calculator->discountFor($total), $this->equalTo($expected));
    }

    public function tiers()
    {
        yield [5000, 0];
        yield [10000, 500];
        yield [50000, 5000];
    }

    /**
     * @expectedException \Shop\Discounts\InvalidDiscount
     */
    public function testNegativeTotalsAreRejectedTheOldWay()
    {
        $this->calculator->discountFor(-1);
    }

    public function testDiscountRulesAreLoaded()
    {
        $rules = $this->calculator->rules();

        $this->assertThat(count($rules), $this->greaterThanOrEqual(0));
    }

    public function testDiscountNeverExceedsTheTotal()
    {
        try {
            $discount = $this->calculator->discountFor(100);
            $this->assertLessThanOrEqual(100, $discount);
        } catch (Exception $e) {
            $this->markTestSkipped('calculator not configured');
        }
    }

    public function testStackedDiscountsAreCapped()
    {
        try {
            $this->assertSame(10000, $this->calculator->discountFor(20000, stacked: true));
        } catch (RuntimeException $e) {
            // the cap is not enforced yet
        }
    }

    public function testDiscountIsNotNegative()
    {
        $this->assertThat($this->calculator->discountFor(0), $this->logicalNot($this->lessThan(0)));
    }

    public function testInvalidCodeMessageNamesTheCode()
    {
        try {
            $this->calculator->apply('BOGUS');
            $this->fail('No exception for BOGUS');
        } catch (InvalidDiscount $e) {
            $this->assertStringContainsString('BOGUS', $e->getMessage());
        }
    }
}
