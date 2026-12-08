package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.assertions.timing.eventually
import kotlin.time.Duration.Companion.seconds

class SyncSpec : FunSpec({
    test("syncs the cart") {
        val cart = Cart()
        cart.sync()
        eventually(3.seconds) { cart.synced shouldBe true }
    }
})
