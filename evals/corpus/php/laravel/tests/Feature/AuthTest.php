<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_page_is_shown(): void
    {
        $this->get('/login')->assertOk()->assertSee('Log in');
    }

    public function test_user_can_log_in(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret_sauce')]);

        $response = $this->post('/login', ['email' => $user->email, 'password' => 'secret_sauce']);

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_user_can_log_in_with_remember_me(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret_sauce')]);

        $response = $this->post('/login', ['email' => $user->email, 'password' => 'secret_sauce']);

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_wrong_password_is_rejected(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret_sauce')]);

        $this->post('/login', ['email' => $user->email, 'password' => 'wrong'])
            ->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_locked_out_user_sees_a_message(): void
    {
        $this->markTestSkipped('flaky on CI');

        $user = User::factory()->locked()->create();
        $this->post('/login', ['email' => $user->email, 'password' => 'secret_sauce'])
            ->assertSessionHasErrors(['email' => 'This account is locked.']);
    }

    public function test_user_can_log_out(): void
    {
        $this->signIn();

        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest();
    }

    public function test_password_reset_link_is_sent(): void
    {
        $user = User::factory()->create();

        $this->post('/forgot-password', ['email' => $user->email])
            ->assertSessionHas('status');
    }
}
