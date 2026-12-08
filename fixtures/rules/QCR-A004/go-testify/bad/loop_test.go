package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPrices(t *testing.T) {
	list, _ := List()
	for _, p := range list {
		assert.Positive(t, p.Price) // expect: QCR-A004
	}
	_ = require.Equal
}
