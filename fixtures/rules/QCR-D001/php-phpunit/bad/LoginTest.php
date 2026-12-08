<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Login;

final class LoginTest extends TestCase
{
    public function testStandardUserLogsIn(): void
    {
        $session = (new Login())->as('standard_user', 'secret_sauce');
        $this->assertTrue($session->isValid());
    }

    public function testStandardUserLogsInAgain(): void // expect: QCR-D001
    {
        $session = (new Login())->as('standard_user', 'secret_sauce');
        $this->assertTrue($session->isValid());
    }
}
