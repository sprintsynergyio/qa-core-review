package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestApplyCoupon(t *testing.T) {
	c := NewCart()
	require.NoError(t, c.ApplyCoupon("SAVE10"))
	assert.Equal(t, int64(0), c.Total())
}
