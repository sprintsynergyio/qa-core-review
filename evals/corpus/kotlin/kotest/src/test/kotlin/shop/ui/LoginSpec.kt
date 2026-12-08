package shop.ui

import io.kotest.core.spec.style.BehaviorSpec
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldContain
import org.openqa.selenium.By
import org.openqa.selenium.chrome.ChromeDriver

class LoginSpec : BehaviorSpec({
    val driver = ChromeDriver()

    afterSpec {
        driver.quit()
    }

    given("the login page") {
        driver.get("https://www.saucedemo.com")

        `when`("a standard user logs in") {
            driver.findElement(By.id("user-name")).sendKeys("standard_user")
            driver.findElement(By.id("password")).sendKeys("secret_sauce")
            driver.findElement(By.id("login-button")).click()

            then("the products page is shown") {
                driver.findElement(By.className("title")).text shouldBe "Products"
            }

            then("the cart is empty") {
                driver.findElements(By.className("shopping_cart_badge")).size shouldBe 0
            }
        }

        `when`("a locked out user logs in") {
            driver.findElement(By.id("user-name")).sendKeys("locked_out_user")
            driver.findElement(By.id("password")).sendKeys("secret_sauce")
            driver.findElement(By.id("login-button")).click()

            then("an error is shown") {
                driver.findElement(By.cssSelector("[data-test='error']")).text shouldContain "locked out"
            }
        }
    }

    given("the inventory page") {
        then("the menu can be opened") {
            driver.findElement(By.xpath("//div[@id='page_wrapper']/div/div[1]/div[1]/div[1]/div/div[1]/div/button")).click()
            Thread.sleep(1000)
            driver.findElement(By.id("logout_sidebar_link")).isDisplayed shouldBe true
        }

        then("the products are listed") {
            driver.findElements(By.className("inventory_item")).forEach { println(it.text) }
        }
    }
})
