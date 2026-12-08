<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use Exception;
use PHPUnit\Framework\Assert;
use PHPUnit\Framework\AssertionFailedError;
use PHPUnit\Framework\Attributes\After;
use PHPUnit\Framework\Attributes\AfterClass;
use PHPUnit\Framework\Attributes\Before;
use PHPUnit\Framework\Attributes\BeforeClass;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\DataProviderExternal;
use PHPUnit\Framework\Attributes\DoesNotPerformAssertions;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\Attributes\TestDox;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\Attributes\TestWithJson;
use PHPUnit\Framework\ExpectationFailedException;
use PHPUnit\Framework\TestCase;
use RuntimeException;
use Shop\Cart;
use Shop\Tests\Support\CartAssertions;
use Spatie\Snapshots\MatchesSnapshots;
use Throwable;

#[CoversClass(Cart::class)]
final class CartTest extends TestCase
{
    use CartAssertions;
    use MatchesSnapshots;

    private Cart $cart;

    public static function setUpBeforeClass(): void
    {
        putenv('CART_CURRENCY=USD');
    }

    public static function tearDownAfterClass(): void
    {
        putenv('CART_CURRENCY');
    }

    protected function setUp(): void
    {
        $this->cart = new Cart();
        set_error_handler(static fn () => true);
    }

    protected function tearDown(): void
    {
        restore_error_handler();
        unset($_ENV['CART_DEBUG']);
    }

    #[Before]
    public function resetClock(): void
    {
        $this->cart->clock()->reset();
    }

    #[After]
    public function closeLog(): void
    {
        $this->cart->log()->flush();
    }

    #[BeforeClass]
    public static function warmCache(): void
    {
    }

    #[AfterClass]
    public static function dropCache(): void
    {
    }

    #[Test]
    #[TestDox('An empty cart has no lines')]
    public function emptyCart(): void
    {
        $this->assertTrue($this->cart->isEmpty());
        $this->assertFalse(!$this->cart->isEmpty());
        $this->assertNull($this->cart->coupon());
        $this->assertNotNull($this->cart->id());
        $this->assertEmpty($this->cart->lines());
        $this->assertCount(0, $this->cart->lines());
        $this->assertTrue(count($this->cart->lines()) >= 0);
        $this->assertTrue(sizeof($this->cart->lines()) === 0);
        self::assertSame(0, iterator_count($this->cart->getIterator()));
        static::assertEquals(0, $this->cart->lines()->count());
    }

    public function testAddsLines(): void
    {
        $this->cart->add('sauce-labs-backpack', 2);
        $this->assertNotEmpty($this->cart->lines());
        $this->assertNotCount(0, $this->cart->lines());
        $this->assertSameSize(['a'], $this->cart->lines());
        $this->assertContains('sauce-labs-backpack', $this->cart->skus());
        $this->assertContainsEquals('sauce-labs-backpack', $this->cart->skus());
        $this->assertNotContains('sauce-labs-onesie', $this->cart->skus());
        $this->assertArrayHasKey('sauce-labs-backpack', $this->cart->quantities());
        $this->assertArrayNotHasKey('sauce-labs-onesie', $this->cart->quantities());
        $this->assertGreaterThan(0, $this->cart->total());
        $this->assertGreaterThanOrEqual(5998, $this->cart->total());
        $this->assertLessThan(10000, $this->cart->total());
        $this->assertLessThanOrEqual(5998, $this->cart->total());
        $this->checkTotal($this->cart, 5998);
    }

    public function testDescribesTheCart(): void
    {
        $text = $this->cart->describe();
        $this->assertStringContainsString('Cart', $text);
        $this->assertStringContainsStringIgnoringCase('cart', $text);
        $this->assertStringNotContainsString('error', $text);
        $this->assertStringStartsWith('Cart', $text);
        $this->assertStringEndsWith('.', $text);
        $this->assertMatchesRegularExpression('/\d+ items/', $text);
        $this->assertDoesNotMatchRegularExpression('/NaN/', $text);
        $this->assertNotEquals('', $text);
        $this->assertNotSame('Cart', $text);
        $this->assertEqualsIgnoringCase('cart: 0 items.', $text);
        $this->assertEqualsCanonicalizing(['a', 'b'], $this->cart->tags());
        $this->assertEqualsWithDelta(0.0, $this->cart->weight(), 0.01);
        $this->assertJsonStringEqualsJsonString('{"lines":[]}', $this->cart->toJson());
        $this->assertStringEqualsFile(__DIR__ . '/cart.txt', $text);
        $this->assertObjectHasProperty('lines', $this->cart);
    }

