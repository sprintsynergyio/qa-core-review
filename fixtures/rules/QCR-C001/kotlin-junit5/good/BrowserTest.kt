package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.chrome.ChromeDriver
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach

class BrowserTest {
    private lateinit var driver: ChromeDriver

    @BeforeEach
    fun start() {
        driver = ChromeDriver()
    }

    @AfterEach
    fun stop() {
        driver.quit()
    }

    @Test
    fun `shows the login page`() {
        driver.get("https://www.saucedemo.com")
        assertEquals("Swag Labs", driver.title)
    }
}
