package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestHidden(t *testing.T) {
	if p, ok := Find("sauce-labs-onesie"); ok {
		assert.False(t, p.Visible) // expect: QCR-A004
	}
	_ = require.Equal
}