    public function testTypes(): void
    {
        $this->assertInstanceOf(Cart::class, $this->cart);
        $this->assertNotInstanceOf(\stdClass::class, $this->cart);
        $this->assertIsArray($this->cart->lines());
        $this->assertIsString($this->cart->id());
        $this->assertIsInt($this->cart->total());
        $this->assertIsBool($this->cart->isEmpty());
        $this->assertIsFloat($this->cart->weight());
        $this->assertIsCallable([$this->cart, 'add']);
        $this->assertFileExists(__DIR__ . '/cart.txt');
    }

    public function testConstraints(): void
    {
        $total = $this->cart->total();
        $this->assertThat($total, $this->equalTo(0));
        $this->assertThat($total, $this->identicalTo(0));
        $this->assertThat($this->cart->isEmpty(), $this->isTrue());
        $this->assertThat($this->cart->isEmpty(), $this->logicalNot($this->isFalse()));
        $this->assertThat($this->cart->coupon(), $this->isNull());
        $this->assertThat($this->cart->lines(), $this->isEmpty());
        $this->assertThat($this->cart->lines(), $this->countOf(0));
        $this->assertThat($total, $this->greaterThan(-1));
        $this->assertThat(count($this->cart->lines()), $this->greaterThanOrEqual(0));
        $this->assertThat($total, $this->lessThan(1));
        $this->assertThat($total, $this->lessThanOrEqual(0));
        $this->assertThat($this->cart->describe(), $this->stringContains('Cart'));
        $this->assertThat($this->cart->quantities(), $this->arrayHasKey('x'));
        $this->assertThat($this->cart->skus(), $this->containsEqual('x'));
        $this->assertThat($this->cart->describe(), $this->matchesRegularExpression('/Cart/'));
        $this->assertThat($this->cart, $this->isInstanceOf(Cart::class));
        $this->assertThat($total, $this->isType('int'));
        $this->assertThat($total, $this->anything());
    }

