package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSearch(t *testing.T) {
	found := Search("backpack")
	require.NotNil(t, found)
	assert.Len(t, found, 1)
}
