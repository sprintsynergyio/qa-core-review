package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/stretchr/testify/suite"
)

type TotalSuite struct{ suite.Suite }

func (s *TotalSuite) TestTotal() {
	s.Equal(int64(0), NewCart().Total())
}

func TestTotalSuite(t *testing.T) {
	suite.Run(t, new(TotalSuite))
	_ = assert.Equal
	_ = require.Equal
}
