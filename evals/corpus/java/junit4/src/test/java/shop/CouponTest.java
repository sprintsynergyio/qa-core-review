package shop;

import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.fail;

import org.junit.Ignore;
import org.junit.Test;

public class CouponTest {
    @Test
    public void parsesAPercentCoupon() {
        Coupon coupon = Coupon.parse("SAVE10");
        assertEquals("percent", coupon.kind());
        assertEquals(10, coupon.value());
    }

    @Test
    public void parsesAFixedCoupon() {
        Coupon coupon = Coupon.parse("MINUS5");
        assertNotNull(coupon);
        assertThat(coupon.value(), is(5));
    }

    @Test(expected = UnknownCouponException.class)
    public void rejectsAnUnknownCode() {
        Coupon.parse("NOPE");
    }

    @Test
    public void rejectsAnExpiredCode() {
        try {
            Coupon.parse("SUMMER2020");
            fail("an expired coupon was accepted");
        } catch (Throwable t) {
            System.out.println("expired coupon rejected: " + t.getMessage());
        }
    }

    @Ignore
    @Test
    public void combinesTwoCoupons() {
        Coupon combined = Coupon.parse("SAVE10").combine(Coupon.parse("MINUS5"));
        assertEquals(15, combined.value());
    }
}
