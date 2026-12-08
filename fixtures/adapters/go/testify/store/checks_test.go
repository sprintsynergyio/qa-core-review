// +build !race

package store

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	req "github.com/stretchr/testify/require"
)

func TestEqualities(t *testing.T) {
	c := NewCart()
	assert.Equal(t, 2, c.Len())
	assert.EqualValues(t, 2, c.Len())
	assert.Exactly(t, int64(2999), c.Total())
	assert.Same(t, c, c.Self())
	assert.JSONEq(t, `{"total":2999}`, c.JSON())
	assert.YAMLEq(t, "total: 2999", c.YAML())
	assert.InDelta(t, 29.99, c.Amount(), 0.001)
	assert.InEpsilon(t, 29.99, c.Amount(), 0.01)
	assert.NotEqual(t, 0, c.Len())
	assert.NotEqualValues(t, 0, c.Len())
	assert.NotSame(t, c, NewCart())
	assert.Equalf(t, 2, c.Size(), "size of %s", "cart")
	assert.Equal(t, 1, 1)
	assert.Equal(t, c.Total(), c.Total())
}

func TestTruthAndNil(t *testing.T) {
	c := NewCart()
	assert.True(t, c.Empty())
	assert.False(t, c.Locked())
	assert.True(t, c.Len() >= 0)
	assert.False(t, c.Len() < 0)
	assert.Nil(t, c.Coupon())
	assert.NotNil(t, c.Items())
	req.NoError(t, c.Save())
	assert.Zero(t, c.Len())
	assert.NotZero(t, c.ID())
	assert.Empty(t, c.Items())
	assert.NotEmpty(t, c.ID())
	assert.Len(t, c.Items(), 0)
	assert.Contains(t, c.Notes(), "gift")
	assert.NotContains(t, c.Notes(), "spam")
	assert.Subset(t, []string{"a", "b"}, []string{"a"})
	assert.ElementsMatch(t, []string{"b", "a"}, c.SKUs())
	assert.Greater(t, c.Total(), int64(0))
	assert.GreaterOrEqual(t, len(c.Items()), 0)
	assert.Less(t, c.Total(), int64(10000))
	assert.LessOrEqual(t, c.Len(), 10)
	assert.Positive(t, c.Total())
	assert.Negative(t, c.Refund())
	assert.IsType(t, &Cart{}, c)
	assert.Implements(t, (*Totaler)(nil), c)
	assert.Regexp(t, `^c-\d+$`, c.ID())
	assert.FileExists(t, c.ExportPath())
	assert.WithinDuration(t, time.Now(), c.Created(), time.Minute)
	assert.Condition(t, func() bool { return c.Len() == 0 })
}

func TestErrors(t *testing.T) {
	c := NewCart()
	err := c.Add("", 1)
	assert.Error(t, err)
	assert.EqualError(t, err, "sku is empty")
	assert.ErrorIs(t, err, ErrSKU)
	assert.ErrorAs(t, err, new(*InputError))
	assert.ErrorContains(t, err, "empty")
	assert.NotErrorIs(t, err, ErrQuantity)
	assert.Panics(t, func() { c.MustAdd("", 1) })
	assert.PanicsWithValue(t, "sku is empty", func() { c.MustAdd("", 1) })
	assert.PanicsWithError(t, "sku is empty", func() { c.MustAdd("", 1) })
	assert.NotPanics(t, func() { c.MustAdd("sauce-labs-backpack", 1) })
	assert.HTTPStatusCode(t, c.Handler, "GET", "/cart", nil, 200)
}

func TestWaitsAndStops(t *testing.T) {
	c := NewCart()
	assert.Eventually(t, func() bool { return c.Synced() }, time.Second, 10*time.Millisecond)
	assert.EventuallyWithT(t, func(collect *assert.CollectT) { assert.True(collect, c.Synced()) }, time.Second, 10*time.Millisecond)
	assert.Never(t, func() bool { return c.Locked() }, 50*time.Millisecond, 10*time.Millisecond)
	if c.Len() > 0 {
		assert.Fail(t, "cart is not empty")
	}
	req.Fail(t, "not built")
	assert.Equal(t, 0, c.Len())
}

func TestObjects(t *testing.T) {
	is := assert.New(t)
	must := req.New(t)
	c := NewCart()
	must.NoError(c.Add("sauce-labs-onesie", 1))
	is.Equal(1, c.Len())
	is.Contains(c.SKUs(), "sauce-labs-onesie")
	assert.FailNow(t, "stop here")
	is.Len(c.SKUs(), 1)
}
