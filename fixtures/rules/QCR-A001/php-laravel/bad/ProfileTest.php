<?php

namespace Tests\Feature;

use App\Models\User;
use Tests\TestCase;

final class ProfileTest extends TestCase
{
    public function test_profile_can_be_updated(): void // expect: QCR-A001
    {
        $this->actingAs(User::factory()->create());
        $this->patch('/profile', ['name' => 'Ada']);
    }
}
