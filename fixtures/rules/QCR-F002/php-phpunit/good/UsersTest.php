<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Users;

final class UsersTest extends TestCase
{
    protected function setUp(): void
    {
        if (getenv('DB_HOST') === false) {
            $this->markTestSkipped('No database host is set.');
        }
    }

    public function testFindsAUser(): void
    {
        $this->assertSame('Ada', (new Users())->find(7)->name());
    }
}
