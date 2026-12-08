package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockkStatic

class ReceiptTest {
    @Test
    fun `stamps the receipt`() {
        mockkStatic(Clock::class) // expect: QCR-C001
        every { Clock.now() } returns NOON
        assertEquals("12:00", Receipt().time())
    }
}
