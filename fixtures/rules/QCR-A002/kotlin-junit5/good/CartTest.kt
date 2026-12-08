package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CartTest {
    @Test
    fun `adds an item`() {
        val cart = Cart().add("backpack")
        assertTrue("backpack" in cart.items)
    }
}
