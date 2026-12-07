package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

type gatewayMock struct{ mock.Mock }

func TestPaySendsReceipt(t *testing.T) {
	mailer := new(gatewayMock)
	mailer.On("Send", "standard_user@example.test", "Your receipt").Return(nil)
	_, _ = Pay(mailer, "4111111111111111", 999)
	mailer.AssertExpectations(t) // expect: QCR-M001
	_ = assert.Equal
	_ = require.Equal
}
