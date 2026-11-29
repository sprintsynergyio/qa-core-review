from shop.gateway import charge


def pay(total, card):
    result = charge(card, round(total * 100))
    if not result["ok"]:
        raise RuntimeError("card declined")
    return {"status": "paid", "reference": result["reference"]}
