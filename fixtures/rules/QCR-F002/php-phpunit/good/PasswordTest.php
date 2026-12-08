<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Passwords;

final class PasswordTest extends TestCase
{
    public function testRejectsAnEmptyPassword(): void
    {
        if (!extension_loaded('sodium')) {
            $this->markTestSkipped('The sodium extension is needed to hash passwords.');
        }
        $this->assertFalse((new Passwords())->accepts(''));
    }
}
