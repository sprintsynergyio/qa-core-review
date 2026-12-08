package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestLock(t *testing.T) {
	require.Fail(t, "lock is not built")
	assert.True(t, Lock("u-1")) // expect: QCR-A003
}
