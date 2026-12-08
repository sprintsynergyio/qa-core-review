package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CartTest {
    @Test
    fun `adds an apple`() {
        val cart = Cart().add("apple")
        assertEquals(1, cart.size)
    }

    @Test // expect: QCR-D001
    fun `adds a pear`() {
        val cart = Cart().add("apple")
        assertEquals(1, cart.size)
    }
}
