package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestLock(t *testing.T) {
	if !Supported() {
		require.Fail(t, "lock is not supported here")
	}
	assert.True(t, Lock("u-1"))
}
