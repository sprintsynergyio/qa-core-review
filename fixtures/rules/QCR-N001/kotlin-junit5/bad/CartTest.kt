package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CartTest { // expect: QCR-N001
    @Test
    fun `adds an item`() {
        assertEquals(1, Cart().add("apple").size)
    }

    @Test
    fun `totals the cart`() {
        assertEquals(0.5, Cart().add("apple").total)
    }
}
