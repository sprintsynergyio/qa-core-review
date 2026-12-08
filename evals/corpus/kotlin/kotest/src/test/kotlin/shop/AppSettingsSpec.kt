package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.collections.shouldNotBeEmpty
import io.kotest.matchers.shouldBe

class AppSettingsSpec : FunSpec({
    beforeTest {
        System.setProperty("shop.region", "eu")
    }

    afterTest {
        System.clearProperty("shop.region")
    }

    test("reads the region") {
        AppSettings.load().region shouldBe "eu"
    }

    test("reads the currency") {
        System.setProperty("shop.currency", "EUR")
        AppSettings.load().currency shouldBe "EUR"
    }

    test("falls back to the default currency") {
        AppSettings.load().currency shouldBe "USD"
    }

    test("reloads after a change") {
        val settings = AppSettings.load()
        settings.reload()
        Thread.sleep(500)
        settings.region shouldBe "eu"
    }

    test("loads the feature flags").config(enabledIf = { System.getenv("FLAGS_URL") != null }) {
        AppSettings.load().flags.shouldNotBeEmpty()
    }
})
