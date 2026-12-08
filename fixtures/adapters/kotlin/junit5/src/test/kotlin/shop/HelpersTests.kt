package shop

import com.google.common.truth.Truth.assertThat
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import org.assertj.core.api.BDDAssertions.then
import org.junit.jupiter.api.Test
import org.mockito.BDDMockito.given
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.springframework.boot.test.mock.mockito.MockBean

class HelpersTests {
    @Mock
    lateinit var table: TaxTable

    @Spy
    var rounding = Rounding()

    @MockBean
    lateinit var repository: OrderRepository

    @InjectMocks
    lateinit var prices: Prices

    @Test
    fun `runs every lambda`() = runBlocking {
        given(table.rate("apple")).willReturn(0.2)
        val total = withContext(Dispatchers.IO) { prices.of("apple") }
        coroutineScope { assertThat(total).isEqualTo(1.2) }
        total.also { then(it).isEqualTo(1.2) }
        total.let { then(it).isPositive() }
        run { assertThat(prices.count()).isEqualTo(1) }
        with(prices) { assertThat(count()).isEqualTo(1) }
        retry(3) { assertThat(prices.of("pear")).isEqualTo(0.5) }
        verify(repository, never()).save(any())
    }
}

class PaymentsIT {
    @Test
    fun `pays`() {
        assertThat(Payments().pay(1.0)).isTrue()
    }
}
