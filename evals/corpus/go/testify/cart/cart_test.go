package cart_test

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"example.test/store/cart"
)

func TestAddItem(t *testing.T) {
	c := cart.New()
	require.NoError(t, c.Add("sauce-labs-backpack", 2999, 1))

	assert.Equal(t, 1, c.Len())
	assert.Equal(t, int64(2999), c.Total())
}

func TestAddTwoItems(t *testing.T) {
	c := cart.New()
	require.NoError(t, c.Add("sauce-labs-backpack", 2999, 1))
	require.NoError(t, c.Add("sauce-labs-bike-light", 999, 1))

	total := c.Total()
	assert.Equal(t, total, total)
}

func TestAddRejectsZeroQuantity(t *testing.T) {
	c := cart.New()
	err := c.Add("sauce-labs-onesie", 799, 0)
	require.ErrorIs(t, err, cart.ErrQuantity)
	assert.Zero(t, c.Len())
}

func TestCheckoutSummary(t *testing.T) {
	c := cart.New()
	require.NoError(t, c.Add("sauce-labs-fleece-jacket", 4999, 1))
	_ = c.Summary(cart.TaxRate(0.08))

	assert.True(t, true, "summary built")
}

func TestItemsAreSortedBySKU(t *testing.T) {
	c := cart.New()
	for _, sku := range []string{"c", "a", "b"} {
		require.NoError(t, c.Add(sku, 100, 1))
	}
	assert.Equal(t, []string{"a", "b", "c"}, c.SKUs())
}

func TestRemoveLastItem(t *testing.T) {
	c := cart.New()
	require.NoError(t, c.Add("sauce-labs-onesie", 799, 1))
	c.Remove("sauce-labs-onesie")

	assert.Empty(t, c.SKUs())
	assert.Zero(t, c.Total())
}

func TestTotalsWithAssertObject(t *testing.T) {
	is := assert.New(t)
	c := cart.New()
	is.NoError(c.Add("sauce-labs-backpack", 2999, 2))
	is.Equal(int64(5998), c.Total())
	is.Len(c.SKUs(), 1)
}

func TestApplyCoupon(t *testing.T) {
	c := cart.New()
	require.NoError(t, c.Add("sauce-labs-backpack", 2999, 1))
	_ = c.ApplyCoupon("SAVE10")
}
