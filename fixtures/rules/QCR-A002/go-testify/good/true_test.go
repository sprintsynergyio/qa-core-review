package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSummary(t *testing.T) {
	s := NewCart().Summary()
	assert.True(t, s.Empty, "summary of an empty cart")
	require.NotNil(t, s)
}
