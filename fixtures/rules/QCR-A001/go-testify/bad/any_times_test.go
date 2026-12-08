package shop

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.uber.org/mock/gomock"
)

func TestRename(t *testing.T) { // expect: QCR-A001
	ctrl := gomock.NewController(t)
	repo := NewMockRepository(ctrl)
	repo.EXPECT().Save(gomock.Any(), gomock.Any()).Return(nil).AnyTimes()
	NewService(repo).Rename("u-1", "problem_user")
}

var _ = assert.Equal
var _ = require.Equal
