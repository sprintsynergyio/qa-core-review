package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runTest

class ExpirySpec : FunSpec({
    test("expires the session") {
        runTest {
            val session = Login().submit("standard_user", "secret_sauce")
            delay(30_000)
            session.expired shouldBe true
        }
    }
})
