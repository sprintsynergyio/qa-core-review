package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestApplyCoupon(t *testing.T) { // expect: QCR-A001
	c := NewCart()
	_ = c.ApplyCoupon("SAVE10")
}

var _ = assert.Equal
var _ = require.Equal
