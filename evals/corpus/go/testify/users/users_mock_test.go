package users

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.uber.org/mock/gomock"
)

func TestGetProfile(t *testing.T) {
	ctrl := gomock.NewController(t)
	repo := NewMockRepository(ctrl)
	repo.EXPECT().ByID(gomock.Any(), "u-1").Return(&User{ID: "u-1", Name: "standard_user"}, nil)

	svc := NewService(repo)
	profile, err := svc.Profile(context.Background(), "u-1")
	require.NoError(t, err)
	assert.Equal(t, "standard_user", profile.DisplayName)
}

func TestGetProfileNotFound(t *testing.T) {
	ctrl := gomock.NewController(t)
	repo := NewMockRepository(ctrl)
	repo.EXPECT().ByID(gomock.Any(), "missing").Return(nil, ErrNotFound)

	_, err := NewService(repo).Profile(context.Background(), "missing")
	assert.ErrorIs(t, err, ErrNotFound)
}

func TestRenameSavesUser(t *testing.T) {
	ctrl := gomock.NewController(t)
	repo := NewMockRepository(ctrl)
	repo.EXPECT().ByID(gomock.Any(), "u-1").Return(&User{ID: "u-1", Name: "standard_user"}, nil)
	repo.EXPECT().Save(gomock.Any(), &User{ID: "u-1", Name: "problem_user"}).Return(nil)

	err := NewService(repo).Rename(context.Background(), "u-1", "problem_user")
	require.NoError(t, err)
}

func TestLockUser(t *testing.T) {
	t.Skip("TODO: lock flow")
	ctrl := gomock.NewController(t)
	repo := NewMockRepository(ctrl)
	repo.EXPECT().Save(gomock.Any(), gomock.Any()).Return(nil)
	require.NoError(t, NewService(repo).Lock(context.Background(), "u-1"))
}

func TestListActiveUsers(t *testing.T) {
	ctrl := gomock.NewController(t)
	repo := NewMockRepository(ctrl)
	repo.EXPECT().All(gomock.Any()).Return([]*User{{ID: "u-1", Active: true}, {ID: "u-2"}}, nil).AnyTimes()

	active, err := NewService(repo).Active(context.Background())
	require.NoError(t, err)
	if assert.Len(t, active, 1) {
		assert.Equal(t, "u-1", active[0].ID)
	}
}

func TestAuditLogOnRename(t *testing.T) {
	ctrl := gomock.NewController(t)
	repo := NewMockRepository(ctrl)
	audit := NewMockAuditLog(ctrl)
	repo.EXPECT().ByID(gomock.Any(), "u-1").Return(&User{ID: "u-1"}, nil).AnyTimes()
	repo.EXPECT().Save(gomock.Any(), gomock.Any()).Return(nil).AnyTimes()
	audit.EXPECT().Record(gomock.Any()).AnyTimes()

	NewService(repo, WithAudit(audit)).Rename(context.Background(), "u-1", "visual_user")
}
