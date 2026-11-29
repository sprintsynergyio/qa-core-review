from shop.fees import total_with_fee


# The mock comes from a fixture in conftest.py. Its fixed reply goes through a variable and is then checked.
def test_fee_is_read(gateway):
    gateway.fee.return_value = 30
    fee = gateway.fee("4111")
    assert fee == 30  # expect: QCR-M001
    assert total_with_fee(1000, gateway) == 1030
