<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\DuskTestCase;

final class MenuTest extends DuskTestCase
{
    public function test_about_link(): void
    {
        $this->browse(function (Browser $browser) {
            $browser->visit('/inventory')
                ->click('#app > div > nav > div:nth-child(2) > button') // expect: QCR-S001
                ->assertVisible('@about');
        });
    }
}
