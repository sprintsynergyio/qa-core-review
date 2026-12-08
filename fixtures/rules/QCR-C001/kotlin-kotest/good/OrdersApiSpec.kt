package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.restassured.RestAssured.given

class OrdersApiSpec : FunSpec({
    test("creates an order") {
        val id: String = given().body(order).post("https://api.example.test/orders").then().statusCode(201).extract().path("id")
        given().delete("https://api.example.test/orders/$id").then().statusCode(204)
    }
})
