<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Shop\Order;
use Shop\Receipts\ReceiptRenderer;
use Spatie\Snapshots\MatchesSnapshots;

final class ReceiptRendererTest extends TestCase
{
    use MatchesSnapshots;

    private ReceiptRenderer $renderer;

    protected function setUp(): void
    {
        $this->renderer = new ReceiptRenderer();
    }

    protected function tearDown(): void
    {
        putenv('RECEIPT_FOOTER');
    }

    #[Test]
    public function rendersAPlainTextReceipt(): void
    {
        $text = $this->renderer->text(new Order('o-1', 'cust-7', 3239));

        $this->assertMatchesSnapshot($text);
    }

    #[Test]
    public function rendersTheTotalLine(): void
    {
        $text = $this->renderer->text(new Order('o-1', 'cust-7', 3239));

        $this->assertStringContainsString('Total: $32.39', $text);
        $this->assertMatchesTextSnapshot($text);
    }

    #[Test]
    public function rendersJsonForTheApi(): void
    {
        $json = $this->renderer->json(new Order('o-2', 'cust-7', 999));

        $this->assertMatchesJsonSnapshot($json);
    }

    #[Test]
    public function usesTheFooterFromTheEnvironment(): void
    {
        putenv('RECEIPT_FOOTER=Thank you for shopping');

        $text = $this->renderer->text(new Order('o-3', 'cust-7', 500));

        $this->assertStringEndsWith("Thank you for shopping\n", $text);
    }

    #[Test]
    public function usesTheStoreNameFromTheEnvironment(): void
    {
        putenv('STORE_NAME=Sauce Shop');

        $text = $this->renderer->text(new Order('o-4', 'cust-7', 500));

        $this->assertStringStartsWith('Sauce Shop', $text);
    }

    #[Test]
    public function htmlReceiptEscapesTheCustomerName(): void
    {
        $html = $this->renderer->html(new Order('o-5', '<script>alert(1)</script>', 500));

        $this->assertStringNotContainsString('<script>', $html);
        $this->assertMatchesHtmlSnapshot($html);
    }
}
