package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class DraftTest {
    @Test
    fun `saves a draft`() {
        val draft = Drafts().save("hello")
        assertEquals("hello", draft.text)
    }
}
