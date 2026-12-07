package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestHidden(t *testing.T) {
	p, ok := Find("sauce-labs-onesie")
	require.True(t, ok)
	assert.False(t, p.Visible)
}
