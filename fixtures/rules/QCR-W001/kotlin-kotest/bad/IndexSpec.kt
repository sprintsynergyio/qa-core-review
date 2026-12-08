package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import kotlinx.coroutines.delay

class IndexSpec : FunSpec({
    beforeTest {
        Orders().place("backpack")
        delay(500) // expect: QCR-W001
    }

    test("indexes the order") {
        Search().count("backpack") shouldBe 1
    }
})
