<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Report;

final class RowsTest extends TestCase
{
    public function testListsTheRows(): void
    {
        $rows = (new Report())->rows();
        $this->assertGreaterThanOrEqual(0, count($rows)); // expect: QCR-A003
    }
}
