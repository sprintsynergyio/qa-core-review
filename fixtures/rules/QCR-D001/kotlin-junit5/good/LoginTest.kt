package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class LoginTest {
    @Test
    fun `logs in`() {
        val session = Login().submit("performance_glitch_user", "secret_sauce")
        assertTrue(session.active)
    }

    @Test
    fun `logs in with the visual user`() {
        val session = Login().submit("visual_user", "secret_sauce")
        assertTrue(session.active)
    }
}
