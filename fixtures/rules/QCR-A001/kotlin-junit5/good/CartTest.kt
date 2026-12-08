package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.assertThrows

class CartTest {
    private val cart = Cart()

    @Test
    fun `adds an item`() {
        cart.add("backpack")
        assertEquals(1, cart.size)
    }

    @Test
    fun `rejects an empty name`() {
        assertThrows<IllegalArgumentException> { cart.add("") }
    }
}
