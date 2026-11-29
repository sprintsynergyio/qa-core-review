package shop.api;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.notNullValue;

import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class OrdersApiTest {
    @BeforeAll
    static void configure() {
        RestAssured.baseURI = "https://api.example.test";
    }

    @Test
    void listsOrders() {
        given().when().get("/orders").then().statusCode(200).body("items.size()", greaterThan(0));
    }

    @Test
    void createsAnOrder() {
        given().contentType(ContentType.JSON).body("{\"sku\": \"backpack\", \"quantity\": 1}")
            .when().post("/orders")
            .then().statusCode(201).body("id", notNullValue()).body("sku", equalTo("backpack"));
    }

    @Test
    void unknownOrderIsNotFound() {
        given().when().get("/orders/does-not-exist").then().statusCode(404);
    }

    @Test
    void readsAnOrder() {
        given().when().get("/orders/1").then().log().all();
    }

    @Test
    void rejectsANegativeQuantity() {
        given().contentType(ContentType.JSON).body("{\"sku\": \"backpack\", \"quantity\": -1}")
            .when().post("/orders")
            .then().statusCode(400).body("error", equalTo("quantity must be positive"));
    }
}
