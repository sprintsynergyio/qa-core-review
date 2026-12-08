package shop

import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.shouldBe

class LoginSpec : DescribeSpec({
    describe("login") { // expect: QCR-N001
        it("logs in the standard user") { Login().submit("standard_user", "secret_sauce").active shouldBe true }
        it("logs in the visual user") { Login().submit("visual_user", "secret_sauce").active shouldBe true }
    }
})
