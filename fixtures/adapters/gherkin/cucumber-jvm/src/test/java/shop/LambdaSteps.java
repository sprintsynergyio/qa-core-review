package shop;

import io.cucumber.java8.En;

public class LambdaSteps implements En {
    public LambdaSteps() {
        Given("the shop is open", () -> {
            System.out.println("open");
        });
        When("I wait {int} seconds", (Integer seconds) -> {
            Thread.sleep(seconds * 1000L);
        });
    }
}
