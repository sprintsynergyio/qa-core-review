package orders;

import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;

public class OrderSteps {
    @When("I post an order")
    public void iPostAnOrder() {
        System.out.println("post");
    }

    @Then("the order is created")
    public void theOrderIsCreated() {
        System.out.println("created");
    }
}
