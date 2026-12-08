package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNotify(t *testing.T) {
	done := make(chan error)
	go func() { done <- Notify("o-1") }()
	require.NoError(t, <-done)
	_ = assert.Equal
}
