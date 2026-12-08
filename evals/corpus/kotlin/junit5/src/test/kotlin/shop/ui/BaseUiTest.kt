package shop.ui

import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.openqa.selenium.By
import org.openqa.selenium.WebDriver
import org.openqa.selenium.chrome.ChromeDriver

abstract class BaseUiTest {
    protected lateinit var driver: WebDriver

    @BeforeEach
    fun openShop() {
        driver = ChromeDriver()
        driver.get("https://www.saucedemo.com")
        driver.findElement(By.id("user-name")).sendKeys("standard_user")
        driver.findElement(By.id("password")).sendKeys("secret_sauce")
        driver.findElement(By.id("login-button")).click()
    }

    @AfterEach
    fun closeShop() {
        driver.quit()
    }
}
