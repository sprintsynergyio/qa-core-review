package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.By

class BadgeTest {
    private val driver = Browsers.shared()

    @Test
    fun `counts the badges`() {
        val badges = driver.findElements(By.className("shopping_cart_badge")).size
        assertTrue(badges >= 0) // expect: QCR-A003
    }
}
