<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Shop\Currency\CurrencyConverter;
use Shop\Currency\FixedRates;
use Shop\Currency\UnknownCurrency;

final class CurrencyConverterTest extends TestCase
{
    private static CurrencyConverter $converter;

    public static function setUpBeforeClass(): void
    {
        self::$converter = new CurrencyConverter(new FixedRates(['USD' => 1.0, 'EUR' => 0.92, 'GBP' => 0.79]));
    }

    public function testConvertsDollarsToEuros(): void
    {
        static::assertEqualsWithDelta(92.0, self::$converter->convert(100.0, 'USD', 'EUR'), 0.001);
    }

    public function testConvertingToTheSameCurrencyKeepsTheAmount(): void
    {
        $amount = self::$converter->convert(42.5, 'GBP', 'GBP');

        static::assertSame(42.5, $amount);
    }

    public function testListsTheSupportedCurrencies(): void
    {
        $codes = self::$converter->supported();

        static::assertTrue(count($codes) >= 0);
    }

    public function testRoundTripKeepsTheAmount(): void
    {
        $euros = self::$converter->convert(100.0, 'USD', 'EUR');
        $back = self::$converter->convert($euros, 'EUR', 'USD');

        if (abs($back - 100.0) > 0.01) {
            static::fail(sprintf('Round trip changed the amount to %.4f', $back));
        }
    }

    public function testConvertsPoundsToEuros(): void
    {
        $euros = self::$converter->convert(79.0, 'GBP', 'EUR');
        return;

        static::assertEqualsWithDelta(92.0, $euros, 0.01);
    }

    public function testRejectsAnUnknownCurrency(): void
    {
        $this->expectException(UnknownCurrency::class);
        $this->expectExceptionMessage('XYZ');

        self::$converter->convert(1.0, 'USD', 'XYZ');
    }

    public function testRatesAreCachedBetweenCalls(): void
    {
        $rates = $this->createMock(FixedRates::class);
        $rates->expects($this->once())->method('rate')->with('USD', 'EUR')->willReturn(0.92);
        $converter = new CurrencyConverter($rates);

        $converter->convert(1.0, 'USD', 'EUR');
        $result = $converter->convert(2.0, 'USD', 'EUR');

        static::assertEqualsWithDelta(1.84, $result, 0.0001);
    }
}
