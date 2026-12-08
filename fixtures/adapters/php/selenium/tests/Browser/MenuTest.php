<?php

namespace Tests\Browser;

use Laravel\Dusk\Browser;
use Tests\DuskTestCase;

class MenuTest extends DuskTestCase
{
    public function test_menu(): void
    {
        $this->browse(function (Browser $browser) {
            $browser->visit('/inventory')
                ->type('search', 'backpack')
                ->press('Search')
                ->click('#app > div > nav > div:nth-child(2) > button')
                ->pause(500)
                ->waitFor('@menu')
                ->waitUntilMissing('.spinner')
                ->waitUntil('window.ready')
                ->assertVisible('@menu')
                ->assertPresent('@cart-link')
                ->assertMissing('.error')
                ->assertSeeIn('@cart-badge', '1')
                ->assertDontSeeIn('@cart-badge', '2')
                ->with('.inventory_list', function (Browser $list) {
                    $list->assertSee('Sauce Labs Backpack');
                })
                ->within('@menu', function (Browser $menu) {
                    $menu->clickLink('About');
                });
            $value = $browser->value('#user-name');
            $text = $browser->text('.title');
            $button = $browser->element('@login');
            $rows = $browser->elements('.inventory_item');
            $rows[3]->click();
            $this->assertSame('Products', $text);
            $this->assertNotNull($button);
            tap($value, fn ($v) => $this->assertNotSame('', $v));
        });
    }
}
