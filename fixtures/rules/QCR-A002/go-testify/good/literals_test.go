package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAdd(t *testing.T) {
	c := NewCart()
	require.NoError(t, c.Add("sauce-labs-backpack", 1))
	assert.Equal(t, 1, c.Len())
}
