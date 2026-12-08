package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.restassured.RestAssured.given

class OrdersApiSpec : FunSpec({
    test("creates an order") {
        given().body(order).post("https://api.example.test/orders").then().statusCode(201) // expect: QCR-C001
        given().get("https://api.example.test/orders").then().statusCode(200)
    }
})
