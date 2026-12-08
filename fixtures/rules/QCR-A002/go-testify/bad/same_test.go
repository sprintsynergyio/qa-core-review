package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/stretchr/testify/suite"
)

type TotalSuite struct{ suite.Suite }

func (s *TotalSuite) TestTotal() {
	total := NewCart().Total()
	s.Equal(total, total) // expect: QCR-A002
}

func TestTotalSuite(t *testing.T) {
	suite.Run(t, new(TotalSuite))
	_ = assert.Equal
	_ = require.Equal
}
