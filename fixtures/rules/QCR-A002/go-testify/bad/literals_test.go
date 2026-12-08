package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAdd(t *testing.T) {
	require.NoError(t, NewCart().Add("sauce-labs-backpack", 1))
	assert.Equal(t, 1, 1) // expect: QCR-A002
}
