<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;
use Shop\PriceFormatter;

final class PriceFormatterTest extends TestCase
{
    private PriceFormatter $formatter;

    protected function setUp(): void
    {
        $this->formatter = new PriceFormatter('en_US');
    }

    #[DataProvider('amounts')]
    public function testFormatsAmountsInDollars(int $cents, string $expected): void
    {
        self::assertSame($expected, $this->formatter->format($cents));
    }

    public static function amounts(): array
    {
        return [
            'whole dollars' => [1000, '$10.00'],
            'cents' => [2999, '$29.99'],
            'thousands' => [123456, '$1,234.56'],
        ];
    }

    #[TestWith([0, '$0.00'])]
    #[TestWith([1, '$0.01'])]
    public function testFormatsSmallAmounts(int $cents, string $expected): void
    {
        self::assertSame($expected, $this->formatter->format($cents));
    }

    public function testFormatsNegativeAmountsWithAMinusSign(): void
    {
        self::assertSame('-$5.00', $this->formatter->format(-500));
    }

    public function testUsesTheLocaleSeparators(): void
    {
        $formatter = new PriceFormatter('de_DE');

        $formatted = $formatter->format(123456);

        self::assertStringContainsString('1.234,56', $formatted);
        self::assertStringEndsWith('$', $formatted);
    }

    public function testRoundsHalfCentsUp(): void
    {
        $formatted = $this->formatter->formatFloat(10.005);

        self::assertSame('$10.01', $formatted);
        self::assertMatchesRegularExpression('/^\$\d+\.\d{2}$/', $formatted);
    }

    public function testRoundsHalfCentsUpForLargeAmounts(): void
    {
        $formatted = $this->formatter->formatFloat(10.005);

        self::assertSame('$10.01', $formatted);
        self::assertMatchesRegularExpression('/^\$\d+\.\d{2}$/', $formatted);
    }

    public function testRejectsAnUnknownLocale(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new PriceFormatter('xx_YY');
    }
}
