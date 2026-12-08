package shop

import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Disabled
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.condition.DisabledOnOs
import org.junit.jupiter.api.condition.OS
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

class OrderRepositoryTest {
    private lateinit var db: TestDatabase
    private lateinit var repository: OrderRepository

    @BeforeEach
    fun openDatabase() {
        db = TestDatabase.inMemory()
        repository = OrderRepository(db)
    }

    @AfterEach
    fun closeDatabase() {
        db.close()
    }

    @Test
    fun `saves and loads an order`() = runTest {
        val id = repository.save(Order(customer = "ana", total = 59.98))
        val loaded = repository.find(id)
        assertNotNull(loaded)
        assertEquals(59.98, loaded.total)
    }

    @Test
    fun `retries a write after a timeout`() = runTest {
        db.failNextWrites(1)
        delay(5_000)
        val id = repository.save(Order(customer = "ben", total = 10.0))
        assertNotNull(repository.find(id))
    }

    @Test
    fun `expires old carts`() = runBlocking {
        repository.save(Order(customer = "cy", total = 5.0, ttlMillis = 200))
        delay(1_000)
        assertNull(repository.findByCustomer("cy"))
    }

    @Test
    fun `reads the archive setting`() {
        System.setProperty("orders.archive", "true")
        val archived = repository.archiveOld()
        assertEquals(0, archived)
    }

    @Test
    fun `waits for the search index`() {
        repository.save(Order(customer = "dee", total = 3.0))
        Thread.sleep(1500)
        assertEquals(1, repository.countByCustomer("dee"))
    }

    @Disabled("needs the reporting database")
    @Test
    fun `builds the monthly report`() {
        assertEquals(12, repository.monthlyReport(2026).size)
    }

    @DisabledOnOs(OS.WINDOWS, disabledReason = "file locks on Windows CI")
    @Test
    fun `exports orders to a file`() {
        val file = repository.exportCsv()
        assertEquals("orders.csv", file.name)
    }
}
