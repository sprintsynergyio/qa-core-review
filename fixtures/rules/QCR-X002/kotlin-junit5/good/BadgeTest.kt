package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class BadgeTest {
    @Test
    fun `shows the badge`() {
        /* qa-core-review-disable-next-line QCR-W001 -- the badge animates for 300 ms */
        Thread.sleep(300)
        assertEquals("2", Badge().text)
    }
}
