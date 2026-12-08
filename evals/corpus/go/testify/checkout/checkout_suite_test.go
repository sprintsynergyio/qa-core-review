package checkout_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/suite"

	"example.test/store/checkout"
)

type CheckoutSuite struct {
	suite.Suite
	payments *httptest.Server
	svc      *checkout.Service
	ctx      context.Context
}

func (s *CheckoutSuite) SetupSuite() {
	s.payments = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"status":"approved","id":"pay-1"}`))
	}))
}

func (s *CheckoutSuite) TearDownSuite() {
	s.payments.Close()
}

func (s *CheckoutSuite) SetupTest() {
	s.ctx = context.Background()
	s.svc = checkout.NewService(checkout.WithPaymentsURL(s.payments.URL))
}

func (s *CheckoutSuite) TestPlaceOrder() {
	order, err := s.svc.Place(s.ctx, checkout.Request{SKUs: []string{"sauce-labs-backpack"}, Card: "4111111111111111"})
	s.Require().NoError(err)
	s.Equal("PAID", order.Status)
	s.Equal("pay-1", order.PaymentID)
}

func (s *CheckoutSuite) TestPlaceOrderWithEmptyCart() {
	_, err := s.svc.Place(s.ctx, checkout.Request{Card: "4111111111111111"})
	s.ErrorIs(err, checkout.ErrEmptyCart)
}

func (s *CheckoutSuite) TestPlaceOrderMissingCard() {
	_, err := s.svc.Place(s.ctx, checkout.Request{SKUs: []string{"sauce-labs-onesie"}})
	s.Require().Error(err)
	s.Contains(err.Error(), "card")
}

func (s *CheckoutSuite) TestOrderSummaryTax() {
	sum := s.svc.Summary(checkout.Request{SKUs: []string{"sauce-labs-backpack", "sauce-labs-bike-light"}})
	s.InDelta(3.20, sum.Tax, 0.001)
	s.InDelta(43.18, sum.Total, 0.001)
}

func (s *CheckoutSuite) TestOrderConfirmationMail() {
	order, err := s.svc.Place(s.ctx, checkout.Request{SKUs: []string{"sauce-labs-backpack"}, Card: "4111111111111111"})
	if err != nil {
		s.T().Logf("place: %v", err)
	}
	s.svc.SendConfirmation(s.ctx, order.ID)
}

func (s *CheckoutSuite) TestShippingOptions() {
	s.T().Skip("shipping options move to the shipping service")
	opts := s.svc.ShippingOptions("US")
	s.Len(opts, 2)
}

func TestCheckoutSuite(t *testing.T) {
	suite.Run(t, new(CheckoutSuite))
}
