package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.chrome.ChromeDriver

class BrowserTest {
    @Test
    fun `shows the login page`() {
        val driver = ChromeDriver() // expect: QCR-C001
        driver.get("https://www.saucedemo.com")
        assertEquals("Swag Labs", driver.title)
    }
}
