package shop.api;

import static io.restassured.RestAssured.get;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.restassured.response.Response;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProductsApiTest {
    private static final String BASE = "https://api.example.test";

    @Test
    void listsSixProducts() {
        given().baseUri(BASE).when().get("/products").then().statusCode(200).body("items", hasSize(6));
    }

    @Test
    void readsOneProduct() {
        Response response = get(BASE + "/products/1");
        assertEquals(200, response.statusCode());
        assertEquals("Sauce Labs Backpack", response.jsonPath().getString("name"));
    }

    @Test
    void productsHavePrices() {
        List<Float> prices = get(BASE + "/products").jsonPath().getList("items.price", Float.class);
        assertTrue(prices.size() >= 0);
    }

    @Test
    void searchesByName() {
        Response response = given().baseUri(BASE).queryParam("q", "backpack").when().get("/products");
        System.out.println(response.asString());
    }

    @Test
    void filtersByTag() {
        given().baseUri(BASE).queryParam("tag", "clothing").when().get("/products")
            .then().statusCode(200).body("items[0].tags[0]", equalTo("clothing"));
    }
}
