package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds

class SyncSpec : FunSpec({
    test("syncs the cart") {
        Cart().sync()
        delay(3.seconds) // expect: QCR-W001
        Cart().synced shouldBe true
    }
})
