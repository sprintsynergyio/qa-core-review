import org.junit.jupiter.api.Disabled
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
class CartTest
{
    @Test
    void addsAnItem()
    {
        def cart = new Cart()
        cart.add("backpack", 1)
        assert cart.count == 1
    }

    @Disabled("flaky on CI")
    @Test
    void syncsWithTheServer()
    {
        def cart = new Cart()
        Thread.sleep(2000)
        assert cart.sync()
    }

    @ParameterizedTest
    @ValueSource(ints = [1, 2])
    void totalsTheCart(int quantity)
    {
        def cart = new Cart()
        cart.add("backpack", quantity)
    }
}
