package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SyncTest {
    @Test
    fun `syncs the cart`() {
        val cart = Cart()
        cart.syncAndWait()
        assertTrue(cart.synced)
    }
}
