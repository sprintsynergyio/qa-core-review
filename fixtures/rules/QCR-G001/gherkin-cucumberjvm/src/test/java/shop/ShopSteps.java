package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.cucumber.java.PendingException;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;

public class ShopSteps {
    private WebDriver driver;

    @Given("I am on the shop")
    public void iAmOnTheShop() {
        driver.get("https://www.saucedemo.com/");
    }

    @When("I log in as {string}")
    public void iLogInAs(String user) {
        driver.findElement(By.id("user-name")).sendKeys(user);
        driver.findElement(By.id("login-button")).click();
    }

    @When("I add {string} to the cart")
    public void iAddToTheCart(String name) {
        driver.findElement(By.id("add-to-cart-" + name)).click();
    }

    @When("I open the cart")
    public void iOpenTheCart() {
        driver.findElement(By.className("shopping_cart_link")).click();
    }

    @Then("the badge shows {int}")
    public void theBadgeShows(int count) {
        assertEquals(String.valueOf(count), driver.findElement(By.className("shopping_cart_badge")).getText());
    }

    @Then("I see the error {string}")
    public void iSeeTheError(String message) {
        assertEquals(message, driver.findElement(By.cssSelector("[data-test='error']")).getText());
    }

    @Then("the cart lists {string}")
    public void theCartLists(String name) {
        assertTrue(driver.findElement(By.className("cart_list")).getText().contains(name));
    }

    @Then("the products are listed")
    public void theProductsAreListed() {
        System.out.println(driver.findElements(By.className("inventory_item")).size());
    }

    @Then("the order is confirmed")
    public void theOrderIsConfirmed() {
        throw new PendingException();
    }
}
