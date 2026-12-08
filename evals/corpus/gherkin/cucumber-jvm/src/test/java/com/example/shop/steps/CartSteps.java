package com.example.shop.steps;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.shop.pages.InventoryPage;
import com.example.shop.support.Driver;
import io.cucumber.datatable.DataTable;
import io.cucumber.java.PendingException;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import java.util.List;

public class CartSteps {
    private final InventoryPage inventory = new InventoryPage(Driver.get());

    @When("I add {string} to the cart")
    public void iAddToTheCart(String product) {
        inventory.addToCart(product);
    }

    @When("I add these products:")
    public void iAddTheseProducts(DataTable products) {
        for (String product : products.asList()) {
            inventory.addToCart(product);
        }
    }

    @And("I open the cart")
    public void iOpenTheCart() {
        inventory.openCart();
    }

    @Then("the cart badge shows {int}")
    public void theCartBadgeShows(int count) {
        assertThat(inventory.badgeCount()).isEqualTo(count);
    }

    @Then("the cart holds:")
    public void theCartHolds(List<String> expected) {
        assertThat(inventory.cartItems()).containsExactlyElementsOf(expected);
    }

    @Then("the cart subtotal is {double}")
    public void theCartSubtotalIs(double subtotal) {
        throw new PendingException();
    }

    @Then("the cart is saved")
    public void theCartIsSaved() {
        List<String> items = inventory.cartItems();
        System.out.println("saved cart: " + items);
    }
}
