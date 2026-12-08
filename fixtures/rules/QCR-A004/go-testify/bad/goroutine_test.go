package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNotify(t *testing.T) {
	go func() {
		assert.NoError(t, Notify("o-1")) // expect: QCR-A004
	}()
	_ = require.Equal
}
