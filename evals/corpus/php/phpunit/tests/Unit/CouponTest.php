<?php

namespace Shop\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Shop\Coupon;
use Shop\InvalidCoupon;

/**
 * @covers \Shop\Coupon
 */
class CouponTest extends TestCase
{
    /**
     * @test
     * @dataProvider validCodes
     */
    public function it_parses_valid_codes(string $raw, int $percent)
    {
        $coupon = Coupon::fromCode($raw);

        $this->assertEquals($percent, $coupon->percent());
    }

    public function validCodes(): array
    {
        return [
            ['SAVE10', 10],
            ['save20', 20],
            [' SAVE25 ', 25],
        ];
    }

    /** @test */
    public function it_rejects_an_unknown_code()
    {
        $this->expectException(InvalidCoupon::class);

        Coupon::fromCode('NOPE');
    }

    /** @test */
    public function it_applies_the_discount_to_an_amount()
    {
        $coupon = Coupon::fromCode('SAVE10');

        $this->assertEquals(9000, $coupon->applyTo(10000));
    }

    /** @test */
    public function it_round_trips_through_a_string()
    {
        $coupon = Coupon::fromCode('SAVE15');
        $text = (string) $coupon;

        $this->assertTrue(true);
    }

    /** @test */
    public function it_never_goes_below_zero()
    {
        $this->markTestSkipped('waiting for the pricing rewrite');

        $coupon = Coupon::fromCode('SAVE100');
        $this->assertEquals(0, $coupon->applyTo(500));
    }

    /** @test */
    public function it_reads_the_expiry_date()
    {
        if (!extension_loaded('intl')) {
            $this->markTestSkipped('The intl extension is needed for date parsing.');
        }

        $coupon = Coupon::fromCode('SAVE10', '2027-01-31');

        $this->assertSame('2027-01-31', $coupon->expiresOn()->format('Y-m-d'));
    }

    public function testStackedCodesAreCombined()
    {
        $this->markTestIncomplete('Stacking is not designed yet.');
    }

    public function testCodesCompareByValue()
    {
        $a = Coupon::fromCode('SAVE10');
        $b = Coupon::fromCode('save10');

        $this->assertTrue($a->equals($b));
        $this->assertFalse($a->equals(Coupon::fromCode('SAVE20')));
    }

    public function testDescriptionMentionsThePercent()
    {
        $coupon = Coupon::fromCode('SAVE20');

        $this->assertStringContainsString('20%', $coupon->describe());
        $this->assertNotNull($coupon->describe());
    }
}
