package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class LoginTest {
    @Test
    fun `logs in`() {
        val session = Login().submit("standard_user", "secret_sauce")
        assertTrue(session.active)
    }

    @Test // expect: QCR-D001
    fun `logs in`() {
        val session = Login().submit("problem_user", "secret_sauce")
        assertTrue(session.active)
    }
}
