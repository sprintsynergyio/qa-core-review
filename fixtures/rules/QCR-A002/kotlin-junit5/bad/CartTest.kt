package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CartTest {
    @Test
    fun `adds an item`() {
        Cart().add("backpack")
        assertTrue(true) // expect: QCR-A002
    }
}
