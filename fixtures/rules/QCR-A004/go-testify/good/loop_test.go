package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPrices(t *testing.T) {
	list, err := List()
	require.NoError(t, err)
	require.Len(t, list, 6)
	for _, p := range list {
		assert.Positive(t, p.Price)
	}
}
