package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TotalTest {
    @Test
    fun `totals the cart`() {
        val cart = Cart().add("backpack")
        assertEquals(29.99, cart.total)
    }
}
