package shop

import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.shouldBe

class LoginSpec : StringSpec({
    "f:logs in" { // expect: QCR-F001
        Login().submit("standard_user", "secret_sauce").active shouldBe true
    }
})
