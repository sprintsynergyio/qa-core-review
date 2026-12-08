package shop.ui

import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.openqa.selenium.By
import org.openqa.selenium.WebDriver
import org.openqa.selenium.chrome.ChromeDriver
import org.openqa.selenium.support.ui.ExpectedConditions
import org.openqa.selenium.support.ui.WebDriverWait
import java.time.Duration

class LoginUiTest {
    private lateinit var driver: WebDriver

    @BeforeEach
    fun startBrowser() {
        driver = ChromeDriver()
        driver.get("https://www.saucedemo.com")
    }

    @AfterEach
    fun stopBrowser() {
        driver.quit()
    }

    private fun logIn(user: String) {
        driver.findElement(By.id("user-name")).sendKeys(user)
        driver.findElement(By.id("password")).sendKeys("secret_sauce")
        driver.findElement(By.id("login-button")).click()
    }

    @Test
    fun `standard user sees the products`() {
        logIn("standard_user")
        WebDriverWait(driver, Duration.ofSeconds(10)).until(ExpectedConditions.urlContains("inventory.html"))
        assertEquals("Products", driver.findElement(By.className("title")).text)
    }

    @Test
    fun `locked out user sees an error`() {
        logIn("locked_out_user")
        val error = driver.findElement(By.cssSelector("[data-test='error']"))
        assertTrue(error.text.contains("locked out"))
    }

    @Test
    fun `shows the menu button`() {
        logIn("standard_user")
        assertNotNull(driver.findElement(By.id("react-burger-menu-btn")))
    }

    @Test
    fun `opens the about page`() {
        logIn("standard_user")
        driver.findElement(By.xpath("/html/body/div[1]/div/div/div[1]/div[1]/div[1]/div/div[2]/nav/a[2]")).click()
        Thread.sleep(2000)
        assertTrue(driver.currentUrl!!.contains("saucelabs.com"))
    }

    @Test
    fun `logs out`() {
        logIn("standard_user")
        driver.findElement(By.id("react-burger-menu-btn")).click()
        WebDriverWait(driver, Duration.ofSeconds(5)).until(ExpectedConditions.elementToBeClickable(By.id("logout_sidebar_link"))).click()
        assertTrue(driver.findElement(By.id("login-button")).isDisplayed)
    }
}
