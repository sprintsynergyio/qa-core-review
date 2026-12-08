package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SyncTest {
    @Test
    fun `syncs the cart`() {
        Cart().sync()
        Thread.sleep(3000) // expect: QCR-W001
        assertTrue(Cart().synced)
    }
}
