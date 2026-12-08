package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class IndexSpec : FunSpec({
    beforeTest {
        Orders().placeAndIndex("backpack")
    }

    test("indexes the order") {
        Search().count("backpack") shouldBe 1
    }
})
