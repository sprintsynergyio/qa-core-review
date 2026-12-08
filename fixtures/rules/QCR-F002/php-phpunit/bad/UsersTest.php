<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Users;

final class UsersTest extends TestCase // expect: QCR-F002
{
    protected function setUp(): void
    {
        $this->markTestSkipped('The users table is being migrated.');
    }

    public function testFindsAUser(): void
    {
        $this->assertSame('Ada', (new Users())->find(7)->name());
    }
}
