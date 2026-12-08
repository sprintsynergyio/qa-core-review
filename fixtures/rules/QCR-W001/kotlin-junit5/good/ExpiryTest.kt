package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runTest
import kotlin.time.Duration.Companion.minutes

class ExpiryTest {
    @Test
    fun `expires the session`() = runTest {
        val session = Login().submit("standard_user", "secret_sauce")
        delay(30.minutes)
        assertTrue(session.expired)
    }
}
