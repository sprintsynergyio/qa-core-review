package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.collections.shouldHaveSize

class CartSpec : FunSpec({
    test("adds two items") {
        Cart().add("apple").add("pear").items shouldHaveSize 2
    }
})
