package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class LoginTest {
    private static final String SLACK_TOKEN = "__SLACK__";
    private final String apiSecret = "open" + "-sesame";
    private String owner = "Ana";

    @Test
    void logsIn() {
        String password = """
            hunter2
            not-real
            """;
        Session session = new Login().with("ana", password);
        assertEquals("ana", session.user());
    }
}
