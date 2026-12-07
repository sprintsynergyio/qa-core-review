package orders_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/stretchr/testify/suite"

	"example.test/store/orders"
)

type OrdersAPISuite struct {
	suite.Suite
	api    *httptest.Server
	client *orders.Client
}

func (s *OrdersAPISuite) SetupTest() {
	s.api = httptest.NewServer(orders.NewRouter(orders.NewMemoryStore()))
	s.client = orders.NewClient(s.api.URL)
}

func (s *OrdersAPISuite) TestCreateReturns201() {
	resp, err := s.client.Raw(http.MethodPost, "/orders", `{"skus":["sauce-labs-backpack"]}`)
	s.Require().NoError(err)
	defer resp.Body.Close()
	s.Equal(http.StatusCreated, resp.StatusCode)
}

func (s *OrdersAPISuite) TestCreateWithoutItemsReturns400() {
	resp, err := s.client.Raw(http.MethodPost, "/orders", `{"skus":[]}`)
	s.Require().NoError(err)
	defer resp.Body.Close()
	s.Equal(http.StatusBadRequest, resp.StatusCode)
}

func (s *OrdersAPISuite) TestOrderShipsAfterPayment() {
	id, err := s.client.Create([]string{"sauce-labs-bike-light"})
	s.Require().NoError(err)
	s.Require().NoError(s.client.Pay(id, "4111111111111111"))
	time.Sleep(2 * time.Second)
	order, err := s.client.Get(id)
	s.Require().NoError(err)
	s.Equal("SHIPPED", order.Status)
}

func (s *OrdersAPISuite) TestListPaginates() {
	for i := 0; i < 25; i++ {
		_, err := s.client.Create([]string{"sauce-labs-onesie"})
		s.Require().NoError(err)
	}
	page, err := s.client.List(1, 20)
	s.Require().NoError(err)
	s.Len(page.Items, 20)
	s.True(page.HasMore)
}

func TestOrdersAPISuite(t *testing.T) {
	suite.Run(t, new(OrdersAPISuite))
}

func TestHealthEndpoint(t *testing.T) {
	srv := httptest.NewServer(orders.NewRouter(orders.NewMemoryStore()))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/health")
	require.NoError(t, err)
	defer resp.Body.Close()
	var body map[string]string
	require.NoError(t, json.NewDecoder(resp.Body).Decode(&body))
	assert.Equal(t, "ok", body["status"])
}

func TestClientUsesBaseURLFromEnv(t *testing.T) {
	srv := httptest.NewServer(orders.NewRouter(orders.NewMemoryStore()))
	defer srv.Close()
	os.Setenv("ORDERS_API_URL", srv.URL)

	c := orders.NewClientFromEnv()
	assert.Equal(t, srv.URL, c.BaseURL())
}

func TestClientEventuallySeesNewOrder(t *testing.T) {
	srv := httptest.NewServer(orders.NewRouter(orders.NewMemoryStore()))
	t.Cleanup(srv.Close)
	c := orders.NewClient(srv.URL)

	id, err := c.Create([]string{"sauce-labs-backpack"})
	require.NoError(t, err)
	require.Eventually(t, func() bool {
		_, err := c.Get(id)
		return err == nil
	}, time.Second, 25*time.Millisecond)
}
