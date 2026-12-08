package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

type repoMock struct{ mock.Mock }

func TestRefund(t *testing.T) {
	repo := new(repoMock)
	repo.On("Refund", "ch_1").Return(nil)
	status := Refund(repo, "ch_1")
	assert.Equal(t, "REFUNDED", status)
	repo.AssertCalled(t, "Refund", "ch_1")
	_ = require.Equal
}
