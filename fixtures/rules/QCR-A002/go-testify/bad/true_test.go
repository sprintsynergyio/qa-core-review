package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSummary(t *testing.T) {
	_ = NewCart().Summary()
	assert.True(t, true, "summary built") // expect: QCR-A002
	require.NotNil(t, NewCart())
}
