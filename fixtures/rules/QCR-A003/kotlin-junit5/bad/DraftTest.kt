package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.fail

class DraftTest {
    @Test
    fun `saves a draft`() {
        val draft = Drafts().save("hello")
        fail("not written yet")
        assertEquals("hello", draft.text) // expect: QCR-A003
    }
}
