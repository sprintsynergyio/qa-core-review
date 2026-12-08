package shop

import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.shouldBe

class LoginSpec : DescribeSpec({
    describe("login") {
        it("logs in the standard user") { Login().submit("standard_user", "secret_sauce").active shouldBe true }
        it("rejects a locked out user") { Login().submit("locked_out_user", "secret_sauce").active shouldBe false }
    }
})
