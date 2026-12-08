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
	Refund(repo, "ch_1")
	repo.AssertCalled(t, "Refund", "ch_1") // expect: QCR-M001
	_ = assert.Equal
	_ = require.Equal
}
