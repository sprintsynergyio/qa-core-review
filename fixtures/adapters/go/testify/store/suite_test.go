package store

import (
	"net/http/httptest"
	"os"
	"testing"

	gomockv1 "github.com/golang/mock/gomock"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
	"go.uber.org/mock/gomock"
)

type paymentsMock struct{ mock.Mock }

func (p *paymentsMock) Charge(card string, cents int64) (string, error) {
	args := p.Called(card, cents)
	return args.String(0), args.Error(1)
}

type CheckoutSuite struct {
	suite.Suite
	api  *httptest.Server
	pay  *paymentsMock
	cart *Cart
}

func (s *CheckoutSuite) SetupSuite() {
	s.api = httptest.NewServer(Router())
}

func (s *CheckoutSuite) TearDownSuite() {
	s.api.Close()
}

func (s *CheckoutSuite) SetupTest() {
	s.pay = new(paymentsMock)
	s.cart = NewCart()
	os.Setenv("STORE_API", s.api.URL)
}

func (s *CheckoutSuite) TearDownTest() {
	os.Unsetenv("STORE_API")
}

func (s *CheckoutSuite) SetupSubTest()                         {}
func (s *CheckoutSuite) TearDownSubTest()                      {}
func (s *CheckoutSuite) BeforeTest(suiteName, testName string) {}
func (s *CheckoutSuite) AfterTest(suiteName, testName string)  {}

func (s *CheckoutSuite) TestPay() {
	s.pay.On("Charge", "4111111111111111", int64(2999)).Return("ch_1", nil).Once()
	s.pay.On("Refund", "ch_0").Return(nil).Maybe()
	receipt, err := Pay(s.pay, s.cart)
	s.Require().NoError(err)
	s.Equal("ch_1", receipt.ChargeID)
	s.Assert().Equal(int64(2999), receipt.Cents)
	s.pay.AssertExpectations(s.T())
	s.pay.AssertCalled(s.T(), "Charge", "4111111111111111", int64(2999))
	s.pay.AssertNotCalled(s.T(), "Refund", "ch_0")
	s.pay.AssertNumberOfCalls(s.T(), "Charge", 1)
	mock.AssertExpectationsForObjects(s.T(), s.pay)
}

func (s *CheckoutSuite) TestNotifies() {
	ctrl := gomock.NewController(s.T())
	mailer := NewMockMailer(ctrl)
	mailer.EXPECT().Send("standard_user@example.test", gomock.Any()).Return(nil)
	mailer.EXPECT().Queue(gomock.Any()).Do(func(string) {}).AnyTimes()
	mailer.EXPECT().Flush().DoAndReturn(func() error { return nil })
	mailer.EXPECT().Retry().Run(func() {}).RunAndReturn(func() error { return nil }).AnyTimes()
	s.Run("sends a receipt", func() {
		s.NoError(Notify(mailer, s.cart))
	})
}

func (s *CheckoutSuite) TestLegacyMock() {
	ctrl := gomockv1.NewController(s.T())
	defer ctrl.Finish()
	s.T().Skip("the old mailer is gone")
}

func (s *CheckoutSuite) TestNothing() {
	_ = Pay(s.pay, s.cart)
}

func TestCheckoutSuite(t *testing.T) {
	suite.Run(t, new(CheckoutSuite))
}
