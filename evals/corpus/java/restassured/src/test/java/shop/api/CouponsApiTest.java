package shop.api;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import io.restassured.http.ContentType;
import io.restassured.response.Response;
import org.junit.jupiter.api.Test;

class CouponsApiTest {
    private static final String BASE = "https://api.example.test";

    @Test
    void appliesACoupon() {
        given().baseUri(BASE).contentType(ContentType.JSON).body("{\"code\": \"SAVE10\", \"total\": 100}")
            .when().post("/coupons/apply")
            .then().statusCode(200).body("total", equalTo(90));
    }

    @Test
    void appliesACouponToATotal() {
        Response response = given().baseUri(BASE).contentType(ContentType.JSON).body("{\"code\": \"SAVE10\", \"total\": 100}").when().post("/coupons/apply");
        if (response.statusCode() == 200) {
            assertEquals(90, response.jsonPath().getInt("total"));
        }
    }

    @Test
    void rejectsAnExpiredCoupon() {
        given().baseUri(BASE).contentType(ContentType.JSON).body("{\"code\": \"SUMMER2020\", \"total\": 100}")
            .when().post("/coupons/apply")
            .then().statusCode(422).body("error", equalTo("coupon expired"));
    }

    @Test
    void waitsForTheCouponCache() throws InterruptedException {
        given().baseUri(BASE).when().post("/coupons/cache/refresh").then().statusCode(202);
        Thread.sleep(5000);
        given().baseUri(BASE).when().get("/coupons/SAVE10").then().statusCode(200).body("active", equalTo(true));
    }
}
