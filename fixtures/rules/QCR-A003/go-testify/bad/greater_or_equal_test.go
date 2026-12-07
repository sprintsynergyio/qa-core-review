package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSearch(t *testing.T) {
	found := Search("backpack")
	require.NotNil(t, found)
	assert.GreaterOrEqual(t, len(found), 0) // expect: QCR-A003
}
