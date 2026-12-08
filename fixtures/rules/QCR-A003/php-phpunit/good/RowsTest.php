<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Report;

final class RowsTest extends TestCase
{
    public function testListsTheRows(): void
    {
        $rows = (new Report())->rows();
        $this->assertCount(3, $rows);
    }
}
