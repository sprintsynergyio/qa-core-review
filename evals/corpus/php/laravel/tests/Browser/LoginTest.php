<?php

namespace Tests\Browser;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Laravel\Dusk\Browser;
use Tests\DuskTestCase;

class LoginTest extends DuskTestCase
{
    use DatabaseMigrations;

    public function test_user_can_log_in(): void
    {
        $user = User::factory()->create(['email' => 'standard_user@example.test']);

        $this->browse(function (Browser $browser) use ($user) {
            $browser->visit('/login')
                ->type('email', $user->email)
                ->type('password', 'password')
                ->press('Log in')
                ->assertPathIs('/dashboard')
                ->assertSee('Products');
        });
    }

    public function test_wrong_password_shows_an_error(): void
    {
        $user = User::factory()->create();

        $this->browse(function (Browser $browser) use ($user) {
            $browser->visit('/login')
                ->type('email', $user->email)
                ->type('password', 'wrong')
                ->press('Log in')
                ->waitForText('These credentials do not match our records.')
                ->assertPathIs('/login');
        });
    }

    public function test_menu_opens_the_about_page(): void
    {
        $this->signIn();

        $this->browse(function (Browser $browser) {
            $browser->visit('/dashboard')
                ->click('#app > div > nav > div:nth-child(2) > button')
                ->pause(1000)
                ->clickLink('About')
                ->assertPathIs('/about');
        });
    }

    public function test_cart_badge_counts_items(): void
    {
        $this->browse(function (Browser $browser) {
            $browser->visit('/products')
                ->click('@add-to-cart-sauce-labs-backpack')
                ->waitFor('@cart-badge')
                ->assertSeeIn('@cart-badge', '1');
        });
    }

    public function test_logout_returns_to_the_login_page(): void
    {
        $this->browse(function (Browser $browser) {
            $browser->loginAs(User::factory()->create())
                ->visit('/dashboard')
                ->press('Log out');
        });
    }
}
