<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\DuskTestCase;

class LoginTest extends DuskTestCase
{
    public function test_login_page(): void
    {
        $this->browse(fn (Browser $browser) => $browser->visit('/login')->assertSee('Log in'));
    }
}
