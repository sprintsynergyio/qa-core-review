package shop

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.core.spec.style.StringSpec

class LoginSpec : StringSpec({
    "rejects a wrong password" {
        shouldThrow<LoginFailed> { Login().submit("standard_user", "nope") }
    }
})
