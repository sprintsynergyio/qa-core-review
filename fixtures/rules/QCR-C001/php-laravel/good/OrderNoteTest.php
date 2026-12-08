<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class OrderNoteTest extends TestCase
{
    use RefreshDatabase;

    public function test_note_is_saved(): void
    {
        $this->postJson('/api/orders/1/notes', ['body' => 'Leave at the door'])
            ->assertCreated();
    }
}
