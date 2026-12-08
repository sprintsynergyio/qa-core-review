package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class BadgeTest {
    @Test
    fun `shows the badge`() {
        /* qa-core-review-disable-next-line QCR-W001 */ // expect: QCR-X002
        Thread.sleep(300) // expect: QCR-W001
        assertEquals("1", Badge().text)
    }
}
