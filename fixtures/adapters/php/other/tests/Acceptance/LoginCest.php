<?php

namespace Tests\Acceptance;

use Tests\Support\AcceptanceTester;

class LoginCest
{
    public function logsIn(AcceptanceTester $I): void
    {
        $I->amOnPage('/');
        $I->fillField('user-name', 'standard_user');
        $I->click('Login');
        $I->see('Products');
    }
}
