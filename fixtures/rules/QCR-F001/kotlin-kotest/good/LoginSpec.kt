package shop

import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.shouldBe

class LoginSpec : StringSpec({
    "logs in" {
        Login().submit("standard_user", "secret_sauce").active shouldBe true
    }
    "fails with a wrong password" {
        Login().submit("standard_user", "nope").active shouldBe false
    }
})
