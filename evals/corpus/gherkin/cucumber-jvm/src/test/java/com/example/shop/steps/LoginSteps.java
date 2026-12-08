package com.example.shop.steps;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.shop.pages.LoginPage;
import com.example.shop.support.Driver;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import org.openqa.selenium.By;

public class LoginSteps {
    private final LoginPage loginPage = new LoginPage(Driver.get());

    @Given("I am on the login page")
    public void iAmOnTheLoginPage() {
        loginPage.open();
    }

    @Given("I am logged in as {string}")
    public void iAmLoggedInAs(String user) {
        loginPage.open();
        loginPage.logIn(user, "secret_sauce");
    }

    @When("I log in with {string} and {string}")
    public void iLogInWith(String user, String password) {
        loginPage.logIn(user, password);
    }

    @Then("I land on the products page")
    public void iLandOnTheProductsPage() {
        loginPage.assertOnInventory();
    }

    @Then("^the error says \"([^\"]*)\"$")
    public void theErrorSays(String message) {
        assertThat(loginPage.error()).isEqualTo(message);
    }

    @Then("the login button is shown")
    public void theLoginButtonIsShown() {
        Driver.get().findElement(By.id("login-button")).isDisplayed();
    }

    @Then("the page title is {string}")
    public void thePageTitleIs(String title) {
        assertThat(Driver.get().getTitle()).isEqualTo(title);
    }
}
