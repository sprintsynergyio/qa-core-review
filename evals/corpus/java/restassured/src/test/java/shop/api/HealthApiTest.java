package shop.api;

import static io.restassured.RestAssured.given;
import static io.restassured.RestAssured.when;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.lessThan;

import org.junit.jupiter.api.Test;

class HealthApiTest {
    @Test
    void healthIsUp() {
        when().get("https://api.example.test/health").then().statusCode(200).body("status", equalTo("up"));
    }

    @Test
    void healthEndpointIsUp() {
        when().get("https://api.example.test/health").then().statusCode(200).body("status", equalTo("up"));
    }

    @Test
    void answersFast() {
        when().get("https://api.example.test/health").then().time(lessThan(2000L));
    }

    @Test
    void versionIsReported() {
        given().header("Accept", "application/json").when().get("https://api.example.test/version").then().statusCode(200).body("version", equalTo("1.4.2"));
    }
}
