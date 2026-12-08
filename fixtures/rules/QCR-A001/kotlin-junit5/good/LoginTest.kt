package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

class LoginTest {
    @Test
    fun `logs in`() = runTest {
        val session = Login().submit("standard_user", "secret_sauce")
        assertTrue(session.active)
    }

    private fun expectActive(session: Session) {
        assertTrue(session.active)
    }

    @Test
    fun `keeps the session`() {
        val session = Login().submit("standard_user", "secret_sauce")
        session.refresh()
        expectActive(session)
    }
}
