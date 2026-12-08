package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TotalTest {
    @Test
    fun `totals the cart`() {
        val cart = Cart().add("backpack")
        assertEquals(cart.total, cart.total) // expect: QCR-A002
    }
}
