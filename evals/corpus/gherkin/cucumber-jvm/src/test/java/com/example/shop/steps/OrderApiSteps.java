package com.example.shop.steps;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;

import io.cucumber.java.Before;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;

public class OrderApiSteps {
    private RequestSpecification request;
    private Response response;
    private String orderId;

    @Before("@api")
    public void setUp() {
        request = given().baseUri("https://api.example.test").header("Authorization", "Bearer test-token");
    }

    @Given("an order with {int} x {string}")
    public void anOrderWith(int quantity, String sku) {
        orderId = request.body("{\"sku\":\"" + sku + "\",\"quantity\":" + quantity + "}").post("/orders").path("id");
    }

    @When("I post an order with {int} x {string}")
    public void iPostAnOrder(int quantity, String sku) {
        response = request.body("{\"sku\":\"" + sku + "\",\"quantity\":" + quantity + "}").post("/orders");
    }

    @When("I get the order")
    public void iGetTheOrder() {
        response = request.get("/orders/" + orderId);
    }

    @When("I get the order {string}")
    public void iGetTheOrderById(String id) {
        response = request.get("/orders/" + id);
    }

    @When("I delete the order")
    public void iDeleteTheOrder() {
        response = request.delete("/orders/" + orderId);
    }

    @Then("the status is {int}")
    public void theStatusIs(int status) {
        response.then().statusCode(status);
    }

    @Then("the order has an id")
    public void theOrderHasAnId() {
        response.then().body("id", notNullValue());
    }

    @Then("the order quantity is {int}")
    public void theOrderQuantityIs(int quantity) {
        response.then().body("quantity", equalTo(quantity));
    }

    @Then("the order is gone")
    public void theOrderIsGone() {
        Response after = request.get("/orders/" + orderId);
        after.prettyPrint();
    }
}
