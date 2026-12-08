package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SyncTest {
    @Test
    fun `syncs the cart`() {
        Cart().sync()
        // qa-core-review-disable-next-line QCR-W001 // expect: QCR-X002
        Thread.sleep(500) // expect: QCR-W001
        assertTrue(Cart().synced)
    }
}
