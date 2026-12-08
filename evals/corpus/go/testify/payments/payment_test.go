package payments

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

type gatewayMock struct{ mock.Mock }

func (g *gatewayMock) Charge(ctx context.Context, card string, cents int64) (string, error) {
	args := g.Called(ctx, card, cents)
	return args.String(0), args.Error(1)
}

type mailerMock struct{ mock.Mock }

func (m *mailerMock) Send(to, subject string) error {
	return m.Called(to, subject).Error(0)
}

func TestPayChargesTheCard(t *testing.T) {
	gw := new(gatewayMock)
	gw.On("Charge", mock.Anything, "4111111111111111", int64(3239)).Return("ch_1", nil).Once()
	svc := NewService(gw, new(mailerMock))

	receipt, err := svc.Pay(context.Background(), "4111111111111111", 3239)
	require.NoError(t, err)
	assert.Equal(t, "ch_1", receipt.ChargeID)
	assert.Equal(t, int64(3239), receipt.Cents)
	gw.AssertExpectations(t)
}

func TestPayDeclined(t *testing.T) {
	gw := new(gatewayMock)
	gw.On("Charge", mock.Anything, mock.Anything, mock.Anything).Return("", ErrDeclined)
	svc := NewService(gw, new(mailerMock))

	_, err := svc.Pay(context.Background(), "4000000000000002", 3239)
	assert.True(t, errors.Is(err, ErrDeclined))
}

func TestPaySendsReceipt(t *testing.T) {
	gw := new(gatewayMock)
	mailer := new(mailerMock)
	gw.On("Charge", mock.Anything, mock.Anything, mock.Anything).Return("ch_2", nil)
	mailer.On("Send", "standard_user@example.test", "Your receipt").Return(nil)
	svc := NewService(gw, mailer)

	_, _ = svc.Pay(context.Background(), "4111111111111111", 999, WithReceiptTo("standard_user@example.test"))
	mailer.AssertExpectations(t)
}

func TestRefund(t *testing.T) {
	gw := new(gatewayMock)
	gw.On("Refund", mock.Anything, "ch_1").Return(nil)
	svc := NewService(gw, new(mailerMock))

	err := svc.Refund(context.Background(), "ch_1")
	require.NoError(t, err)
	gw.AssertCalled(t, "Refund", mock.Anything, "ch_1")
}

func TestPayRetriesOnTimeout(t *testing.T) {
	gw := new(gatewayMock)
	gw.On("Charge", mock.Anything, mock.Anything, mock.Anything).Return("", context.DeadlineExceeded).Once()
	gw.On("Charge", mock.Anything, mock.Anything, mock.Anything).Return("ch_3", nil).Once()
	svc := NewService(gw, new(mailerMock), WithRetryDelay(10*time.Millisecond))

	receipt, err := svc.Pay(context.Background(), "4111111111111111", 500)
	require.NoError(t, err)
	assert.Equal(t, "ch_3", receipt.ChargeID)
	gw.AssertNumberOfCalls(t, "Charge", 2)
}

func TestPayWaitsForSettlement(t *testing.T) {
	gw := new(gatewayMock)
	gw.On("Charge", mock.Anything, mock.Anything, mock.Anything).Return("ch_4", nil)
	svc := NewService(gw, new(mailerMock))

	receipt, err := svc.Pay(context.Background(), "4111111111111111", 1500)
	require.NoError(t, err)
	assert.Eventually(t, func() bool { return svc.Settled(receipt.ChargeID) }, time.Second, 20*time.Millisecond)
}
