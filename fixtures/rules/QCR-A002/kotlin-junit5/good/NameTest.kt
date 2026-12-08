package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class NameTest {
    @Test
    fun `names the owner`() {
        val cart = Cart()
        cart.owner = "ana"
        assertEquals("ana", cart.owner)
    }
}
