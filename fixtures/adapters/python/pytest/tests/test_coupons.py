from shop.coupons import parse_coupon


def test_unknown_coupon_is_refused():
    try:
        parse_coupon("NOPE")
    except ValueError:
        return
    assert False, "an unknown coupon was accepted"


def test_percent_coupon(gateway):
    gateway.fee.return_value = 30
    coupon = parse_coupon("SAVE10")
    if coupon.kind != "percent":
        assert False
    fee = gateway.fee("4111")
    assert coupon.value == 10
    assert fee == 30
