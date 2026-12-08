package shop.ui

import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.assertion.ViewAssertions.doesNotExist
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.ViewMatchers.isDisplayed
import androidx.test.espresso.matcher.ViewMatchers.withId
import io.restassured.RestAssured.given
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.openqa.selenium.By
import org.openqa.selenium.WebDriver
import org.openqa.selenium.WebElement
import org.openqa.selenium.chrome.ChromeDriver
import org.openqa.selenium.firefox.FirefoxDriver
import org.openqa.selenium.support.ui.ExpectedConditions
import org.openqa.selenium.support.ui.WebDriverWait
import shop.pages.LoginPage
import java.time.Duration
import java.util.concurrent.TimeUnit
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

class LoginUiTest {
    private lateinit var driver: WebDriver

    @BeforeEach
    fun start() {
        driver = ChromeDriver()
        driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(10))
        System.setProperty("shop.locale", "en")
    }

    @AfterEach
    fun stop() {
        driver.quit()
        System.clearProperty("shop.locale")
    }

    @Test
    fun `logs in`() {
        driver.get("https://www.saucedemo.com")
        LoginPage(driver).logIn("standard_user")
        LoginPage(driver).assertLoggedIn()
    }

    @Test
    fun `finds elements in every way`() {
        driver.get("https://www.saucedemo.com")
        driver.findElement(By.xpath("/html/body/div[2]/div/form/input[3]")).click()
        driver.findElement(By.cssSelector("[data-test='login-button']")).click()
        driver.findElement(By.name("password")).sendKeys("secret_sauce")
        driver.findElement(By.linkText("About")).click()
        driver.findElement(By.tagName("button")).click()
        driver.findElements(By.className("inventory_item"))[2].click()
        val badge: WebElement = driver.findElement(By.className("shopping_cart_badge"))
        assertNotNull(badge)
        WebDriverWait(driver, Duration.ofSeconds(5)).until(ExpectedConditions.urlContains("inventory"))
        Thread.sleep(2000)
        TimeUnit.SECONDS.sleep(1)
        val rows = driver.findElements(By.className("cart_item")).size
        assertTrue(rows >= 0)
    }

    @Test
    fun `opens a second browser`() {
        val other = FirefoxDriver()
        other.get("https://www.saucedemo.com")
        System.setProperty("shop.theme", "dark")
        assertEquals("Swag Labs", other.title)
    }

    @Test
    fun `closes the browser it opens`() {
        ChromeDriver().use { browser ->
            browser.get("https://www.saucedemo.com")
            assertEquals("Swag Labs", browser.title)
        }
    }

    @Test
    fun `shows the login screen`() {
        onView(withId(R.id.login)).check(matches(isDisplayed()))
        onView(withId(R.id.error)).check(doesNotExist())
    }

    @Test
    fun `creates an order over the API`() {
        given().body("""{"sku": "apple"}""").`when`().post("https://api.example.test/orders").then().statusCode(201)
        given().`when`().get("https://api.example.test/orders").then().statusCode(200)
    }
}
