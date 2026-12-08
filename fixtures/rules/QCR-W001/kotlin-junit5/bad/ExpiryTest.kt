package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking

class ExpiryTest {
    @Test
    fun `expires the session`() = runBlocking {
        val session = Login().submit("standard_user", "secret_sauce")
        delay(1_000) // expect: QCR-W001
        assertTrue(session.expired)
    }
}
