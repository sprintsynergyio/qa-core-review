package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;

import io.cucumber.java.PendingException;
import io.cucumber.java.en.And;
import io.cucumber.java.en.But;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import java.math.BigDecimal;
import java.math.BigInteger;

public class OrderSteps {
    private final Orders orders = new Orders();

    @Given("an order of {int} x {byte} x {short} x {long} x {biginteger}")
    public void anOrder(int a, byte b, short c, long d, BigInteger e) {
        orders.create(a);
    }

    @When("^I pay (\\d+) euros$")
    public void iPay(int euros) {
        orders.pay(euros);
    }

    @Then("the total is {double} or {bigdecimal}")
    public void theTotalIs(double total, BigDecimal exact) {
        assertEquals(total, orders.total());
    }

    @And("the receipt is sent")
    public void theReceiptIsSent() {
        orders.checkReceipt();
    }

    @But("no refund is made")
    public void noRefund() {
        throw new PendingException();
    }
}
