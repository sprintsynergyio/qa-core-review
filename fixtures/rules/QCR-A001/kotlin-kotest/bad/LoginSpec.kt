package shop

import io.kotest.core.spec.style.StringSpec

class LoginSpec : StringSpec({
    "logs in" { // expect: QCR-A001
        Login().submit("standard_user", "secret_sauce")
    }
})
