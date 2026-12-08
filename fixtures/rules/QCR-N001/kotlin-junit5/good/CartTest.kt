package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CartTest {
    @Test
    fun `adds an item`() {
        assertEquals(1, Cart().add("apple").size)
    }

    @Test
    fun `an empty cart totals zero`() {
        assertEquals(0.0, Cart().total)
    }
}
