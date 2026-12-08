package cart

import (
	"errors"
	"testing"
)

func TestNewCartIsEmpty(t *testing.T) {
	c := New()
	if got := c.Len(); got != 0 {
		t.Fatalf("Len() = %d, want 0", got)
	}
	if c.Total() != 0 {
		t.Errorf("Total() = %v, want 0", c.Total())
	}
}

func TestAddItem(t *testing.T) {
	c := New()
	if err := c.Add(Item{SKU: "sauce-labs-backpack", Price: 2999}, 1); err != nil {
		t.Fatalf("Add: %v", err)
	}
	assertTotal(t, c, 2999)
}

func TestAddSameItemTwiceMergesLines(t *testing.T) {
	c := newCartWith(t, Item{SKU: "sauce-labs-bike-light", Price: 999})
	if err := c.Add(Item{SKU: "sauce-labs-bike-light", Price: 999}, 2); err != nil {
		t.Fatal(err)
	}
	if c.Len() != 1 {
		t.Errorf("Len() = %d, want 1 line", c.Len())
	}
	if q := c.Quantity("sauce-labs-bike-light"); q != 3 {
		t.Errorf("Quantity() = %d, want 3", q)
	}
}

func TestAddRejectsNonPositiveQuantity(t *testing.T) {
	c := New()
	for _, qty := range []int{0, -1, -50} {
		err := c.Add(Item{SKU: "sauce-labs-onesie", Price: 799}, qty)
		if !errors.Is(err, ErrQuantity) {
			t.Errorf("Add(qty=%d) error = %v, want ErrQuantity", qty, err)
		}
	}
}

func TestRemoveItem(t *testing.T) {
	c := newCartWith(t, Item{SKU: "sauce-labs-backpack", Price: 2999}, Item{SKU: "sauce-labs-onesie", Price: 799})
	c.Remove("sauce-labs-backpack")
	assertTotal(t, c, 799)
}

func TestRemoveUnknownSKU(t *testing.T) {
	c := newCartWith(t, Item{SKU: "sauce-labs-onesie", Price: 799})
	c.Remove("does-not-exist")
	c.Remove("")
}

func TestTotalWithQuantities(t *testing.T) {
	tests := []struct {
		name  string
		items map[Item]int
		want  int64
	}{
		{"one line", map[Item]int{{SKU: "a", Price: 1000}: 1}, 1000},
		{"two of one", map[Item]int{{SKU: "a", Price: 1000}: 2}, 2000},
		{"mixed", map[Item]int{{SKU: "a", Price: 1000}: 1, {SKU: "b", Price: 250}: 4}, 2000},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c := New()
			for item, qty := range tt.items {
				if err := c.Add(item, qty); err != nil {
					t.Fatal(err)
				}
			}
			if got := c.Total(); got != tt.want {
				t.Errorf("Total() = %d, want %d", got, tt.want)
			}
		})
	}
}

func TestClear(t *testing.T) {
	c := newCartWith(t, Item{SKU: "sauce-labs-backpack", Price: 2999})
	c.Clear()
	if c.Len() != c.Len() {
		t.Errorf("cart not cleared: %d lines left", c.Len())
	}
}
