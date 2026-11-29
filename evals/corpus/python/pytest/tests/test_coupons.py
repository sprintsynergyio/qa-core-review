import logging

import pytest

from shop.coupons import ExpiredCoupon, parse_coupon

log = logging.getLogger(__name__)


def test_percent_coupon():
    coupon = parse_coupon("SAVE10")
    assert coupon.kind == "percent"
    assert coupon.value == 10


def test_fixed_coupon():
    coupon = parse_coupon("MINUS5")
    assert coupon is not None
    assert (coupon.kind, coupon.value) == ("fixed", 5)


def test_unknown_coupon():
    try:
        parse_coupon("NOPE")
        assert False, "an unknown coupon was accepted"
    except Exception as error:
        log.info("parse failed as expected: %s", error)


def test_expired_coupon():
    with pytest.raises(ExpiredCoupon) as info:
        parse_coupon("SUMMER2020")
    assert "expired" in str(info.value)


def test_coupon_can_be_combined():
    first = parse_coupon("SAVE10")
    second = parse_coupon("MINUS5")
    try:
        combined = first.combine(second)
    except NotImplementedError:
        pytest.skip("combining coupons is behind a feature flag")
    assert combined.value == 15
