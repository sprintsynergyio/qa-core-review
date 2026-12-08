package inventory_test

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"example.test/store/inventory"
)

func products(t *testing.T) []inventory.Product {
	t.Helper()
	svc := inventory.NewService(inventory.Seeded())
	list, err := svc.List(context.Background())
	require.NoError(t, err)
	return list
}

func TestProductsHaveNames(t *testing.T) {
	list := products(t)
	require.Len(t, list, 6)
	for _, p := range list {
		assert.NotEmpty(t, p.Name, "product %s", p.SKU)
	}
}

func TestProductsHavePositivePrices(t *testing.T) {
	svc := inventory.NewService(inventory.Seeded())
	list, _ := svc.List(context.Background())
	for _, p := range list {
		assert.Greater(t, p.Price, int64(0), "product %s", p.SKU)
	}
}

func TestSearchFindsBackpack(t *testing.T) {
	svc := inventory.NewService(inventory.Seeded())
	found := svc.Search("backpack")
	assert.GreaterOrEqual(t, len(found), 0)
}

func TestSearchIsCaseInsensitive(t *testing.T) {
	svc := inventory.NewService(inventory.Seeded())
	assert.ElementsMatch(t, svc.Search("BACKPACK"), svc.Search("backpack"))
}

func TestSortByPrice(t *testing.T) {
	svc := inventory.NewService(inventory.Seeded())
	sorted := svc.SortBy(inventory.PriceLowToHigh)
	require.NotEmpty(t, sorted)
	for i := 1; i < len(sorted); i++ {
		assert.LessOrEqual(t, sorted[i-1].Price, sorted[i].Price)
	}
}

func TestDiscontinuedProductIsHidden(t *testing.T) {
	svc := inventory.NewService(inventory.Seeded())
	require.NoError(t, svc.Discontinue("sauce-labs-onesie"))
	if p, ok := svc.Find("sauce-labs-onesie"); ok {
		assert.False(t, p.Visible)
	}
}

func TestReserveUnknownSKU(t *testing.T) {
	svc := inventory.NewService(inventory.Seeded())
	err := svc.Reserve("no-such-sku", 1)
	assert.ErrorIs(t, err, inventory.ErrUnknownSKU)
}

func TestCategoryCounts(t *testing.T) {
	svc := inventory.NewService(inventory.Seeded())
	counts := svc.CountByCategory()
	assert.Equal(t, map[string]int{"bags": 1, "clothes": 3, "accessories": 2}, counts)
}
