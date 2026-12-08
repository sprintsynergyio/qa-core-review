<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\DuskTestCase;

final class MenuTest extends DuskTestCase
{
    public function test_menu_opens(): void
    {
        $this->browse(function (Browser $browser) {
            $browser->visit('/inventory')
                ->click('@menu')
                ->pause(1000) // expect: QCR-W001
                ->assertVisible('@about');
        });
    }
}
