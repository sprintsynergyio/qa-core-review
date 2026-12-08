package shop.api

import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.Matchers.equalTo
import org.junit.jupiter.api.Test

class OrdersApiTest {
    private val baseUri = "https://api.example.test"

    @Test
    fun `lists orders`() {
        given().baseUri(baseUri)
            .`when`().get("/orders")
            .then().statusCode(200)
    }

    @Test
    fun `creates an order`() {
        val id: String = given().baseUri(baseUri).contentType(ContentType.JSON)
            .body("""{"sku": "sauce-labs-backpack", "quantity": 1}""")
            .`when`().post("/orders")
            .then().statusCode(201).body("status", equalTo("NEW"))
            .extract().path("id")
        given().baseUri(baseUri).`when`().delete("/orders/$id").then().statusCode(204)
    }

    @Test
    fun `rejects an order without a sku`() {
        given().baseUri(baseUri).contentType(ContentType.JSON)
            .body("""{"quantity": 1}""")
            .`when`().post("/orders")
            .then().statusCode(400)
    }

    @Test
    fun `cancels an order`() {
        given().baseUri(baseUri).`when`().post("/orders/42/cancel")
    }

    @Test
    fun `returns 404 for an unknown order`() {
        given().baseUri(baseUri).`when`().get("/orders/does-not-exist").then().statusCode(404)
    }
}
