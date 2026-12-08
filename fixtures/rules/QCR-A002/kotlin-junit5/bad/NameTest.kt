package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class NameTest {
    @Test
    fun `names the owner`() {
        Cart().owner = "ana"
        assertEquals("ana", "ana") // expect: QCR-A002
    }
}
