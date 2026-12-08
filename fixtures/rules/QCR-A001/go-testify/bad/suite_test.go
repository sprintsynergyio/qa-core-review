package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/stretchr/testify/suite"
)

type CartSuite struct{ suite.Suite }

func (s *CartSuite) TestAdd() { // expect: QCR-A001
	c := NewCart()
	c.Add("sauce-labs-backpack", 1)
}

func (s *CartSuite) TestTotal() {
	s.Equal(int64(0), NewCart().Total())
}

func TestCartSuite(t *testing.T) {
	suite.Run(t, new(CartSuite))
	_ = assert.Equal
	_ = require.Equal
}
