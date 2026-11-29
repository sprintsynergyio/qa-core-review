class Cart:
    def __init__(self):
        self.items = []

    def add(self, sku, price):
        if price < 0:
            raise ValueError("price must not be negative")
        self.items.append({"sku": sku, "price": price})

    def remove(self, sku):
        self.items = [item for item in self.items if item["sku"] != sku]

    def total(self):
        return sum(item["price"] for item in self.items)
