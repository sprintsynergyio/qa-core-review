package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockkStatic
import io.mockk.unmockkAll
import org.junit.jupiter.api.AfterEach

class ReceiptTest {
    @AfterEach
    fun undoMocks() {
        unmockkAll()
    }

    @Test
    fun `stamps the receipt`() {
        mockkStatic(Clock::class)
        every { Clock.now() } returns NOON
        assertEquals("12:00", Receipt().time("en"))
    }
}
