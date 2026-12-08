<?php

namespace Shop\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Shop\Login;

final class LoginTest extends TestCase
{
    #[DataProvider('users')]
    public function testUserLogsIn(string $user): void
    {
        $session = (new Login())->as($user, 'secret_sauce');
        $this->assertTrue($session->isValid());
    }

    public static function users(): array
    {
        return [['standard_user'], ['performance_glitch_user']];
    }
}
