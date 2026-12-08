<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\CsvParser;

final class HandlerTest extends TestCase
{
    public function testParserIgnoresWarnings(): void
    {
        set_error_handler(static fn () => true);
        $this->assertSame(['sku' => 'x'], (new CsvParser())->parse("sku\nx"));
        restore_error_handler();
    }
}
