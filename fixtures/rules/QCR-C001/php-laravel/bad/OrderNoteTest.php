<?php

namespace Tests\Feature;

use Tests\TestCase;

final class OrderNoteTest extends TestCase
{
    public function test_note_is_saved(): void
    {
        $this->postJson('/api/orders/1/notes', ['body' => 'Leave at the door']) // expect: QCR-C001
            ->assertCreated();
    }
}
