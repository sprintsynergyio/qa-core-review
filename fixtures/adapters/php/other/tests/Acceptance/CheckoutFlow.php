<?php

namespace Tests\Acceptance;

use Tests\Support\AcceptanceTester;

class CheckoutFlow
{
    public function checksOut(AcceptanceTester $I): void
    {
        $I->amOnPage('/checkout');
        $I->see('Checkout');
    }
}
