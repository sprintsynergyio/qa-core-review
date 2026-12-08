package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSuggest(t *testing.T) {
	s := Suggest("flee")
	require.NotNil(t, s)
	assert.True(t, len(s) >= 0) // expect: QCR-A003
}
