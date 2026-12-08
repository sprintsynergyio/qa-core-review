package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SyncTest {
    @Test
    fun `syncs the cart`() {
        Cart().sync()
        // qa-core-review-disable-next-line QCR-W001 -- the sync has no event to wait for
        Thread.sleep(500)
        assertTrue(Cart().synced())
    }
}
