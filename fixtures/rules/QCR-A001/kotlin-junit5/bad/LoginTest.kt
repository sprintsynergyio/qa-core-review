package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

class LoginTest {
    @Test // expect: QCR-A001
    fun `logs in`() = runTest {
        val session = Login().submit("standard_user", "secret_sauce")
        session.refresh()
    }
}
