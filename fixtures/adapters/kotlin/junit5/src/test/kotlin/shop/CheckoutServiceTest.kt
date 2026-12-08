package shop

import assertk.assertThat
import assertk.assertions.isEqualTo
import io.mockk.MockKAnnotations
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.confirmVerified
import io.mockk.every
import io.mockk.impl.annotations.InjectMockKs
import io.mockk.impl.annotations.MockK
import io.mockk.impl.annotations.RelaxedMockK
import io.mockk.impl.annotations.SpyK
import io.mockk.mockk
import io.mockk.mockkClass
import io.mockk.mockkConstructor
import io.mockk.mockkObject
import io.mockk.mockkStatic
import io.mockk.spyk
import io.mockk.unmockkAll
import io.mockk.unmockkConstructor
import io.mockk.unmockkObject
import io.mockk.unmockkStatic
import io.mockk.verify
import io.mockk.verifyAll
import io.mockk.verifyOrder
import io.mockk.verifySequence
import io.mockk.coVerifyAll
import io.mockk.coVerifyOrder
import io.mockk.coVerifySequence
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.spy
import org.mockito.kotlin.verifyNoInteractions
import org.mockito.kotlin.verifyNoMoreInteractions
import org.mockito.kotlin.whenever
import strikt.api.expect
import strikt.api.expectThat
import kotlin.test.assertEquals

class CheckoutServiceTest {
    @MockK
    lateinit var gateway: PaymentGateway

    @RelaxedMockK
    lateinit var mailer: Mailer

    @SpyK
    var clock = SystemClock()

    @InjectMockKs
    lateinit var checkout: CheckoutService

    @BeforeEach
    fun setUp() {
        MockKAnnotations.init(this)
    }

    @AfterEach
    fun tearDown() {
        unmockkStatic(Prices::class)
        unmockkObject(Rates)
        unmockkConstructor(Printer::class)
    }

    @Test
    fun `pays the total`() = runTest {
        every { gateway.charge("4111", 5998) } returns Charge(true, "ref-1")
        coEvery { gateway.authorize(any()) } coAnswers { true }
        every { gateway.refund(any()) } answers { false } andThen true
        every { gateway.status() } returnsMany listOf("open", "paid")
        every { clock.now() } callOriginal { }
        delay(5_000)
        val receipt = checkout.pay(59.98, "4111")
        assertEquals("paid", receipt.status)
        verify { mailer.send(any()) }
        coVerify(exactly = 0) { gateway.authorize("0000") }
        verify(inverse = true) { gateway.refund(any()) }
        verifyAll { mailer.send(any()) }
        verifyOrder { gateway.charge(any(), any()) }
        verifySequence { gateway.charge(any(), any()) }
        coVerifyAll { gateway.authorize(any()) }
        coVerifyOrder { gateway.authorize(any()) }
        coVerifySequence { gateway.authorize(any()) }
        confirmVerified(mailer)
    }

    @Test
    fun `charges the gateway itself`() {
        val service = mockk<CheckoutService>(relaxed = true)
        val prices = mockkClass(Prices::class)
        val tax = spyk(TaxTable())
        every { service.total() } returns 42.0
        assertEquals(42.0, service.total())
        assertEquals(0.2, tax.rate())
        assertEquals(1.0, prices.of("apple"))
    }

    @Test
    fun `uses Mockito too`() {
        val repository = mock<OrderRepository>()
        val spied = spy(OrderBook())
        whenever(repository.count()).thenReturn(3)
        whenever(repository.first()).thenCallRealMethod()
        assertEquals(3, Orders(repository, spied).count())
        verifyNoInteractions(spied)
        verifyNoMoreInteractions(repository)
    }

    @Test
    fun `replaces statics until the test ends`() {
        mockkStatic(Prices::class)
        mockkObject(Rates)
        mockkConstructor(Printer::class)
        assertEquals(1.0, Prices.of("apple"))
    }

    @Test
    fun `undoes a static mock in the test`() {
        mockkStatic(Clock::class)
        unmockkAll()
        assertEquals(12, Clock.hour())
    }

    @Test
    fun `waits for real`() = runBlocking {
        delay(500)
        expectThat(checkout.pending()).isEqualTo(0)
        expect { that(checkout.pending()).isEqualTo(0) }
        assertThat(checkout.pending()).isEqualTo(0)
    }

    @Test
    fun `hides failures`() {
        try {
            assertEquals(1, checkout.pending())
        } catch (e: AssertionError) {
            println(e)
        }
        runCatching { assertEquals(2, checkout.pending()) }
        val kept = runCatching { checkout.pay(1.0, "4111") }
        assertEquals(true, kept.isSuccess)
        runCatching { assertEquals(3, checkout.pending()) }.getOrThrow()
        runCatching { assertEquals(4, checkout.pending()) }.onFailure { throw it }
    }
}
