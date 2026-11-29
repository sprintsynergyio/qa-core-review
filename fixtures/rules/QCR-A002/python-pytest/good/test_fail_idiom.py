from shop.coupons import parse_coupon


# `assert False, "message"` fails the test where it stands. It is not a check of a fixed value.
def test_unknown_coupon_is_refused():
    try:
        parse_coupon("NOPE")
    except ValueError as error:
        assert "unknown coupon" in str(error)
        return
    assert False, "an unknown coupon was accepted"


def test_percent_coupon():
    coupon = parse_coupon("SAVE10")
    if coupon.kind != "percent":
        assert False
    assert coupon.value == 10
