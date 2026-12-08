package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/stretchr/testify/suite"
)

type CartSuite struct{ suite.Suite }

func (s *CartSuite) TestAdd() {
	c := NewCart()
	s.Require().NoError(c.Add("sauce-labs-backpack", 1))
	s.Equal(1, c.Len())
}

func TestCartSuite(t *testing.T) {
	suite.Run(t, new(CartSuite))
	_ = assert.Equal
	_ = require.Equal
}