    #[DataProvider('quantities')]
    public function testRejectsBadQuantities(int $quantity): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('Quantity');
        $this->expectExceptionCode(422);
        $this->expectExceptionMessageMatches('/at least 1/');
        $this->expectExceptionObject(new \InvalidArgumentException('Quantity must be at least 1', 422));
        $this->cart->add('sauce-labs-backpack', $quantity);
    }

    public static function quantities(): array
    {
        return [[0], [-1], [-50]];
    }

    #[DataProviderExternal(CartFixtures::class, 'skus')]
    public function testKnowsSkus(string $sku): void
    {
        $this->expectError();
        $this->expectWarning();
        $this->expectNotice();
        $this->expectDeprecation();
        $this->expectUserDeprecationMessage('old sku');
        $this->cart->add($sku, 1);
    }

    #[TestWith([1, 2999])]
    #[TestWithJson('[2, 5998]')]
    public function testTotals(int $quantity, int $total): void
    {
        $this->cart->add('sauce-labs-backpack', $quantity);
        Assert::assertSame($total, $this->cart->total());
        TestCase::assertSame($total, $this->cart->total());
    }

    public function testPrintsTheReceipt(): void
    {
        $this->expectOutputString('Total: $0.00');
        $this->expectOutputRegex('/Total/');
        $this->cart->printReceipt();
    }

    public function testDoesNotThrowOnClear(): void
    {
        $this->expectNotToPerformAssertions();
        $this->cart->clear();
    }

    public function testCountsItselfAsChecked(): void
    {
        $this->cart->clear();
        $this->addToAssertionCount(1);
    }

    #[DoesNotPerformAssertions]
    public function testClearTwice(): void
    {
        $this->cart->clear();
        $this->cart->clear();
    }

    public function testFlowControl(): void
    {
        foreach ([1, 2] as $quantity) {
            $this->assertGreaterThan(0, $quantity);
        }
        foreach ($this->cart->lines() as $line) {
            if ($line->quantity() === 0) {
                break;
            }
            if ($line->sku() === '') {
                continue;
            }
            $this->assertIsInt($line->quantity());
        }
        $ok = $this->cart->isEmpty() && $this->cart->total() === 0;
        $ok ?: $this->fail('cart not empty');
        while ($this->cart->busy()) {
            usleep(100000);
        }
        sleep(2);
        time_nanosleep(0, 500000000);
        time_sleep_until(microtime(true) + 0.2);
        match ($this->cart->state()) {
            'open' => $this->assertTrue($this->cart->isOpen()),
            default => $this->fail('unknown state'),
        };
        array_map(fn ($line) => $this->assertNotNull($line), $this->cart->lines());
        if ($this->cart->total() !== 0) {
            $this->fail('Total should be 0');
        }
    }

    public function testEndsEarly(): void
    {
        $this->assertTrue($this->cart->isEmpty());
        return;
        $this->assertSame(1, $this->cart->total());
    }

    public function testStopsTheProcess(): void
    {
        $this->assertTrue($this->cart->isEmpty());
        exit(0);
        $this->assertSame(1, $this->cart->total());
    }

    public function testThrowsToFail(): void
    {
        if ($this->cart->total() > 0) {
            throw new RuntimeException('not empty');
        }
        $this->fail('reached the end');
        $this->assertTrue(true);
    }

    public function testCatches(): void
    {
        try {
            $this->assertSame(0, $this->cart->total());
        } catch (Exception $e) {
        }
        try {
            $this->assertSame(0, $this->cart->total());
        } catch (\Throwable $e) {
            throw $e;
        }
        try {
            $this->assertSame(0, $this->cart->total());
        } catch (RuntimeException | \LogicException $e) {
            $this->fail($e->getMessage());
        }
        try {
            $this->assertSame(0, $this->cart->total());
        } catch (\PHPUnit\Framework\Exception $e) {
            $this->assertNotEmpty($e->getMessage());
        }
        try {
            $this->assertSame(0, $this->cart->total());
        } catch (AssertionFailedError $e) {
        } finally {
            $this->cart->clear();
        }
        try {
            $this->assertSame(0, $this->cart->total());
        } catch (ExpectationFailedException $e) {
        }
        try {
            $this->assertSame(0, $this->cart->total());
        } catch (\DomainException $e) {
        } catch (Throwable $e) {
        }
    }

    public function testSnapshots(): void
    {
        $this->assertMatchesSnapshot($this->cart->describe());
        $this->assertMatchesJsonSnapshot($this->cart->toJson());
        $this->assertMatchesHtmlSnapshot('<p>' . $this->cart->describe() . '</p>');
        $this->assertMatchesTextSnapshot($this->cart->describe());
        $this->assertMatchesXmlSnapshot('<cart/>');
        $this->assertMatchesImageSnapshot(__DIR__ . '/cart.png');
    }

    public function testChangesTheProcess(): void
    {
        putenv('CART_REGION=eu');
        $_ENV['CART_DEBUG'] = '1';
        $_SERVER['CART_TRACE'] = '1';
        set_exception_handler(static fn () => null);
        $log = fopen('php://memory', 'w');
        $file = fopen('php://memory', 'w');
        fclose($file);
        restore_exception_handler();
        $this->assertSame('eu', getenv('CART_REGION'));
        $this->assertIsResource($log);
    }

    public function testSkipped(): void
    {
        $this->markTestSkipped('waiting for the tax service');
    }

    public function testIncomplete(): void
    {
        $this->cart->add('sauce-labs-onesie', 1);
        $this->markTestIncomplete();
    }

    public function testSkippedSometimes(): void
    {
        if (PHP_OS_FAMILY === 'Windows') {
            $this->markTestSkipped('No locale on Windows');
        }
        $this->assertSame('$0.00', $this->cart->formattedTotal());
    }

    public function testNoCheck(): void
    {
        $this->cart->add('sauce-labs-backpack', 1);
    }

    public function testFixedValues(): void
    {
        $this->assertTrue(true);
        $this->assertSame($this->cart->total(), $this->cart->total());
        $this->assertNull(null);
        $this->assertEquals([], []);
        $this->assertSame(-1, -1);
    }

    private function helperIsNotATest(): void
    {
    }

    public static function testDataIsNotATest(): array
    {
        return [];
    }
}
